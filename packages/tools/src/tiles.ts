import sharp from 'sharp';

/**
 * Compose static map images from raster tiles.
 *
 * The walk page cannot use live maps: browsers cap simultaneous WebGL contexts
 * at about sixteen, and fifteen stops across two eras needs thirty-one. Measured
 * on the prototype, sixteen lived and fifteen came back as dead canvases.
 *
 * Images are better here anyway. The page that must be indexed and shared ships
 * no JavaScript, `<img>` brings lazy-loading and intrinsic sizing for free,
 * nothing shifts on load, and no map ever fails to paint.
 */

export const TILE = 256;

/** Slippy-map tile coordinates, fractional so the centre can land mid-tile. */
export function deg2num(lat: number, lon: number, z: number): [number, number] {
  const n = 2 ** z;
  const x = ((lon + 180) / 360) * n;
  const r = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
  return [x, y];
}

export function tileUrl(
  template: string,
  z: number,
  x: number,
  y: number,
  retina: boolean,
): string {
  return template
    .replace('{z}', String(z))
    .replace('{x}', String(x))
    .replace('{y}', String(y))
    .replace('{r}', retina ? '@2x' : '');
}

/**
 * Retry a fallible fetch. Tile CDNs throttle and drop the odd request, and a
 * single missing tile now fails the whole build (see renderPlate), so a
 * transient null must not be taken at face value. Returns the first non-null
 * result, or null once the attempt budget is spent.
 */
export async function withRetry<T>(
  fn: () => Promise<T | null>,
  attempts = 3,
  delay: (n: number) => Promise<void> = (n) => new Promise((r) => setTimeout(r, 200 * 2 ** n)),
): Promise<T | null> {
  for (let i = 0; i < attempts; i++) {
    const result = await fn();
    if (result !== null) return result;
    if (i < attempts - 1) await delay(i);
  }
  return null;
}

async function fetchTileOnce(url: string): Promise<Buffer | null> {
  try {
    // No timeout used to mean one hung tile server stalled `bun run plates`
    // forever (observed: 3 plates in 5 min for mrs-dalloway, no error, no
    // progress). Abort so withRetry can retry, and a dead server fails the
    // build with the missing-tiles error instead of hanging CI / a deploy.
    const res = await fetch(url, {
      headers: { 'User-Agent': 'readtheplaces-plates/1.0' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}

function fetchTile(url: string): Promise<Buffer | null> {
  return withRetry(() => fetchTileOnce(url));
}

/**
 * Is this tile effectively blank — one colour carrying no usable geography?
 *
 * Measured 21 Dec 2026 against Esri World Street Map, the modern plate
 * source. Its "Map data not yet available" placeholder (served at z14–16
 * across China and Korea, and over open ocean at z16) is 94.1% a single
 * grey; a uniform ocean tile is 100% one colour; the centre tile of Dal
 * Lake is 96.2% water. Real street tiles are nowhere near: London at z16
 * is 22.6% modal colour, Beijing at z13 (the deepest Esri serves there)
 * is 1.9%. A tile that is at least 90% one colour tells the reader
 * nothing, so the plate zooms out until the pin has context around it.
 *
 * Measured 30 Dec 2026 adding Imperium: over Belarus and the Caucasus
 * Esri serves shaded relief with no streets or labels at z16. That tile
 * is not one colour — Pinsk is 20% modal — but it carries almost no
 * information: 55 distinct colours, Yerevan 77, against thousands for
 * any real street tile (London z16: 11,442; Vorkuta z16: 5,249). Fewer
 * than 500 distinct colours is relief or water, not a street map.
 */
export async function isBlankTile(buf: Buffer): Promise<boolean> {
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  const counts = new Map<string, number>();
  for (let i = 0; i < data.length; i += info.channels) {
    const key = `${data[i]},${data[i + 1]},${data[i + 2]}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const modal = Math.max(...counts.values());
  return modal / (info.width * info.height) >= 0.9 || counts.size < 500;
}

export interface PlateOptions {
  lat: number;
  lon: number;
  zoom: number;
  width: number;
  height: number;
  template: string;
  /** Retina. Tiles are requested at @2x where the provider supports it. */
  retina?: boolean;
  /**
   * Ink on warm paper. Default OSM styling (blue water, yellow motorways, green
   * parks) fights the page on every tile. Filtered down, the only colour in the
   * frame comes from the historical survey and the character pin.
   */
  ink?: boolean;
  /** Hex colour of the waypoint's character. */
  pin?: string;
  /**
   * Zoom out from `zoom` towards this floor while the centre tile is blank
   * (see isBlankTile). Street zoom is right for a city stop and meaningless
   * for Lilliput or Tiananmen Square, where the tile source has no street
   * data: those plates used to ship as grey "Map data not yet available"
   * placeholders, or a pin alone on uniform ocean. Modern plates pass a
   * floor; historical plates omit it, because their tile source and zoom
   * are fixed by the survey.
   */
  minZoom?: number;
}

export async function renderPlate(o: PlateOptions): Promise<{ buffer: Buffer; zoom: number }> {
  const retina = o.retina ?? true;
  const scale = retina ? 2 : 1;
  const W = o.width * scale;
  const H = o.height * scale;
  const tsize = TILE * scale;

  // Probe the centre tile only: one fetch per zoom level stepped, and the
  // pin sits at the centre, so a blank centre is what makes a plate
  // useless. A probe that fails to fetch does not step — the render below
  // then fails on its missing tiles, as it should, rather than zooming
  // out to mask a tile-server outage.
  let zoom = o.zoom;
  if (o.minZoom !== undefined) {
    while (zoom > o.minZoom) {
      const [px, py] = deg2num(o.lat, o.lon, zoom);
      const probe = await fetchTile(
        tileUrl(o.template, zoom, Math.floor(px), Math.floor(py), retina),
      );
      if (!probe || !(await isBlankTile(probe))) break;
      zoom--;
    }
  }

  const [cx, cy] = deg2num(o.lat, o.lon, zoom);
  const x0 = cx * tsize - W / 2;
  const y0 = cy * tsize - H / 2;

  const tx0 = Math.floor(x0 / tsize);
  const ty0 = Math.floor(y0 / tsize);
  const tx1 = Math.floor((x0 + W) / tsize);
  const ty1 = Math.floor((y0 + H) / tsize);

  const requests: Promise<{ buf: Buffer | null; left: number; top: number }>[] = [];
  for (let tx = tx0; tx <= tx1; tx++) {
    for (let ty = ty0; ty <= ty1; ty++) {
      const url = tileUrl(o.template, zoom, tx, ty, retina);
      requests.push(
        fetchTile(url).then((buf) => ({
          buf,
          left: Math.round(tx * tsize - x0),
          top: Math.round(ty * tsize - y0),
        })),
      );
    }
  }

  const fetched = await Promise.all(requests);

  // A plate is the LCP element on the walk page. One missing tile leaves a blank
  // region on the hero map, so a partially-fetched plate must fail the build
  // rather than ship. fetchTile already retried each tile before giving up.
  const missing = fetched.filter((t) => t.buf === null).length;
  if (missing > 0) {
    throw new Error(
      `${missing}/${fetched.length} tiles missing for ${o.template} at ${o.lat},${o.lon} z${zoom}. ` +
        'Refusing to ship a plate with blank regions.',
    );
  }

  const layers = await Promise.all(
    fetched
      .filter((t): t is { buf: Buffer; left: number; top: number } => t.buf !== null)
      .map(async (t) => ({
        input: await sharp(t.buf).resize(tsize, tsize, { fit: 'fill' }).png().toBuffer(),
        left: t.left,
        top: t.top,
      })),
  );

  let buf = await sharp({
    create: {
      width: W,
      height: H,
      channels: 4,
      background: { r: 245, g: 242, b: 234, alpha: 1 },
    },
  })
    .composite(layers)
    .png()
    .toBuffer();

  if (o.ink) {
    buf = await sharp(buf)
      .greyscale()
      .linear(0.86, 26) // lift the blacks toward paper, flatten contrast
      .tint({ r: 252, g: 249, b: 242 })
      .png()
      .toBuffer();
  }

  if (o.pin) {
    const r = 7 * scale;
    const marker = Buffer.from(
      `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
         <circle cx="${W / 2}" cy="${H / 2}" r="${r + 2.5 * scale}" fill="#F5F2EA"/>
         <circle cx="${W / 2}" cy="${H / 2}" r="${r}" fill="${o.pin}"/>
       </svg>`,
    );
    buf = await sharp(buf)
      .composite([{ input: marker }])
      .png()
      .toBuffer();
  }

  return { buffer: await sharp(buf).webp({ quality: 82, effort: 6 }).toBuffer(), zoom };
}
