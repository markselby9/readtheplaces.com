import type { APIRoute } from 'astro';
import { allBooks } from '../../../lib/books';
import { byCity } from '../../../lib/facets';
import { hubCardResponse } from '../../../lib/hub-card';

/** City hubs are the pages searchers land on ("literary places in London") and the ones readers share. */

export async function getStaticPaths() {
  const books = await allBooks();
  return byCity(books).map((f) => ({ params: { city: f.slug } }));
}

export const GET: APIRoute = async ({ params }) => {
  const facet = byCity(await allBooks()).find((f) => f.slug === params.city);
  return hubCardResponse(facet, 'Literary places in', 'novel');
};
