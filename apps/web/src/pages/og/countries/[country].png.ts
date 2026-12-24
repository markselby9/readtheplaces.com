import type { APIRoute } from 'astro';
import { allBooks } from '../../../lib/books';
import { byCountry } from '../../../lib/facets';
import { hubCardResponse } from '../../../lib/hub-card';

/** Country hubs answer "books set in Japan"; a shared link should preview as an image, not bare text. */

export async function getStaticPaths() {
  const books = await allBooks();
  return byCountry(books).map((f) => ({ params: { country: f.slug } }));
}

export const GET: APIRoute = async ({ params }) => {
  const facet = byCountry(await allBooks()).find((f) => f.slug === params.country);
  return hubCardResponse(facet, 'Books set in');
};
