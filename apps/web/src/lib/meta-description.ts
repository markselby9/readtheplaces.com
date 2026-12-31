/**
 * Book-page meta description construction.
 *
 * The old form — "N real places from {title} by {author}, mapped in the
 * order the novel visits them." — ran a median 97 characters and named
 * neither the setting city nor a single place, so the search snippet
 * carried none of the words a searcher typed ("{book} places",
 * "literary {city}"). Search results show roughly 155 characters, so
 * the description now spends that room: the setting city up front,
 * then the first stops by name, shedding names (then the city) in
 * steps rather than truncating mid-word. The stop names are the page's
 * own, in narrative order; nothing is asserted here that the page
 * itself does not label.
 */
export const DESCRIPTION_MAX_LENGTH = 155;

export interface BookDescriptionInput {
  title: string;
  author: string;
  city: string;
  /** Stop names in narrative order. */
  stopNames: string[];
}

function listNames(names: string[]): string {
  if (names.length === 1) return names[0]!;
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]!}`;
}

export function bookMetaDescription({
  title,
  author,
  city,
  stopNames,
}: BookDescriptionInput): string {
  const heads = [
    `${stopNames.length} real places in ${city} from ${title} by ${author}`,
    `${stopNames.length} real places from ${title} by ${author}`,
  ];
  for (const head of heads) {
    for (let count = Math.min(3, stopNames.length); count >= 1; count--) {
      const form = `${head}, mapped in the order the novel visits them: ${listNames(stopNames.slice(0, count))}.`;
      if (form.length <= DESCRIPTION_MAX_LENGTH) return form;
    }
    const bare = `${head}, mapped in the order the novel visits them.`;
    if (bare.length <= DESCRIPTION_MAX_LENGTH) return bare;
  }
  return `${heads[heads.length - 1]!}, mapped in the order the novel visits them.`;
}
