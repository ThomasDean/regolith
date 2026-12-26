// A window as the CPUs think of it: one byte a pane and one bit mask a colour, so that a whole
// window can be scored in about a microsecond. The rules themselves stay in window.ts and
// commissions.ts; tests/leadlight-cpu.test.ts checks that this agrees with them.
import { COMMISSIONS } from '../commissions';
import { CORNERS, JOINTS, JOINTS_OF, LINES, MIRROR, PANES, RIM, RING } from '../panes';
import { COLOURS, EMBER, FIELD_BONUS, FIELD_COLOURS, FIELD_FROM, FINISH_FROM, PRISM, type Colour } from '../types';

export const N = PANES.length;
export const NONE = -1;
/** a colour (0..4) for each pane, or NONE */
export type Board = Int8Array;

export const WEIGHT = Int8Array.from(PANES.map((p) => p.weight));

// Panes as bits on a 5 by 5 grid of q and r, with a spare column, so that a step to a neighbour is a shift.
export const BIT = Int32Array.from(PANES.map((p) => 1 << (p.q + 2 + 6 * (p.r + 2))));
const maskOf = (panes: readonly number[]) => panes.reduce((m, i) => m | BIT[i], 0);
const ALL = maskOf(PANES.map((p) => p.id));
const RIM_MASK = maskOf(RIM);
/** these panes and all that touch them */
export const spread = (m: number): number => (m | (m << 1) | (m >>> 1) | (m << 6) | (m >>> 6) | (m << 5) | (m >>> 5)) & ALL;
export const bits = (m: number): number => {
  m -= (m >>> 1) & 0x55555555;
  m = (m & 0x33333333) + ((m >>> 2) & 0x33333333);
  return Math.imul((m + (m >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
};

/** The largest group of touching panes within a mask (the first found, if two are as large). */
export function largest(mask: number): number {
  if (!(mask & (mask - 1))) return mask;
  let best = 0, most = 0, rest = mask;
  while (rest) {
    let group = rest & -rest;
    for (;;) { const next = spread(group) & rest; if (next === group) break; group = next; }
    rest &= ~group;
    const n = bits(group);
    if (n > most) { most = n; best = group; }
    if (bits(rest) <= most) break;
  }
  return best;
}

export const J = JOINTS.length;
const JA = Int8Array.from(JOINTS.map((j) => j[0])), JB = Int8Array.from(JOINTS.map((j) => j[1])), JC = Int8Array.from(JOINTS.map((j) => j[2]));
/** each pane's joints: which joint, and the two other panes there */
export const JOINTS_AT = PANES.map((p) => JOINTS_OF[p.id].map((j) => { const [a, b] = JOINTS[j].filter((i) => i !== p.id); return { j, a, b }; }));
export const JOINT_BITS = Int32Array.from(JOINTS.map((j) => maskOf(j)));
/** the joints round the centre come first: 0..5 */
export const CENTRE_JOINTS = JOINTS_OF[0].length;

/** Everything a commission may ask about, filled in by `read`. */
export interface Facts {
  /** panes of each colour, and of any */
  mask: Int32Array;
  all: number;
  embers: number; prisms: number;
  /** embers that touch the centre */
  heart: number;
  /** panes in the largest group of each colour */
  size: Int8Array;
}

export const noFacts = (): Facts => ({ mask: new Int32Array(5), all: 0, embers: 0, prisms: 0, heart: 0, size: new Int8Array(5) });
const facts = noFacts();

const full = (mask: number) => (f: Facts) => (f.all & mask) === mask;
const lines = LINES.map(maskOf);
const arches = RIM.map((_, i) => maskOf(Array.from({ length: 8 }, (_x, k) => RIM[(i + k) % RIM.length])));
const pairs = PANES.filter((p) => p.x < 0).map((p) => [p.id, MIRROR[p.id]] as const);
const atLeast = (f: Facts, n: number, panes: number) => { let k = 0; for (let c = 0; c < 5; c++) if (bits(f.mask[c] & panes) >= n) k++; return k; };

/** Whether each commission is met: the same rules as commissions.ts, quicker. */
const MET: Record<string, (f: Facts, w: Board) => boolean> = {
  ladder: (f) => (f.all & lines[0]) === lines[0] || (f.all & lines[1]) === lines[1] || (f.all & lines[2]) === lines[2],
  dial: full(maskOf(COMMISSIONS.dial.panes)),
  awning: (f) => atLeast(f, 2, RIM_MASK) >= 4,
  corners: full(maskOf(CORNERS)),
  arch: (f) => { for (let i = 0; i < arches.length; i++) if ((f.all & arches[i]) === arches[i]) return true; return false; },
  scales: (f) => f.embers >= 2 && f.prisms >= 2,
  lantern: full(maskOf([0, ...RING])),
  sampler: (f) => atLeast(f, 2, ALL) === 5,
  forge: (f) => f.embers >= 4,
  river: (f) => Math.max(f.size[0], f.size[1], f.size[2], f.size[3], f.size[4]) >= 6,
  almanac: (f) => f.prisms >= 7,
  wheel: full(RIM_MASK),
  hive: (f) => atLeast(f, 8, ALL) > 0,
  twins: (_, w) => { let n = 0; for (let i = 0; i < pairs.length; i++) if (w[pairs[i][0]] >= 0 && w[pairs[i][0]] === w[pairs[i][1]]) n++; return n >= 4; },
  ribbon: (_, w) => {
    for (let i = 0; i < 12; i++) {
      let seen = 0;
      for (let k = 0; k < 5; k++) { const c = w[7 + ((i + k) % 12)]; if (c < 0) { seen = 0; break; } seen |= 1 << c; }
      if (seen === 31) return true;
    }
    return false;
  },
  candle: (f) => f.heart >= 2,
};
const asWindow = (w: Board): (Colour | null)[] => Array.from(w, (c) => (c < 0 ? null : COLOURS[c]));
/** A commission added without a quick form here still works, only more slowly. */
export const metBy = (id: string, f: Facts, w: Board): boolean => (MET[id] ? MET[id](f, w) : COMMISSIONS[id].check(asWindow(w)));
export const isMet = (id: string, w: Board): boolean => { read(w); return metBy(id, facts, w); };

export const toBoard = (w: readonly (Colour | null)[]): Board => Int8Array.from(w, (c) => (c ? COLOURS.indexOf(c) : NONE));
export const maskOfBoard = (w: Board): number => { let m = 0; for (let i = 0; i < N; i++) if (w[i] >= 0) m |= BIT[i]; return m; };

function read(w: Board) {
  const f = facts;
  f.mask.fill(0);
  f.all = 0;
  for (let i = 0; i < N; i++) if (w[i] >= 0) { f.mask[w[i]] |= BIT[i]; f.all |= BIT[i]; }
  f.embers = f.prisms = f.heart = 0;
  for (let j = 0; j < J; j++) {
    const a = w[JA[j]], b = w[JB[j]], c = w[JC[j]];
    if (a < 0 || b < 0 || c < 0) continue;
    if (a === b) { if (b === c) { f.embers++; if (j < CENTRE_JOINTS) f.heart++; } } else if (b !== c && a !== c) f.prisms++;
  }
  for (let c = 0; c < 5; c++) f.size[c] = bits(largest(f.mask[c]));
}

/** A commission that a player hasn't met yet: what meeting it is worth to them. */
export interface Goal { id: string; points: number }

/** What a window scores as it stands, but for commissions met earlier: panes, joints, fields, finish and these goals. */
export function score(w: Board, goals: readonly Goal[]): number {
  read(w);
  const f = facts;
  let n = f.embers * EMBER + f.prisms * PRISM, panes = 0, kinds = 0;
  for (let i = 0; i < N; i++) if (w[i] >= 0) { n += WEIGHT[i]; panes++; }
  if (panes > FINISH_FROM) n += panes - FINISH_FROM;
  for (let c = 0; c < 5; c++) if (f.size[c] >= FIELD_FROM) { n += f.size[c]; kinds++; }
  if (kinds >= FIELD_COLOURS) n += FIELD_BONUS;
  for (const g of goals) if (metBy(g.id, f, w)) n += g.points;
  return n;
}
