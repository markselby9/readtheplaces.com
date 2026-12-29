import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { loadBook } from './book.ts';
import { renderPlate } from './tiles.ts';

/**
 * Render the static map plates the walk pages use.
 *
 *   bun run plates                  every book that has places
 *   bun run plates mrs-dalloway     just one
 *
 * Output goes to apps/web/public/plates/<slug>/, which is gitignored. It is
 * derived, and rebuilding it is one command.
 */

// Esri World Street Map, keyless raster tiles. CARTO's basemaps now require
// an API key: since at least Sep 2026 (issue #20) every CARTO tile returns a
// 2 KB "API KEY REQUIRED" placeholder, so every live "now" plate is that
// placeholder tiled across the page with only the pin on top. Verified
// 17 Dec 2026 against the live site. Esri is the interim fix; the long-term
// target is still the self-hosted PMTiles file on R2 (docs/DESIGN.md §7.4),
// which removes any third-party tile dependency. Note the {z}/{y}/{x} order:
// ArcGIS tile URLs put the row before the column. No {r}: Esri serves 256 px
// tiles only, and sharp upscales them to the 1024x640 plate.
const MODERN =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

const BOOKS = new URL('../../../books/', import.meta.url);

/** With no argument, render every book that has places. A stub has none. */
function booksToRender(): string[] {
  const arg = process.argv[2];
  if (arg) return [arg];

  return readdirSync(BOOKS)
    .filter((slug) => {
      try {
        // A directory mid-deletion can hold waypoints without a book.json;
        // rendering it would crash the whole build on the missing file.
        readFileSync(new URL(`${slug}/book.json`, BOOKS), 'utf8');
        const raw = readFileSync(new URL(`${slug}/waypoints.json`, BOOKS), 'utf8');
        return (JSON.parse(raw) as unknown[]).length > 0;
      } catch {
        return false;
      }
    })
    .sort();
}

const slugs = booksToRender();
if (slugs.length === 0) {
  console.log('No books have places yet. Nothing to render.');
  process.exit(0);
}

let bytes = 0;

// Plates are I/O-bound: ~0.6s of CPU per plate, ~4.7s wall-clock waiting on
// tile CDNs in this environment. Rendering one plate at a time made one book
// (30 plates) take 2m22s, which extrapolates to ~4.5h for all 2,280 waypoints.
// Run a bounded pool instead: 8 in flight keeps the tile servers happy
// (fetchTile already retries) while the CPU is mostly idle waiting on them.
const CONCURRENCY = 8;

async function runPool<T>(tasks: Array<() => Promise<T>>): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(CONCURRENCY, tasks.length) }, async () => {
    while (next < tasks.length) {
      const i = next++;
      const task = tasks[i];
      if (!task) break;
      results[i] = await task();
    }
  });
  await Promise.all(workers);
  return results;
}

for (const slug of slugs) {
  const { book, waypoints } = loadBook(slug);
  const historical = book.layers?.historical;

  const out = new URL(`../../../apps/web/public/plates/${slug}/`, import.meta.url);
  mkdirSync(out, { recursive: true });

  const eras: Array<['now' | 'then', string, boolean]> = [['now', MODERN, true]];
  if (historical) eras.push(['then', historical.tiles, false]);

  console.log(`\n${slug}: ${waypoints.length} places, ${eras.length} era(s)`);
  if (!historical) {
    console.log('  no historical layer for this city, so no "then" plates');
  }

  const tasks = waypoints.flatMap((wp) => {
    const [lon, lat] = wp.coords;
    const pin = book.characters[wp.character]!.color;
    return eras.map(([era, template, ink]) => async () => {
      const { buffer, zoom } = await renderPlate({
        // Measured on the built page: a plate displays at 399x249 CSS pixels, so
        // at DPR 2 it needs about 800x500. We were shipping 1280x800, which is
        // more pixels than any screen can use, on the LCP element.
        lat,
        lon,
        zoom: 16,
        // Modern plates zoom out while the centre tile is blank (Esri has
        // no street data at z14-16 in China/Korea, or over open ocean);
        // historical plates keep the survey's fixed zoom.
        minZoom: era === 'now' ? 4 : undefined,
        width: 512,
        height: 320,
        template,
        ink,
        pin,
      });

      writeFileSync(new URL(`${wp.id}-${era}.webp`, out), buffer);
      bytes += buffer.length;
      return zoom;
    });
  });

  const zooms = await runPool(tasks);
  const adapted = zooms.filter((z) => z < 16).length;

  console.log(
    `  ${waypoints.length * eras.length} plates` +
      (adapted > 0 ? ` (${adapted} zoomed out from blank street tiles)` : ''),
  );
}

console.log(
  `\n  ${(bytes / 1024).toFixed(0)} KB total. No WebGL, no context limit, no JavaScript.\n`,
);
