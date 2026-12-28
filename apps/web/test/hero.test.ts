import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HERO_CLASSICS, heroClassicFor } from '../src/lib/hero.ts';

const booksDir = join(import.meta.dirname, '..', '..', '..', 'books');

describe('heroClassicFor', () => {
  it('is deterministic for a given date', () => {
    const morning = new Date('2026-12-28T01:00:00Z');
    const night = new Date('2026-12-28T23:59:59Z');
    expect(heroClassicFor(morning)).toEqual(heroClassicFor(night));
  });

  it('always returns a member of the curated list', () => {
    for (let i = 0; i < 60; i++) {
      const pick = heroClassicFor(new Date(Date.UTC(2026, 0, 1 + i)));
      expect(HERO_CLASSICS).toContainEqual(pick);
    }
  });

  it('rotates daily and cycles through every classic', () => {
    const picks = Array.from({ length: HERO_CLASSICS.length }, (_, i) =>
      heroClassicFor(new Date(Date.UTC(2026, 0, 1 + i))),
    );
    for (let i = 1; i < picks.length; i++) {
      expect(picks[i]?.slug).not.toBe(picks[i - 1]?.slug);
    }
    expect(new Set(picks.map((p) => p.slug)).size).toBe(HERO_CLASSICS.length);
  });
});

describe('HERO_CLASSICS', () => {
  it('every slug exists in the corpus with waypoints to walk', () => {
    for (const { slug } of HERO_CLASSICS) {
      expect(existsSync(join(booksDir, slug, 'book.json')), slug).toBe(true);
      const waypoints = JSON.parse(readFileSync(join(booksDir, slug, 'waypoints.json'), 'utf8'));
      expect(Array.isArray(waypoints) && waypoints.length >= 5, slug).toBe(true);
    }
  });

  it('has no duplicate slugs', () => {
    expect(new Set(HERO_CLASSICS.map((c) => c.slug)).size).toBe(HERO_CLASSICS.length);
  });
});
