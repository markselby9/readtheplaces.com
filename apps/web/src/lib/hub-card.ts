import sharp from 'sharp';
import { accentOf, isStub } from './books';
import type { Facet } from './facets';
import { hubCardSubtitle, ogCardSvg } from './og-card';

/**
 * The link-preview card for a browse hub (author, city, country, era).
 *
 * Every hub is a share surface: somebody sends "books set in Japan" or
 * "19th century books, mapped" to a friend, and a bare URL in a chat window
 * is a wasted impression. All four hub types render the same card from their
 * facet, so the counts on the card cannot drift from the page it previews.
 */

export async function hubCardResponse(
  facet: Facet | undefined,
  lead: string,
  noun = 'book',
): Promise<Response> {
  if (!facet) return new Response('Not found', { status: 404 });

  const mapped = facet.books.filter((b) => !isStub(b));
  const places = mapped.reduce((n, b) => n + b.waypoints.length, 0);
  const accent = accentOf((mapped[0] ?? facet.books[0]!).book);
  const svg = ogCardSvg({
    lead,
    emphasis: facet.label,
    subtitle: hubCardSubtitle(places, facet.books.length, noun),
    accent,
  });
  const png = await sharp(Buffer.from(svg)).png().toBuffer();

  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000' },
  });
}
