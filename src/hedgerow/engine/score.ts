// What a hedge is worth: end rules, the parts of a score, winter's feeding, and previews.
import { BIRDS } from './birds';
import { hasBoth, links, linksAt, NEIGHBOURS } from './links';
import { FORAGE, FORAGE_PER_POINT, KINS, layerOf, LINK_POINTS, WINTER_MEAL, type HPlayer, type HState, type Kin, type Link } from './types';

const half = (n: number) => Math.floor(n / 2);
export const forageTotal = (p: HPlayer) => FORAGE.reduce((n, f) => n + p.forage[f], 0);
export const storedTotal = (p: HPlayer) => p.hedge.reduce((n, t) => n + (t?.stored ?? 0), 0);
export const birdCount = (p: HPlayer) => p.hedge.filter(Boolean).length;
export const kinsIn = (p: HPlayer): Kin[] => KINS.filter((k) => p.hedge.some((t) => t && BIRDS[t.id].kin === k));
/** how many birds in the hedge pass a test */
export const countWhere = (p: HPlayer, f: (id: string, space: number) => boolean) => p.hedge.reduce((n, t, i) => n + (t && f(t.id, i) ? 1 : 0), 0);
export const bothCount = (p: HPlayer) => countWhere(p, (_, i) => hasBoth(p, i));

/** The points a bird's year's-end rule is worth as the hedge stands (0 without one). */
export function endPoints(p: HPlayer, space: number): number {
  const t = p.hedge[space], a = t && BIRDS[t.id].ability;
  if (!a || a.on !== 'end') return 0;
  const r = a.rule;
  switch (r.k) {
    case 'kin': return r.pts * countWhere(p, (id, i) => i !== space && BIRDS[id].kin === r.kin);
    case 'hour': return r.pts * countWhere(p, (id, i) => i !== space && BIRDS[id].hour === r.hour);
    case 'layer': return r.pts * countWhere(p, (_, i) => layerOf(i) === r.layer);
    case 'beside': return r.pts * NEIGHBOURS[space].filter((n) => p.hedge[n]).length;
    case 'kins': return r.pts * kinsIn(p).length;
    case 'both': return r.pts * bothCount(p);
    case 'links': return Math.floor(links(p).length / r.per);
  }
}

export interface Parts { birds: number; links: number; stores: number; tallies: number; endings: number }

/** The score as things stand. */
export function partsOf(p: HPlayer): Parts {
  const parts: Parts = { birds: 0, links: links(p).length * LINK_POINTS, stores: storedTotal(p) + Math.floor(forageTotal(p) / FORAGE_PER_POINT), tallies: p.tallyPoints.reduce((a, b) => a + b, 0), endings: 0 };
  p.hedge.forEach((t, i) => {
    if (!t) return;
    const pts = BIRDS[t.id].points;
    parts.birds += t.away ? half(pts) : pts;
    parts.endings += endPoints(p, i);
  });
  return parts;
}
export const totalOf = (x: Parts) => x.birds + x.links + x.stores + x.tallies + x.endings;
export const scoreOf = (p: HPlayer) => totalOf(partsOf(p));

// ---------------------------------------------------------------- winter

/** What a bird eats at year's end: 2 forage, less 1 for each of its links. */
export const hungerAt = (p: HPlayer, space: number) => (p.hedge[space] ? WINTER_MEAL - linksAt(p, space).length : 0);

export interface WinterMeal {
  space: number;
  /** forage it needs (0 to 2) */
  need: number;
  /** what it eats from its own store, and from the supply; both 0 if it flies south */
  store: number;
  supply: number;
  away: boolean;
  /** points lost if it flies south */
  lost: number;
}
export interface WinterPlan {
  /** one for each bird, in reading order */
  meals: WinterMeal[];
  /** forage taken from the supply */
  supply: number;
  /** points this costs in all: birds flown, stores eaten and leftover forage spent */
  cost: number;
}

/**
 * How winter would go for this hedge as it stands. A bird eats from its own store or the supply, or
 * goes unfed and flies south: every mix is weighed, and the one that leaves most points is taken
 * (of equals, the one that keeps most birds).
 */
export function winterPlan(p: HPlayer): WinterPlan {
  const meals: WinterMeal[] = p.hedge.flatMap((t, space) => (t ? [{ space, need: hungerAt(p, space), store: 0, supply: 0, away: false, lost: 0 }] : []));
  const hungry = meals.filter((m) => m.need > 0), have = forageTotal(p);
  const most = Math.min(have, hungry.reduce((n, m) => n + m.need, 0));
  // best[u]: the least lost by the birds so far with u forage spent; a bird kept counts a little, to settle ties
  let best: { loss: number; how: number[] }[] = Array.from({ length: most + 1 }, (_, u) => ({ loss: u ? Infinity : 0, how: [] }));
  for (const m of hungry) {
    const t = p.hedge[m.space]!, pts = BIRDS[t.id].points;
    m.lost = pts - half(pts);
    best = best.map((_, u) => {
      let loss = best[u].loss + m.lost, how = -1, from = u; // -1: it flies
      for (let own = 0; own <= Math.min(t.stored, m.need); own++) {
        const v = u - (m.need - own), l = v < 0 ? Infinity : best[v].loss + own - 0.01;
        if (l < loss) { loss = l; how = own; from = v; }
      }
      return { loss, how: loss < Infinity ? [...best[from].how, how] : [] };
    });
  }
  const spend = (u: number) => Math.floor(have / FORAGE_PER_POINT) - Math.floor((have - u) / FORAGE_PER_POINT);
  let supply = 0;
  for (let u = 1; u <= most; u++) if (best[u].loss + spend(u) < best[supply].loss + spend(supply)) supply = u;
  let cost = spend(supply);
  hungry.forEach((m, i) => {
    const own = best[supply].how[i];
    if (own < 0) { m.away = true; cost += m.lost; return; }
    m.lost = 0;
    m.store = own;
    m.supply = m.need - own;
    cost += own;
  });
  return { meals, supply, cost };
}

// ---------------------------------------------------------------- previews

export interface LurePreview {
  /** every link it would make: its own first, then its new neighbours' */
  links: Link[];
  /** how many of those are its own (0 to 2) */
  own: number;
  /** what the score would go up by at once: printed points, links and end rules (not the forage spent) */
  points: number;
  /** spaces that would sing twice from now on and don't already, this one included */
  twice: number[];
}

/** What luring `card` into `space` would do. Cost and layer aren't checked (see whyNot). */
export function previewLure(s: HState, pid: number, card: string, space: number): LurePreview {
  const p = s.players[pid];
  if (!BIRDS[card] || !(space in p.hedge) || p.hedge[space]) return { links: [], own: 0, points: 0, twice: [] };
  const q: HPlayer = { ...p, hedge: p.hedge.map((t, i) => (i === space ? { id: card, stored: 0 } : t)) };
  const own = linksAt(q, space), made = [...own], twice: number[] = [];
  for (const n of [space, ...NEIGHBOURS[space]]) {
    const had = linksAt(p, n), now = linksAt(q, n);
    if (n !== space) made.push(...now.filter((l) => !had.some((h) => h.why === l.why)));
    if (now.length === 2 && had.length < 2 && BIRDS[q.hedge[n]!.id].ability.on === 'wake') twice.push(n);
  }
  return { links: made, own: own.length, points: scoreOf(q) - scoreOf(p), twice };
}
