import popularity from '../data/popularity.json';

/**
 * Wikipedia page views per book, refreshed daily by the popularity
 * snapshot job. The site's stand-in for fame: the home page's default
 * order is "most read on Wikipedia", and hub meta descriptions name
 * the most-read titles first for the same reason.
 */
const pop = popularity as Record<string, { article: string; views: number }>;

export function viewsOf(slug: string): number {
  return pop[slug]?.views ?? 0;
}

/** Titles of the given books, most read first. */
export function mostReadTitles(books: Array<{ slug: string; book: { title: string } }>): string[] {
  return [...books].sort((a, b) => viewsOf(b.slug) - viewsOf(a.slug)).map((b) => b.book.title);
}
