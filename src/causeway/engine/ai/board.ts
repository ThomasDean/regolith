// The map, post and a seat's position as small numbers and flat arrays, so the CPU can weigh
// thousands of plans in a few milliseconds. Built only from what the seat can see.
import { BAGS, CHARTERS, POST } from '../mail';
import { LINKS, REGIONS, TOWNS } from '../map';
import { longestLine } from '../network';
import { costOf, suitOf } from '../pay';
import { CREW, LINK_POINTS, PER_SUIT, TERRAINS, type CState, type LinkId, type TownId, type Work } from '../types';

export const NT = TOWNS.length, NL = LINKS.length;
export const TOWN_I: Record<TownId, number> = Object.fromEntries(TOWNS.map((t, i) => [t.id, i]));
export const LINK_I: Record<LinkId, number> = Object.fromEntries(LINKS.map((l, i) => [l.id, i]));
/** each link's two towns, length, points and suit (0-4 in TERRAINS order, 5 for open country) */
export const LA = Int32Array.from(LINKS, (l) => TOWN_I[l.a]), LB = Int32Array.from(LINKS, (l) => TOWN_I[l.b]);
export const LEN = Int32Array.from(LINKS, (l) => l.length), PTS = Int32Array.from(LINKS, (l) => LINK_POINTS[l.length]);
export const OPEN = 5, WILD = 5;
export const SUIT = Int32Array.from(LINKS, (l) => (l.terrain === 'open' ? OPEN : TERRAINS.indexOf(l.terrain)));
export const AT: number[][] = TOWNS.map((_, t) => LINKS.flatMap((_l, i) => (LA[i] === t || LB[i] === t ? [i] : [])));
export const REGION_BIT = Int32Array.from(TOWNS, (t) => 1 << REGIONS.findIndex((r) => r.id === t.region));
/** how many regions a set of region bits holds */
export const COUNT = Int32Array.from({ length: 1 << REGIONS.length }, (_, m) => { let n = 0; for (let x = m; x; x &= x - 1) n++; return n; });

export interface Job { id: string; a: number; b: number; points: number }
export const jobOf = (id: string): Job => { const p = POST[id]; return { id, a: TOWN_I[p.a], b: TOWN_I[p.b], points: p.points }; };
const ALL_BAGS = BAGS.map((b) => jobOf(b.id)), ALL_CHARTERS = CHARTERS.map((c) => jobOf(c.id));

/** cards by suit: TERRAINS order, then crew */
export type Hand = number[];
export function handOf(cards: Work[]): Hand {
  const h = [0, 0, 0, 0, 0, 0];
  for (const c of cards) { const x = suitOf(c); if (x) h[x === 'crew' ? WILD : TERRAINS.indexOf(x)]++; }
  return h;
}

export interface Rival { pid: number; pieces: number; cards: number; root: Int32Array; score: number; line: number }

export interface Pos {
  pid: number;
  seats: number;
  pieces: number;
  hand: Hand;
  /** 1 where this seat could still lay the link (pieces and cards aside) */
  free: Uint8Array;
  /** cards each link takes today */
  cost: Int32Array;
  mine: number[];
  /** joined-up towns share a root; `mask` holds the regions of the part at each root */
  root: Int32Array;
  mask: Int32Array;
  /** how many towns are in the part at each root: 1 means no track there */
  size: Int32Array;
  /** the most regions any part reaches */
  most: number;
  /** rivals' links this seat hasn't built beside: each could carry a bag by running rights */
  rights: number[];
  theirs: Uint8Array;
  rivals: Rival[];
  mail: Job[];
  /** kept charters not yet joined, and the points of those that are */
  charters: Job[];
  finished: number;
  /** bags and charters nobody has shown yet */
  bagsToCome: Job[];
  chartersToCome: Job[];
  chartersLeft: number;
  /** cards that could be anywhere out of sight, by suit */
  unseen: Hand;
  wagons: Hand[];
  deckLeft: number;
}

export function find(root: Int32Array, t: number): number { while (root[t] !== t) t = root[t]; return t; }

/** Which towns a seat's links join. */
export function rootsOf(links: number[]): Int32Array {
  const root = Int32Array.from({ length: NT }, (_, i) => i);
  for (const l of links) { const a = find(root, LA[l]), b = find(root, LB[l]); if (a !== b) root[b] = a; }
  for (let t = 0; t < NT; t++) root[t] = find(root, t);
  return root;
}
export function masksOf(root: Int32Array): Int32Array {
  const mask = new Int32Array(NT);
  for (let t = 0; t < NT; t++) mask[root[t]] |= REGION_BIT[t];
  return mask;
}

export function sizesOf(root: Int32Array): Int32Array {
  const size = new Int32Array(NT);
  for (let t = 0; t < NT; t++) size[root[t]]++;
  return size;
}

export const mostOf = (mask: Int32Array): number => { let n = 0; for (let t = 0; t < NT; t++) if (COUNT[mask[t]] > n) n = COUNT[mask[t]]; return n; };
const flags = (links: number[]) => { const f = new Uint8Array(NL); for (const l of links) f[l] = 1; return f; };

/** The game as `pid` sees it. Charters still being chosen don't count as kept. */
export function positionOf(s: CState, pid: number): Pos {
  const me = s.players[pid], links = s.players.map((): number[] => []), free = new Uint8Array(NL), cost = new Int32Array(NL), rights: number[] = [];
  LINKS.forEach((l, i) => {
    const slots = s.built[l.id], mine = slots.includes(pid);
    for (const q of slots) if (q !== null) links[q].push(i);
    free[i] = !mine && slots.includes(null) ? 1 : 0;
    cost[i] = costOf(s, l.id);
    if (!mine && slots.some((q) => q !== null)) rights.push(i);
  });
  const root = rootsOf(links[pid]), kept = me.charters.filter((c) => c.kept).map((c) => jobOf(c.id)), hand = handOf(me.hand), wagons = s.wagons.map(handOf);
  const known = [handOf(s.discard), hand, ...wagons], seenBags = new Set([...s.mail.map((b) => b.id), ...s.players.flatMap((p) => p.bags)]);
  const held = new Set(me.charters.map((c) => c.id));
  return {
    pid, seats: s.players.length, pieces: me.pieces, hand, free, cost, mine: links[pid], root, mask: masksOf(root), size: sizesOf(root), most: mostOf(masksOf(root)), rights, theirs: flags(rights),
    rivals: s.players.filter((p) => p.id !== pid).map((p) => ({
      pid: p.id, pieces: p.pieces, cards: p.hand.length, root: rootsOf(links[p.id]), score: p.points.links + p.points.mail + p.points.tolls, line: longestLine(s, p.id).sections,
    })),
    mail: s.mail.map((b) => jobOf(b.id)),
    charters: kept.filter((c) => root[c.a] !== root[c.b]),
    finished: kept.reduce((n, c) => n + (root[c.a] === root[c.b] ? c.points : 0), 0),
    bagsToCome: s.bagDeck.length ? ALL_BAGS.filter((b) => !seenBags.has(b.id)) : [],
    chartersToCome: ALL_CHARTERS.filter((c) => !held.has(c.id)), chartersLeft: s.charterDeck.length,
    unseen: [0, 1, 2, 3, 4, 5].map((x) => Math.max(0, (x === WILD ? CREW : PER_SUIT) - known.reduce((n, h) => n + h[x], 0))),
    wagons, deckLeft: s.deck.length + s.discard.length,
  };
}
