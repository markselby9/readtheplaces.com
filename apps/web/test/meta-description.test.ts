import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DESCRIPTION_MAX_LENGTH,
  bookMetaDescription,
  hubMetaDescription,
} from '../src/lib/meta-description.ts';

const booksDir = join(import.meta.dirname, '..', '..', '..', 'books');

describe('bookMetaDescription', () => {
  it('names the setting city and the first stops when they fit', () => {
    expect(
      bookMetaDescription({
        title: 'Ulysses',
        author: 'James Joyce',
        city: 'Dublin',
        stopNames: ['Martello Tower', 'Eccles Street', 'Nighttown', 'Howth Head'],
      }),
    ).toBe(
      '4 real places in Dublin from Ulysses by James Joyce, mapped in the order the novel visits them: Martello Tower, Eccles Street and Nighttown.',
    );
  });

  it('sheds stop names before it would truncate', () => {
    const description = bookMetaDescription({
      title: 'The Strange Case of Dr Jekyll and Mr Hyde',
      author: 'Robert Louis Stevenson',
      city: 'London',
      stopNames: ["The by-street and Hyde's door (near Soho)", 'Cavendish Square: Dr Lanyon'],
    });
    expect(description.length).toBeLessThanOrEqual(DESCRIPTION_MAX_LENGTH);
    expect(description).toContain('London');
  });

  it('never exceeds the display limit for any book in the corpus', () => {
    const slugs = readdirSync(booksDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    expect(slugs.length).toBeGreaterThan(400);
    let checked = 0;
    for (const slug of slugs) {
      const book = JSON.parse(readFileSync(join(booksDir, slug, 'book.json'), 'utf8'));
      const waypoints = JSON.parse(readFileSync(join(booksDir, slug, 'waypoints.json'), 'utf8'));
      const stops = Array.isArray(waypoints) ? waypoints : (waypoints.waypoints ?? []);
      if (stops.length === 0) continue;
      checked++;
      const description = bookMetaDescription({
        title: book.title,
        author: book.author,
        city: book.setting.city,
        stopNames: stops.map((stop: { name: string }) => stop.name),
      });
      expect(description.length, `${slug}: ${description}`).toBeLessThanOrEqual(
        DESCRIPTION_MAX_LENGTH,
      );
      expect(description, slug).toContain(book.title);
      expect(description.startsWith(`${stops.length} real places`), slug).toBe(true);
    }
    expect(checked).toBeGreaterThan(400);
  });
});

describe('hubMetaDescription', () => {
  it('names the most-read titles after the head', () => {
    expect(
      hubMetaDescription(
        '7 books by Charles Dickens, their real places mapped in narrative order',
        ['A Christmas Carol', 'Great Expectations', 'Bleak House', 'David Copperfield'],
      ),
    ).toBe(
      '7 books by Charles Dickens, their real places mapped in narrative order: A Christmas Carol, Great Expectations and Bleak House.',
    );
  });

  it('sheds titles before it would truncate', () => {
    const description = hubMetaDescription(
      '58 books set in the United Kingdom across 30 cities, their real places mapped in narrative order',
      ['Harry Potter and the Philosopher’s Stone', 'Pride and Prejudice', 'Jane Eyre'],
    );
    expect(description.length).toBeLessThanOrEqual(DESCRIPTION_MAX_LENGTH);
    expect(description).toContain('United Kingdom');
  });

  it('falls back to the bare head when no title fits', () => {
    const head =
      '123 real places from 20 novels set in a very long city name indeed, mapped in the order each story visits them';
    expect(hubMetaDescription(head, ['A Very Long Title That Will Not Fit At All Here'])).toBe(
      `${head}.`,
    );
    expect(hubMetaDescription(head, [])).toBe(`${head}.`);
  });
});
