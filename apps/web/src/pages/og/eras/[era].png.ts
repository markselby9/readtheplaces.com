import type { APIRoute } from 'astro';
import { allBooks } from '../../../lib/books';
import { byEra } from '../../../lib/facets';
import { hubCardResponse } from '../../../lib/hub-card';

/** Era hubs answer "19th century books, mapped"; a shared link should preview as an image, not bare text. */

export async function getStaticPaths() {
  const books = await allBooks();
  return byEra(books).map((f) => ({ params: { era: f.slug } }));
}

export const GET: APIRoute = async ({ params }) => {
  const facet = byEra(await allBooks()).find((f) => f.slug === params.era);
  return hubCardResponse(facet, 'Books from the');
};
