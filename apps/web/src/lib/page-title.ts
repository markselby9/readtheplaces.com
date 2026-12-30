/**
 * Book-page <title> construction.
 *
 * The full form targets what people search for — the book's name plus
 * "places / locations" — but with a long book title it runs past the
 * ~70 characters search results show before truncating, so the brand
 * suffix and then the keyword phrase are dropped in steps. Short titles
 * keep the exact wording they have always had; only titles that would
 * truncate change. Every form starts with the book's own title, so the
 * part a searcher scans for is never the part that gets cut.
 */
export const TITLE_MAX_LENGTH = 70;

export function bookPageTitle(bookTitle: string): string {
  const forms = [
    `${bookTitle}: real places & locations, mapped — Read the Places`,
    `${bookTitle}: real places, mapped — Read the Places`,
    `${bookTitle} — Read the Places`,
  ];
  return forms.find((form) => form.length <= TITLE_MAX_LENGTH) ?? forms[forms.length - 1]!;
}

/** Stub books have nothing mapped yet, so they keep the plainer form. */
export function stubPageTitle(settingLede: string, bookTitle: string): string {
  const form = `${settingLede} of ${bookTitle} — Read the Places`;
  return form.length <= TITLE_MAX_LENGTH ? form : `${bookTitle} — Read the Places`;
}
