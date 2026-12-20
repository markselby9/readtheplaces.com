import type { LoadedBook } from './books';

/**
 * A book's places as GPX, for a reader who wants to walk them.
 *
 * The site is a literary atlas, but the walk itself happens in whatever app a
 * reader already trusts — OsmAnd, Gaia, a Garmin, Google My Maps. GPX is the
 * one format all of them read, so each mapped book exports one file at
 * /<slug>.gpx with its waypoints in narrative order.
 *
 * Honesty carries over from the page: a waypoint whose identification is
 * inferred, inspired-by or disputed says so in its description, with the
 * certainty note, rather than arriving in a maps app as a bare pin that looks
 * like a fact. The note itself is our own editorial prose, never a quotation,
 * so it is safe to carry into the export for cited books too.
 */

const SITE = 'https://readtheplaces.com';

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function bookGpx({ slug, book, waypoints }: LoadedBook): string {
  const url = `${SITE}/${slug}/`;
  const points = waypoints
    .map((wp, i) => {
      const certainty =
        wp.placeCertainty === 'explicit'
          ? 'Named in the book.'
          : `Identification: ${wp.placeCertainty.replace('_', ' ')}.` +
            (wp.certaintyNote ? ` ${wp.certaintyNote}` : '');
      const desc = `${wp.progressLabel}. ${wp.note} ${certainty}`;
      return [
        `  <wpt lat="${wp.coords[1]}" lon="${wp.coords[0]}">`,
        `    <name>${i + 1}. ${escapeXml(wp.name)}</name>`,
        `    <desc>${escapeXml(desc)}</desc>`,
        `    <link href="${url}"><text>${escapeXml(book.title)} on Read the Places</text></link>`,
        '  </wpt>',
      ].join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Read the Places" xmlns="http://www.topografix.com/GPX/1/1">',
    '  <metadata>',
    `    <name>${escapeXml(book.title)} — places, in narrative order</name>`,
    `    <desc>${waypoints.length} real places from ${escapeXml(book.title)} by ${escapeXml(book.author)}, mapped by Read the Places in the order the story visits them.</desc>`,
    `    <link href="${url}"><text>Read the Places</text></link>`,
    '  </metadata>',
    points,
    '</gpx>',
    '',
  ].join('\n');
}
