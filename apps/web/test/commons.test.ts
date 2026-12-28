import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BOOK_CHARITIES, charityForBook, COMMONS } from '../src/lib/commons.ts';

describe('commons', () => {
  it('links only to official https donate pages, with no tracking parameters', () => {
    for (const org of COMMONS) {
      const url = new URL(org.donateUrl);
      expect(url.protocol).toBe('https:');
      expect(url.search).toBe('');
      expect(org.donateLabel).toMatch(/^Donate to /);
    }
  });

  it('names the four commons the site runs on, plus one literacy charity', () => {
    expect(COMMONS.map((o) => o.name)).toEqual([
      'OpenStreetMap',
      'Wikipedia and the Wikimedia Foundation',
      'Project Gutenberg',
      'The Internet Archive',
      'Book Aid International',
    ]);
  });
});

describe('book charities', () => {
  it('is a hand-picked handful, not a system', () => {
    const slugs = Object.keys(BOOK_CHARITIES);
    expect(slugs.length).toBeGreaterThanOrEqual(6);
    expect(slugs.length).toBeLessThanOrEqual(10);
  });

  it('only lists books that exist in the corpus', () => {
    for (const slug of Object.keys(BOOK_CHARITIES)) {
      expect(existsSync(join(process.cwd(), 'books', slug, 'book.json')), slug).toBe(true);
    }
  });

  it('links only to official https donate pages, with no tracking parameters', () => {
    for (const [slug, entry] of Object.entries(BOOK_CHARITIES)) {
      const url = new URL(entry.donateUrl);
      expect(url.protocol, slug).toBe('https:');
      expect(url.search, slug).toBe('');
      expect(entry.why.length, slug).toBeGreaterThan(40);
    }
  });

  it('returns nothing for an unlisted book', () => {
    expect(charityForBook('mrs-dalloway')).toBeUndefined();
    expect(charityForBook('watership-down')?.charity).toContain('Rabbit Welfare');
  });
});
