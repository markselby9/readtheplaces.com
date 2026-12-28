import { describe, expect, it } from 'vitest';
import type { BuiltWaypoint } from '@rtp/schema';
import { distanceKm, groupIndexOf, isSimultaneous, stopGroups } from '../src/lib/stops.ts';

function wp(id: string, position: number, over: Partial<BuiltWaypoint> = {}): BuiltWaypoint {
  return {
    id,
    position,
    progressLabel: 'Part One',
    simultaneousWith: undefined,
    ...over,
  } as BuiltWaypoint;
}

describe('stopGroups', () => {
  it('gives every place its own stop when labels are coarse (The Stranger shape)', () => {
    const groups = stopGroups([
      wp('marengo', 0),
      wp('belcourt', 0.2),
      wp('harbour', 0.4),
      wp('beach', 0.6),
      wp('court', 0.8, { progressLabel: 'Part Two' }),
      wp('prison', 1, { progressLabel: 'Part Two' }),
    ]);
    expect(groups).toHaveLength(6);
    expect(groups.every((g) => g.length === 1)).toBe(true);
  });

  it('pairs only a declared simultaneity between neighbours (Mrs Dalloway at noon)', () => {
    const groups = stopGroups([
      wp('doorstep', 0.1, { progressLabel: '10:00' }),
      wp('big-ben', 0.12, { progressLabel: '10:00' }),
      wp('green-dress', 0.3, { progressLabel: '12:00', simultaneousWith: ['harley-street'] }),
      wp('harley-street', 0.3, { progressLabel: '12:00', simultaneousWith: ['green-dress'] }),
      wp('party', 0.9, { progressLabel: '19:00' }),
    ]);
    expect(groups.map((g) => g.map((w) => w.id))).toEqual([
      ['doorstep'],
      ['big-ben'],
      ['green-dress', 'harley-street'],
      ['party'],
    ]);
    expect(isSimultaneous(groups[2]!)).toBe(true);
    expect(isSimultaneous(groups[0]!)).toBe(false);
  });

  it('never merges a repeated label across the book', () => {
    const groups = stopGroups([
      wp('a', 0, { progressLabel: 'Chapter 1' }),
      wp('b', 0.5, { progressLabel: 'Chapter 9' }),
      wp('c', 1, { progressLabel: 'Chapter 1' }),
    ]);
    expect(groups).toHaveLength(3);
  });

  it('sorts by narrative position before grouping', () => {
    const groups = stopGroups([wp('late', 0.9), wp('early', 0.1)]);
    expect(groups.map((g) => g[0]!.id)).toEqual(['early', 'late']);
  });
});

describe('groupIndexOf', () => {
  it('finds the stop holding a waypoint id for ?stop= deep links', () => {
    const groups = stopGroups([wp('a', 0), wp('b', 0.5), wp('c', 1)]);
    expect(groupIndexOf(groups, 'b')).toBe(1);
    expect(groupIndexOf(groups, 'missing')).toBe(-1);
    expect(groupIndexOf(groups, null)).toBe(-1);
  });
});

describe('distanceKm', () => {
  it('puts Marengo a long way from Algiers and Belcourt next door', () => {
    const algiers: [number, number] = [3.042, 36.7538];
    expect(distanceKm([2.4138, 36.5126], algiers)).toBeGreaterThan(40);
    expect(distanceKm([3.06222, 36.75361], algiers)).toBeLessThan(5);
  });
});
