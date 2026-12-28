/**
 * The homepage hero invites the visitor to walk one book. Which book is a
 * classic chosen "at random" — but the randomness is resolved at build
 * time, seeded by the date, so the HTML is stable for the day: no client
 * JS, no layout shift, one canonical homepage for crawlers. The site
 * rebuilds daily (the popularity snapshot), so the hero rotates daily.
 *
 * The list is curated, not sampled from the corpus: genuinely classic,
 * widely recognised, a legible geography, enough stops to demo the
 * reader. Weighted toward public-domain books, which demo the
 * verbatim-line feature; a few cited classics (The Stranger, Kokoro,
 * The Odyssey in translation) earn their place anyway. Order alternates
 * cities and eras so consecutive days never feel alike.
 */
export interface HeroClassic {
  slug: string;
  /** CTA label in the hero's voice: character + place, arrow included. */
  label: string;
}

export const HERO_CLASSICS: HeroClassic[] = [
  { slug: 'ulysses', label: "Walk Bloom's Dublin →" },
  { slug: 'crime-and-punishment', label: "Walk Raskolnikov's Petersburg →" },
  { slug: 'pride-and-prejudice', label: "Walk Elizabeth Bennet's England →" },
  { slug: 'the-stranger', label: "Walk Meursault's Algiers →" },
  { slug: 'les-miserables', label: "Walk Jean Valjean's Paris →" },
  { slug: 'the-great-gatsby', label: "Walk Gatsby's Long Island →" },
  { slug: 'don-quixote', label: 'Ride La Mancha with Don Quixote →' },
  { slug: 'mrs-dalloway', label: "Walk Mrs Dalloway's London →" },
  { slug: 'anna-karenina', label: 'Ride the railway with Anna Karenina →' },
  { slug: 'dracula', label: 'Follow Dracula to Whitby →' },
  { slug: 'madame-bovary', label: "Walk Emma Bovary's Rouen →" },
  { slug: 'kokoro', label: "Walk Sensei's Tokyo →" },
  { slug: 'the-count-of-monte-cristo', label: "Walk Edmond Dantès's Marseille →" },
  { slug: 'wuthering-heights', label: "Walk Catherine's moors above Haworth →" },
  { slug: 'the-odyssey', label: 'Sail home to Ithaca with Odysseus →' },
  { slug: 'frankenstein', label: "Follow Frankenstein's creature →" },
];

const DAY_MS = 86_400_000;

/**
 * The hero classic for a given date (UTC, matching the build clock).
 * Day-number modulo the list length: deterministic within a day, a
 * different classic tomorrow, every classic once per cycle.
 */
export function heroClassicFor(date: Date): HeroClassic {
  const day = Math.floor(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / DAY_MS,
  );
  const index = ((day % HERO_CLASSICS.length) + HERO_CLASSICS.length) % HERO_CLASSICS.length;
  return HERO_CLASSICS[index] as HeroClassic;
}
