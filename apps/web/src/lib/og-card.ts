/**
 * The link-preview card shared by hub pages (authors, cities, countries, eras).
 *
 * A hub is a share surface: somebody sends "literary places in London" to a
 * friend, and a bare URL in a chat window is a wasted impression. The card is
 * the same paper-and-ink design as the book cards, with the hub's name set
 * large. Long names shrink to fit the card instead of running off its edge —
 * "Cold Mountain, North Carolina" at book-title size would.
 */

export interface OgCard {
  /** Small line above the name, e.g. "Books by" or "Literary places in". */
  lead: string;
  /** The hub's name, set large and italic. */
  emphasis: string;
  /** One line of counts under the rule. */
  subtitle: string;
  /** Accent bar colour, from a book on the hub. */
  accent: string;
}

/** Counts line under the rule; stub-only hubs invite adoption instead. */
export function hubCardSubtitle(places: number, books: number, noun: string): string {
  if (places === 0) return 'Listed and open for adoption';
  return `${places} real place${places === 1 ? '' : 's'} across ${books} ${noun}${books === 1 ? '' : 's'}`;
}

/** Contribute card line; with nothing listed, the invitation is to propose. */
/**
 * Homepage card line: the whole atlas in one line — places, books and cities,
 * the same three counts the homepage colophon leads with.
 */
export function atlasSubtitle(places: number, books: number, cities: number): string {
  return (
    `${places} real place${places === 1 ? '' : 's'} in ${books} book${books === 1 ? '' : 's'} ` +
    `across ${cities} ${cities === 1 ? 'city' : 'cities'}`
  );
}

export function adoptionSubtitle(open: number): string {
  if (open === 0) return 'Propose a book that is not here yet';
  return `${open} book${open === 1 ? '' : 's'} listed and open for adoption`;
}

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Georgia italic averages about half an em per character at these sizes. */
export function emphasisSize(emphasis: string): number {
  return Math.max(40, Math.min(80, Math.floor(1040 / (emphasis.length * 0.5))));
}

export function ogCardSvg({ lead, emphasis, subtitle, accent }: OgCard): string {
  return `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="630" fill="#F5F2EA"/>
  <rect x="0" y="0" width="10" height="630" fill="${accent}"/>
  <text x="80" y="118" font-family="Helvetica,Arial,sans-serif" font-size="22" font-weight="700"
        letter-spacing="5" fill="#857D70">READ THE PLACES</text>
  <text x="80" y="262" font-family="Georgia,serif" font-size="76" fill="#1B1917">${escapeXml(lead)}</text>
  <text x="80" y="360" font-family="Georgia,serif" font-size="${emphasisSize(emphasis)}" font-style="italic" fill="#1B1917">${escapeXml(emphasis)}</text>
  <line x1="80" y1="428" x2="1120" y2="428" stroke="#D9D2C4" stroke-width="1"/>
  <text x="80" y="486" font-family="Georgia,serif" font-size="30" fill="#4A453D">${escapeXml(subtitle)}</text>
</svg>`;
}
