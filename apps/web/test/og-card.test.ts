import { describe, expect, it } from 'vitest';
import { emphasisSize, ogCardSvg } from '../src/lib/og-card.ts';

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
