import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { accentOf, allBooks, isStub } from '../../../lib/books';
import { byAuthor } from '../../../lib/facets';
import { ogCardSvg } from '../../../lib/og-card';

/** Author hubs are a share surface too. Give them the same branded card as
 *  books so a shared "/authors/…" link previews as an image, not bare text. */

export async function getStaticPaths() {
  const books = await allBooks();
  return byAuthor(books).map((f) => ({ params: { author: f.slug } }));
}

export const GET: APIRoute = async ({ params }) => {
  const facet = byAuthor(await allBooks()).find((f) => f.slug === params.author);
  if (!facet) return new Response('Not found', { status: 404 });

  const { label, books } = facet;
  const mapped = books.filter((b) => !isStub(b));
  const places = mapped.reduce((n, b) => n + b.waypoints.length, 0);
  const accent = accentOf((mapped[0] ?? books[0]!).book);
  const subtitle =
    places > 0
      ? `${places} real places across ${books.length} book${books.length === 1 ? '' : 's'}`
      : 'Listed and open for adoption';

  const svg = ogCardSvg({ lead: 'Books by', emphasis: label, subtitle, accent });
  const png = await sharp(Buffer.from(svg)).png().toBuffer();

  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000' },
  });
};
