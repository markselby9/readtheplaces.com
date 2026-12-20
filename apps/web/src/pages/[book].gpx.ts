import type { APIRoute } from 'astro';
import { allBooks, isStub, loadBook } from '../lib/books';
import { bookGpx } from '../lib/gpx';

// One GPX file per mapped book, at /<slug>.gpx, so a reader can take the walk
// into their own maps app. Stubs have nothing to export, so they get no file
// (and no download link on the page).
export const prerender = true;

export async function getStaticPaths() {
  const books = await allBooks();
  return books.filter((b) => !isStub(b)).map(({ slug }) => ({ params: { book: slug } }));
}

export const GET: APIRoute = async ({ params }) => {
  const loaded = await loadBook(params.book!);
  return new Response(bookGpx(loaded), {
    headers: {
      'content-type': 'application/gpx+xml; charset=utf-8',
      'content-disposition': `attachment; filename="${params.book}.gpx"`,
    },
  });
};
