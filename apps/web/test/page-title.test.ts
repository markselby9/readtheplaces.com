import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TITLE_MAX_LENGTH, bookPageTitle, stubPageTitle } from '../src/lib/page-title.ts';

const booksDir = join(import.meta.dirname, '..', '..', '..', 'books');

describe('bookPageTitle', () => {
  it('keeps the full form for short titles', () => {
    expect(bookPageTitle('Ulysses')).toBe(
      'Ulysses: real places & locations, mapped — Read the Places',
    );
  });

  it('drops "& locations" before it would truncate', () => {
    expect(bookPageTitle('The Girl with the Dragon Tattoo')).toBe(
      'The Girl with the Dragon Tattoo: real places, mapped — Read the Places',
    );
  });

  it('falls back to the bare title for the longest books', () => {
    expect(bookPageTitle('The Amazing Adventures of Kavalier & Clay')).toBe(
      'The Amazing Adventures of Kavalier & Clay — Read the Places',
    );
  });

  it('never exceeds the display limit for any book in the corpus', () => {
    const slugs = readdirSync(booksDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    expect(slugs.length).toBeGreaterThan(400);
    for (const slug of slugs) {
      const book = JSON.parse(readFileSync(join(booksDir, slug, 'book.json'), 'utf8'));
      const title = bookPageTitle(book.title);
      expect(title.length, `${slug}: ${title}`).toBeLessThanOrEqual(TITLE_MAX_LENGTH);
      expect(title.startsWith(book.title), slug).toBe(true);
    }
  });
});

describe('stubPageTitle', () => {
  it('keeps the setting lede when it fits', () => {
    expect(stubPageTitle('The Dublin', 'Ulysses')).toBe('The Dublin of Ulysses — Read the Places');
  });

  it('drops the lede when the combined title would truncate', () => {
    expect(stubPageTitle('The Saint Petersburg', 'The Strange Case of Dr Jekyll and Mr Hyde')).toBe(
      'The Strange Case of Dr Jekyll and Mr Hyde — Read the Places',
    );
  });
});
