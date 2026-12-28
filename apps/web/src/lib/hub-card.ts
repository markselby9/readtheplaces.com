import sharp from 'sharp';
import { accentOf, allBooks, DEFAULT_ACCENT, isStub, settingCities } from './books';
import type { Facet } from './facets';
import {
  adoptionSubtitle,
  atlasSubtitle,
  hubCardSubtitle,
  ogCardSvg,
  type OgCard,
} from './og-card';

/**
 * The link-preview card for a browse hub (author, city, country, era).
 *
 * Every hub is a share surface: somebody sends "books set in Japan" or
 * "19th century books, mapped" to a friend, and a bare URL in a chat window
 * is a wasted impression. All four hub types render the same card from their
 * facet, so the counts on the card cannot drift from the page it previews.
 */

async function ogCardResponse(card: OgCard): Promise<Response> {
  const png = await sharp(Buffer.from(ogCardSvg(card)))
    .png()
    .toBuffer();

  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000' },
  });
}

export async function hubCardResponse(
  facet: Facet | undefined,
  lead: string,
  noun = 'book',
): Promise<Response> {
  if (!facet) return new Response('Not found', { status: 404 });

  const mapped = facet.books.filter((b) => !isStub(b));
  const places = mapped.reduce((n, b) => n + b.waypoints.length, 0);
  const accent = accentOf((mapped[0] ?? facet.books[0]!).book);
  return ogCardResponse({
    lead,
    emphasis: facet.label,
    subtitle: hubCardSubtitle(places, facet.books.length, noun),
    accent,
  });
}

/**
 * The site pages that are not a book or a hub — the homepage, browse, the
 * whole-atlas map, and contribute — share as rich cards too. The homepage
 * used to borrow the Mrs Dalloway card, so a shared link previewed as that
 * one novel rather than the atlas. No single book owns these
 * pages, so they take the default ink accent, and their counts come from the
 * same corpus the pages themselves render.
 */
export async function siteCardResponse(
  page: 'home' | 'browse' | 'map' | 'contribute' | 'commons',
): Promise<Response> {
  const books = await allBooks();
  const mapped = books.filter((b) => !isStub(b));
  const places = mapped.reduce((n, b) => n + b.waypoints.length, 0);
  const atlas = hubCardSubtitle(places, mapped.length, 'book');
  const cities = new Set(mapped.flatMap((b) => settingCities(b.book))).size;

  const card = {
    home: {
      lead: 'A book you can',
      emphasis: 'walk through',
      subtitle: atlasSubtitle(places, mapped.length, cities),
    },
    browse: { lead: 'Browse', emphasis: 'the atlas', subtitle: atlas },
    map: { lead: 'Every place,', emphasis: 'one map', subtitle: atlas },
    contribute: {
      lead: 'Add a book',
      emphasis: 'to the atlas',
      subtitle: adoptionSubtitle(books.length - mapped.length),
    },
    commons: {
      lead: 'Built on',
      emphasis: 'the commons',
      subtitle: 'OpenStreetMap, Wikipedia, Project Gutenberg — and where to give back',
    },
  }[page];

  return ogCardResponse({ ...card, accent: DEFAULT_ACCENT });
}
