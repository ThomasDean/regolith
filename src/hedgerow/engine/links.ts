// What feeds each bird, and who keeps it company.
import { BIRDS, PLANTS } from './birds';
import { SPACES, STATIONS, stationOf, type HPlayer, type Link } from './types';

type Hedge = Pick<HPlayer, 'hedge' | 'plants'>;

/** the spaces up, left, right and down of each space, in that order */
export const NEIGHBOURS: number[][] = Array.from({ length: SPACES }, (_, i) => [
  i - STATIONS, stationOf(i) > 0 ? i - 1 : -1, stationOf(i) < STATIONS - 1 ? i + 1 : -1, i + STATIONS,
].filter((x) => x >= 0 && x < SPACES));

/** One bird's links: food, then company. At most one of each. */
export function linksAt(p: Hedge, space: number): Link[] {
  const t = p.hedge[space], c = t && BIRDS[t.id];
  if (!c) return [];
  const out: Link[] = [];
  if (PLANTS[p.plants[stationOf(space)]]?.grows === c.food) out.push({ space, why: 'food', from: 'plant' });
  const friend = c.company && NEIGHBOURS[space].find((n) => { const x = p.hedge[n]; return x && BIRDS[x.id]?.kin === c.company; });
  if (typeof friend === 'number') out.push({ space, why: 'company', from: friend });
  return out;
}

export const links = (p: Hedge): Link[] => p.hedge.flatMap((t, i) => (t ? linksAt(p, i) : []));
/** both links: it sings twice */
export const hasBoth = (p: Hedge, space: number) => linksAt(p, space).length === 2;
