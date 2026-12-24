import type { APIRoute } from 'astro';
import { allBooks } from '../../../lib/books';
import { byAuthor } from '../../../lib/facets';
import { hubCardResponse } from '../../../lib/hub-card';

/** Author hubs are a share surface too: a shared "/authors/…" link should preview as an image, not bare text. */

export async function getStaticPaths() {
  const books = await allBooks();
  return byAuthor(books).map((f) => ({ params: { author: f.slug } }));
}

export const GET: APIRoute = async ({ params }) => {
  const facet = byAuthor(await allBooks()).find((f) => f.slug === params.author);
  return hubCardResponse(facet, 'Books by');
};
