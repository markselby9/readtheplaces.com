import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { accentOf, allBooks, isStub } from '../../../lib/books';
import { byCity } from '../../../lib/facets';
import { ogCardSvg } from '../../../lib/og-card';

/** City hubs are the pages searchers land on ("literary places in London")
 *  and the ones readers share. They were the last hub type previewing as bare
 *  text; give them the same branded card as books and authors. */

export async function getStaticPaths() {
  const books = await allBooks();
  return byCity(books).map((f) => ({ params: { city: f.slug } }));
}

export const GET: APIRoute = async ({ params }) => {
  const facet = byCity(await allBooks()).find((f) => f.slug === params.city);
  if (!facet) return new Response('Not found', { status: 404 });

  const { label, books } = facet;
  const mapped = books.filter((b) => !isStub(b));
  const places = mapped.reduce((n, b) => n + b.waypoints.length, 0);
  const accent = accentOf((mapped[0] ?? books[0]!).book);
  const subtitle =
    places > 0
      ? `${places} real places across ${books.length} novel${books.length === 1 ? '' : 's'}`
      : 'Listed and open for adoption';

  const svg = ogCardSvg({ lead: 'Literary places in', emphasis: label, subtitle, accent });
  const png = await sharp(Buffer.from(svg)).png().toBuffer();

  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000' },
  });
};
