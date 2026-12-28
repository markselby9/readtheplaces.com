/** "Virginia Woolf" sorts under W, the way a reader scans for her. */
export function surnameKey(author: string): string {
  const parts = author.trim().split(/\s+/);
  return `${parts[parts.length - 1]} ${author}`.toLowerCase();
}
