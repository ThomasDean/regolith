// The shape of a window: 19 panes, a hexagon of hexagons, and the 24 joints where three meet.
// Everyone's window is the same. Pure geometry, no rules (window.ts adds the preview).
//
// Pane ids run outward and clockwise from the top, so the rim reads like a clock:
//   0        the centre
//   1..6     the ring around it, at 12, 2, 4, 6, 8 and 10 o'clock
//   7..18    the rim: pane 7 + h is at h o'clock (7 is at 12). Even hours are the six corners.
//
// Positions suit flat-topped hexagons with side 1, x to the right and y down, centre at 0,0:
// a pane is 2 wide and √3 tall, and the whole window 8 wide and 5√3 (8.66) tall.

import type { Colour } from './types';

export interface Pane {
  id: number;
  /** axial coordinates */
  q: number;
  r: number;
  /** how many shards it takes, and the points it scores */
  weight: number;
  zone: 'centre' | 'ring' | 'rim';
  /** 0..11 for the ring (even hours only) and the rim; null for the centre */
  hour: number | null;
  /** the six panes at the points of the window */
  corner: boolean;
  /** the pane's middle */
  x: number;
  y: number;
}

/** Steps to the six neighbours, clockwise from straight up. */
export const STEPS: readonly (readonly [number, number])[] = [[0, -1], [1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0]];

const pane = (id: number, q: number, r: number, weight: number, zone: Pane['zone'], hour: number | null): Pane => ({
  id, q, r, weight, zone, hour, corner: zone === 'rim' && hour! % 2 === 0, x: 1.5 * q, y: Math.sqrt(3) * (r + q / 2),
});

export const PANES: readonly Pane[] = [
  pane(0, 0, 0, 4, 'centre', null),
  ...STEPS.map(([q, r], i) => pane(1 + i, q, r, 3, 'ring', 2 * i)),
  ...Array.from({ length: 12 }, (_, h) => {
    // even hours lie two steps out in one direction, odd hours between two directions
    const a = STEPS[Math.floor(h / 2)], b = STEPS[Math.ceil(h / 2) % 6];
    return pane(7 + h, a[0] + b[0], a[1] + b[1], h % 2 ? 2 : 1, 'rim', h);
  }),
];

const byAt = new Map(PANES.map((p) => [`${p.q},${p.r}`, p.id]));
/** The pane at axial q,r, or -1. */
export const paneAt = (q: number, r: number): number => byAt.get(`${q},${r}`) ?? -1;

/** For each pane, the panes it shares an edge with, clockwise from straight up. */
export const NEIGHBOURS: readonly (readonly number[])[] = PANES.map((p) => STEPS.map(([q, r]) => paneAt(p.q + q, p.r + r)).filter((i) => i >= 0));

/** The 24 joints: three panes each, lowest id first. */
export const JOINTS: readonly (readonly [number, number, number])[] = PANES.flatMap(({ id: a }) =>
  NEIGHBOURS[a].filter((b) => b > a).flatMap((b) => NEIGHBOURS[b].filter((c) => c > b && NEIGHBOURS[a].includes(c)).map((c) => [a, b, c] as const)));

/** Where each joint is, in the same units as the panes. */
export const JOINT_AT: readonly { x: number; y: number }[] = JOINTS.map((j) => ({
  x: j.reduce((n, i) => n + PANES[i].x, 0) / 3, y: j.reduce((n, i) => n + PANES[i].y, 0) / 3,
}));

/** The joints each pane is part of (indexes into JOINTS). */
export const JOINTS_OF: readonly (readonly number[])[] = PANES.map((p) => JOINTS.flatMap((j, i) => (j.includes(p.id) ? [i] : [])));

/** The pane opposite each one across the upright line through the middle (itself, for the five on the line). */
export const MIRROR: readonly number[] = PANES.map((p) => paneAt(-p.q, p.r + p.q));

export const RIM: readonly number[] = PANES.filter((p) => p.zone === 'rim').map((p) => p.id);
export const RING: readonly number[] = PANES.filter((p) => p.zone === 'ring').map((p) => p.id);
export const CORNERS: readonly number[] = PANES.filter((p) => p.corner).map((p) => p.id);
/** The three straight lines of five panes, corner to corner through the centre. */
export const LINES: readonly (readonly number[])[] = [0, 1, 2].map((d) => [-2, -1, 0, 1, 2].map((n) => paneAt(STEPS[d][0] * n, STEPS[d][1] * n)));

const HOURS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
/** "the centre", "the inner pane at two o'clock", "the rim pane at five o'clock" */
export const paneName = (id: number): string => {
  const p = PANES[id];
  return p.hour === null ? 'the centre' : `the ${p.zone === 'ring' ? 'inner' : 'rim'} pane at ${HOURS[p.hour]} o’clock`;
};

/** The largest group of touching panes in this colour, lowest ids first (the first found, if two are as large). */
export function largestGroup(w: readonly (Colour | null)[], colour: Colour): number[] {
  const seen = new Set<number>();
  let best: number[] = [];
  for (const { id } of PANES) {
    if (w[id] !== colour || seen.has(id)) continue;
    const group = [id];
    seen.add(id);
    for (let i = 0; i < group.length; i++) for (const j of NEIGHBOURS[group[i]]) if (w[j] === colour && !seen.has(j)) { seen.add(j); group.push(j); }
    if (group.length > best.length) best = group;
  }
  return best.sort((a, b) => a - b);
}
