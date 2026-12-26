import { describe, expect, it } from 'vitest';
import {
  adoptionSubtitle,
  atlasSubtitle,
  emphasisSize,
  hubCardSubtitle,
  ogCardSvg,
} from '../src/lib/og-card.ts';

describe('ogCardSvg', () => {
  it('sets the hub name large with its counts under the rule', () => {
    const svg = ogCardSvg({
      lead: 'Literary places in',
      emphasis: 'London',
      subtitle: '120 real places across 21 novels',
      accent: '#40634A',
    });
    expect(svg).toContain('Literary places in');
    expect(svg).toContain('>London</text>');
    expect(svg).toContain('120 real places across 21 novels');
    expect(svg).toContain('fill="#40634A"');
  });

  it('escapes names that carry markup characters', () => {
    const svg = ogCardSvg({
      lead: 'Literary places in',
      emphasis: 'New Bedford & Nantucket',
      subtitle: 'Listed and open for adoption',
      accent: '#4a453d',
    });
    expect(svg).toContain('New Bedford &amp; Nantucket');
    expect(svg).not.toContain('New Bedford & Nantucket');
  });

  it('shrinks long names to fit the card instead of running off it', () => {
    expect(emphasisSize('London')).toBe(80);
    expect(emphasisSize('Cold Mountain, North Carolina')).toBeLessThan(80);
    expect(emphasisSize('a'.repeat(200))).toBe(40);
  });
});

describe('hubCardSubtitle', () => {
  it('counts mapped places across every book on the hub', () => {
    expect(hubCardSubtitle(15, 3, 'book')).toBe('15 real places across 3 books');
  });

  it('keeps the singulars for a one-place, one-book hub and honours the noun', () => {
    expect(hubCardSubtitle(1, 1, 'novel')).toBe('1 real place across 1 novel');
  });

  it('invites adoption when nothing on the hub is mapped yet', () => {
    expect(hubCardSubtitle(0, 2, 'book')).toBe('Listed and open for adoption');
  });
});

describe('adoptionSubtitle', () => {
  it('counts the books waiting to be adopted', () => {
    expect(adoptionSubtitle(12)).toBe('12 books listed and open for adoption');
    expect(adoptionSubtitle(1)).toBe('1 book listed and open for adoption');
  });

  it('invites a proposal instead of promising zero open books', () => {
    expect(adoptionSubtitle(0)).toBe('Propose a book that is not here yet');
  });
});

describe('atlasSubtitle', () => {
  it('counts places, books and cities in one line', () => {
    expect(atlasSubtitle(2396, 426, 298)).toBe('2396 real places in 426 books across 298 cities');
  });

  it('keeps the singulars, city included', () => {
    expect(atlasSubtitle(1, 1, 1)).toBe('1 real place in 1 book across 1 city');
  });
});
