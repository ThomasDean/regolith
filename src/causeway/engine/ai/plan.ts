// Planning: which track to lay between now and the end. A plan is a list of links; its worth is the
// points it should bring less the turns it takes, at what a turn is worth. Plans are grown from
// routes that serve charters and mail, then improved link by link.
import { REGION_POINTS } from '../types';
import { AT, COUNT, find, LA, LB, LEN, NL, NT, OPEN, SUIT, WILD, type Hand, type Job, type Pos } from './board';

/** What a player cares about. Hard uses `BALANCED`; the others are for trying out one-track strategies. */
export interface Style {
  /** points a turn is worth */
  turn: number;
  charters: number;
  mail: number;
  regions: number;
  links: number;
  /** weight on mail not yet turned up that the network would already join */
  future: number;
  /** points lost, on average, for each unbuilt link a rival could take */
  risk: number;
  /** weight on a gap a rival may close first */
  hurry: number;
  prospect: number;
  /** weight on charters not yet drawn that the network would already join */
  later: number;
  line: number;
}
export const BALANCED: Style = { turn: 5.4, charters: 1, mail: 1, regions: 1, links: 1, future: 1, risk: 1, hurry: 1, prospect: 1, later: 1, line: 1 };

export interface Aim extends Job {
  /** points for joining them, and lost if they never are */
  gain: number;
  miss: number;
  /** may cross one rival link */
  rights: boolean;
}

export interface Task {
  p: Pos;
  style: Style;
  hand: Hand;
  aims: Aim[];
  /** pairs worth a little if the network happens to join them */
  extras: { a: number; b: number; v: number }[];
  /** worth of each link in itself: its points less the chance of losing it */
  worth: Float64Array;
  /** what a section of each suit costs in turns, for finding routes */
  toll: Float64Array;
  /** turns left, as far as anyone can tell */
  turns: number;
  free: Uint8Array;
}

/** `bonus`: what it may win by having the longest line, too slow to count for every try */
export interface Plan { links: number[]; value: number; bonus: number }

// ---------------------------------------------------------------- how long it takes

const spare = [0, 0, 0, 0, 0], opens = new Int32Array(NL);
/** useful cards a turn's gathering brings when a share `p` of the unseen cards would be useful */
export const PACE = { base: 1.0, slope: 2.4, odd: 0.25, over: 7, rival: 0.55, reach: 6, slow: 2.9, lay: 2.5, last: 1.5, wild: 0.5, card: 0.12, doubt: 0.15 };

/** Turns of gathering before a hand covers what's needed (`need` by suit, plus links over open country). */
export function gathers(hand: Hand, need: ArrayLike<number>, nOpen: number, openLens: ArrayLike<number>, unseen: Hand): number {
  let short = 0, useful = 0, all = 0;
  for (let x = 0; x < 6; x++) all += unseen[x];
  for (let x = 0; x < 5; x++) {
    const d = need[x] - hand[x];
    if (d > 0) { short += d; useful += unseen[x]; spare[x] = 0; } else spare[x] = -d;
  }
  // open country: the longest piles nobody else needs go to the longest links
  for (let k = 0; k < nOpen; k++) {
    let best = 0;
    for (let x = 1; x < 5; x++) if (spare[x] > spare[best]) best = x;
    const n = openLens[k], use = Math.min(n, spare[best]);
    spare[best] -= use;
    if (use < n) { short += (n - use) * 0.85; useful += all * 0.12; }
  }
  short -= hand[WILD];
  if (short <= 0) return 0;
  const share = all ? Math.min(1, (useful + unseen[WILD]) / all) : 0.6;
  return PACE.odd + short / (PACE.base + PACE.slope * share);
}

// ---------------------------------------------------------------- what a plan is worth

const root = new Int32Array(NT), mask = new Int32Array(NT), size = new Int32Array(NT), need = new Float64Array(6);

/** Points the plan should bring, less its turns. Kept free of allocation: it runs thousands of times a move. */
export function valueOf(k: Task, links: ArrayLike<number>, n: number, hand: Hand = k.hand): number {
  const { p, style } = k;
  root.set(p.root); mask.set(p.mask); size.set(p.size); need.fill(0);
  let v = 0, sections = 0, nOpen = 0, most = p.most;
  for (let i = 0; i < n; i++) {
    const l = links[i], len = LEN[l], a = find(root, LA[l]), b = find(root, LB[l]);
    v += k.worth[l]; sections += len;
    if (SUIT[l] === OPEN) opens[nOpen++] = len; else need[SUIT[l]] += len;
    if (a !== b) { root[b] = a; mask[a] |= mask[b]; size[a] += size[b]; if (COUNT[mask[a]] > most) most = COUNT[mask[a]]; }
  }
  if (sections > p.pieces) return -1e6;
  for (let t = 0; t < NT; t++) root[t] = find(root, t);
  for (let i = 0; i < k.aims.length; i++) {
    const j = k.aims[i], a = root[j.a], b = root[j.b];
    let ok = a === b;
    if (!ok && j.rights && size[a] + size[b] > 2) { // some of the way must be this seat's own
      for (const l of p.rights) {
        const c = root[LA[l]], d = root[LB[l]];
        if ((c === a && d === b) || (c === b && d === a)) { ok = true; v -= 1.5; break; }
      }
    }
    v += ok ? j.gain : -j.miss;
  }
  for (let i = 0; i < k.extras.length; i++) { const e = k.extras[i]; if (root[e.a] === root[e.b]) v += e.v; }
  v += REGION_POINTS[most] * style.regions;
  for (let i = 1; i < nOpen; i++) for (let j = i; j > 0 && opens[j] > opens[j - 1]; j--) { const x = opens[j]; opens[j] = opens[j - 1]; opens[j - 1] = x; }
  const turns = n + gathers(hand, need, nOpen, opens, p.unseen);
  v -= style.turn * turns;
  // past the end of the game nothing gets built
  if (turns > k.turns) v -= PACE.over * (turns - k.turns);
  return v;
}
// ---------------------------------------------------------------- routes

const dist = new Float64Array(2 * NT), via = new Int32Array(2 * NT), from = new Int32Array(2 * NT), price = new Float64Array(NL), edge: number[] = [];
const FREE = 0, THEIRS = 1;

/** The links to add to a plan to join two towns as cheaply as possible, or null if there's no way. `wobble` varies the prices so other routes come up. */
export function routeTo(k: Task, plan: number[], j: { a: number; b: number; rights: boolean }, wobble?: () => number): { links: number[]; cost: number } | null {
  const { p } = k, rights = j.rights && p.rights.length > 0;
  for (let l = 0; l < NL; l++) price[l] = k.free[l] ? Math.max(0.3, k.toll[l]) * (wobble ? wobble() : 1) : Infinity;
  for (const l of p.mine) price[l] = FREE;
  for (const l of plan) price[l] = FREE;
  dist.fill(Infinity);
  dist[j.a] = 0;
  edge.length = 0; edge.push(j.a);
  // each town twice: before and after crossing a rival's link
  while (edge.length) {
    let i = 0;
    for (let x = 1; x < edge.length; x++) if (dist[edge[x]] < dist[edge[i]]) i = x;
    const t = edge[i], d = dist[t], town = t % NT, crossed = t >= NT;
    edge[i] = edge[edge.length - 1]; edge.pop();
    if (town === j.b) {
      const links: number[] = [];
      for (let x = t; x !== j.a; x = from[x]) if (via[x] >= 0) links.push(via[x]);
      return { links, cost: d };
    }
    for (const l of AT[town]) {
      const u = LA[l] === town ? LB[l] : LA[l], v = crossed ? u + NT : u, c = d + price[l];
      if (c < dist[v]) { if (!edge.includes(v)) edge.push(v); dist[v] = c; from[v] = t; via[v] = price[l] === FREE ? -1 : l; }
      if (rights && !crossed && d + 2 < dist[u + NT] && p.theirs[l] === THEIRS) { if (!edge.includes(u + NT)) edge.push(u + NT); dist[u + NT] = d + 2; from[u + NT] = t; via[u + NT] = -1; }
    }
  }
  return null;
}

// ---------------------------------------------------------------- improving a plan

/** Adds routes and links that pay, drops ones that don't, until nothing helps. */
const at = new Uint8Array(NL);
export function climb(k: Task, start: number[], rounds = 5): Plan {
  let links = [...start], value = valueOf(k, links, links.length);
  if (value < -1e5) { while (links.length && value < -1e5) { links.pop(); value = valueOf(k, links, links.length); } }
  for (let round = 0; round < rounds; round++) {
    const before = value;
    // drop what doesn't pay
    for (let i = links.length - 1; i >= 0; i--) {
      const l = links[i], last = links.pop()!;
      if (i < links.length) links[i] = last;
      const v = valueOf(k, links, links.length);
      if (v >= value) value = v; else { links.push(last); links[i] = l; }
    }
    // the best route to anything still apart
    for (let tries = 0; tries < 3; tries++) {
      let best: number[] | null = null, top = value + 1e-6;
      for (const j of k.aims) {
        const way = routeTo(k, links, j);
        if (!way || !way.links.length) continue;
        const next = links.concat(way.links), v = valueOf(k, next, next.length);
        if (v > top) { top = v; best = next; }
      }
      if (!best) break;
      links = best; value = top;
    }
    // the best single link
    for (let tries = 0; tries < 3; tries++) {
      let best = -1, top = value + 1e-6;
      const n = links.length;
      at.fill(0); for (const l of links) at[l] = 1;
      for (let l = 0; l < NL; l++) {
        if (!k.free[l] || at[l]) continue;
        links[n] = l;
        const v = valueOf(k, links, n + 1);
        if (v > top) { top = v; best = l; }
      }
      links.length = n;
      if (best < 0) break;
      links.push(best); value = top;
    }
    if (value <= before + 1e-6) break;
  }
  return { links, value, bonus: 0 };
}

/** One link for another, wherever that helps. */
export function trade(k: Task, plan: Plan): Plan {
  const links = [...plan.links];
  let value = plan.value;
  for (let i = 0; i < links.length; i++) {
    let best = -1, top = value + 1e-6;
    const old = links[i];
    at.fill(0); for (const l of links) at[l] = 1;
    for (let l = 0; l < NL; l++) {
      if (!k.free[l] || at[l]) continue;
      links[i] = l;
      const v = valueOf(k, links, links.length);
      if (v > top) { top = v; best = l; }
    }
    links[i] = best >= 0 ? best : old;
    value = best >= 0 ? top : value;
  }
  return { links, value, bonus: 0 };
}
