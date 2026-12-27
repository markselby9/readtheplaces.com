import { describe, expect, it } from 'vitest';
import { mapSchema, serializeJsonLd } from '../src/lib/structured-data.ts';

/**
 * JSON-LD is written into an inline <script> with set:html, so JSON.stringify
 * alone is not safe: a "</script>" buried in contributor-authored data (a note,
 * a title, a certaintyNote) closes the script early and everything after it is
 * parsed as HTML. That is stored XSS on a project whose whole model is merging
 * strangers' data. The serializer must neutralise it.
 */
describe('serializeJsonLd', () => {
  it('escapes < so a </script> in contributor data cannot break out', () => {
    const out = serializeJsonLd({ name: 'Nasty</script><script>alert(1)</script>' });
    expect(out).not.toContain('</script>');
    expect(out).not.toContain('<');
  });

  it('still parses back to the original object', () => {
    const obj = { a: 1, name: 'x</script>y', nested: { b: '<b>note</b>' } };
    expect(JSON.parse(serializeJsonLd(obj))).toEqual(obj);
  });
});

/**
 * /map/ was the one indexable page with no structured data: a full-viewport
 * island a search engine could not file as anything. It now describes itself
 * as the Map it is, with counts taken from the corpus, never typed by hand.
 */
describe('mapSchema', () => {
  it('describes the atlas as a Map with corpus counts', () => {
    const schema = mapSchema(2396, 426);
    expect(schema['@type']).toBe('Map');
    expect(schema.url).toBe('https://readtheplaces.com/map/');
    expect(schema.description).toContain('2,396 real places from 426 novels');
    expect(schema.isPartOf).toEqual({ '@id': 'https://readtheplaces.com/#website' });
  });
});
