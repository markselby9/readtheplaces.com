import type { BuiltWaypoint } from '@rtp/schema';

/**
 * The unit the reader moves through is a stop, and a stop is one place —
 * unless the data declares a simultaneity.
 *
 * Waypoints used to be grouped by progressLabel, which reads sensibly for a
 * clock-ordered novel ("12:00" holds two places) and collapses for a cited
 * book whose labels are coarse: The Stranger's six places carry only
 * "Part One" and "Part Two", so the reader offered "Stop 1 of 2" and framed
 * four pins spanning 80 km as one moment. 98 books had a label group of
 * three or more. A shared label says "about the same time"; only a declared
 * `simultaneousWith`, between neighbours in narrative order, earns the
 * paired treatment (DESIGN §3.3).
 */
export function stopGroups(waypoints: BuiltWaypoint[]): BuiltWaypoint[][] {
  const ordered = [...waypoints].sort((a, b) => a.position - b.position);
  const groups: BuiltWaypoint[][] = [];
  for (const w of ordered) {
    const last = groups[groups.length - 1];
    const prev = last?.[last.length - 1];
    const joinsPrev =
      prev !== undefined &&
      ((prev.simultaneousWith ?? []).includes(w.id) ||
        (w.simultaneousWith ?? []).includes(prev.id));
    if (joinsPrev) last.push(w);
    else groups.push([w]);
  }
  return groups;
}

/**
 * True only where the author deliberately holds two places in one moment.
 * Several waypoints at the same label usually means nothing: Clarissa's
 * doorstep and Big Ben are both at ten, same person, two hundred metres
 * apart. Only the data saying so earns the paired treatment.
 */
export function isSimultaneous(group: BuiltWaypoint[]): boolean {
  return group.length > 1 && group.some((w) => (w.simultaneousWith ?? []).length > 0);
}

/** Which stop group holds a waypoint id, for ?stop= deep links. -1 if none. */
export function groupIndexOf(groups: BuiltWaypoint[][], id: string | null): number {
  if (!id) return -1;
  return groups.findIndex((g) => g.some((w) => w.id === id));
}

/** Great-circle distance in kilometres between two [lon, lat] points. */
export function distanceKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b[1] - a[1]);
  const dLon = rad(b[0] - a[0]);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
