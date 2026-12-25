// The target layout: which colour each empty pane should become, given the glass in hand and what
// can still be expected. Everything Hard does is judged by how good a plan it leaves.
import { COLOURS, EMBER, FIELD_BONUS, FIELD_COLOURS, FIELD_FROM, FINISH_FROM, KEEP, PRISM } from '../types';
import { BIT, CENTRE_JOINTS, J, JOINTS_AT, JOINT_BITS, N, NONE, WEIGHT, bits, largest, metBy, noFacts, type Board, type Facts, type Goal } from './board';

export const COLOUR_COUNT = COLOURS.length;
export const CLEAR = COLOUR_COUNT;
/** shards by colour index, clear last */
export type Rack = Int8Array;

/** What a plan costs to be short of glass, in points a shard, and how gradually that sets in. */
export interface Budget {
  price: number; ease: number;
  /** the share of all glass to come that could be of one colour, and what it costs to want more */
  share: number; mono: number;
  /** a shard that will crack */
  spill: number;
}

export interface Prospect {
  /** panes really glazed, as bits */
  done: number;
  glass: Rack;
  goals: readonly Goal[];
  /** how much of each goal to count while it's only planned */
  sure: readonly number[];
  /** the same for a joint or a field, by the number of its panes still to come */
  pane: readonly number[];
  /** a dull joint that may still pay an offcut */
  dull: number;
  /** shards this player can still expect to gain */
  income: number;
  /** nothing more will be drawn this firing: glass that's neither spent nor kept will crack */
  closing: boolean;
}

const soft = (x: number) => (x > 12 ? x : x < -12 ? 0 : Math.log1p(Math.exp(x)));
/** price of being short by -16..47 shards for an income, worked out once each */
const prices = new Map<string, { all: Float64Array; one: Float64Array }>();
const LOW = 16;
function pricesFor(income: number, b: Budget) {
  const key = `${income.toFixed(1)}/${b.price}/${b.ease}/${b.share}/${b.mono}`;
  let p = prices.get(key);
  if (!p) {
    if (prices.size > 500) prices.clear();
    p = {
      all: Float64Array.from({ length: 64 }, (_, i) => b.price * b.ease * soft((i - LOW - income) / b.ease)),
      one: Float64Array.from({ length: 64 }, (_, i) => (i <= LOW ? 0 : b.mono * 1.5 * soft((i - LOW - b.share * income) / 1.5))),
    };
    prices.set(key, p);
  }
  return p;
}

const byWeight = [1, 2, 3, 4].map((n) => { let m = 0; for (let i = 0; i < N; i++) if (WEIGHT[i] === n) m |= BIT[i]; return m; });
/** which totals some of n1 ones, n2 twos, n3 threes and n4 fours can make, as bits */
const TOTALS = Int32Array.from({ length: 2 * 343 }, (_, k) => {
  let m = 1;
  [[1, k % 7], [2, Math.floor(k / 7) % 7], [3, Math.floor(k / 49) % 7], [4, Math.floor(k / 343)]].forEach(([w, n]) => { for (let x = 0; x < n; x++) m |= m << w; });
  return m;
});

/** A plan being worked on. Changing one pane updates only what that touches. */
class Draft {
  w: Board = new Int8Array(N);
  f: Facts = noFacts();
  private p!: Prospect;
  private b!: Budget;
  private price!: { all: Float64Array; one: Float64Array };
  private ember = new Float64Array(J); private prism = new Float64Array(J); private dull = new Float64Array(J);
  private joints = 0; private weight = 0; private panes = 0;
  /** by colour: field points, trust in the field (0: none), shards still to find, their price, glass with no use now */
  private field = new Float64Array(5); private hold = new Float64Array(5); private miss = new Int32Array(5); private cost = new Float64Array(5); private loose = new Int32Array(5);

  load(w: Board, p: Prospect, b: Budget): number {
    const { f } = this;
    this.p = p; this.b = b; this.price = pricesFor(p.income, b);
    for (let j = 0; j < J; j++) {
      const left = bits(JOINT_BITS[j] & ~p.done);
      this.ember[j] = EMBER * p.pane[left]; this.prism[j] = PRISM * p.pane[left]; this.dull[j] = left ? p.dull : 0;
    }
    this.w.fill(NONE);
    f.mask.fill(0); f.all = f.embers = f.prisms = f.heart = 0; f.size.fill(0);
    this.joints = this.weight = this.panes = 0;
    for (let i = 0; i < N; i++) if (w[i] >= 0) this.place(i, w[i]);
    for (let c = 0; c < 5; c++) this.colour(c);
    return this.value();
  }

  /** Joints, masks and totals for a pane that becomes `c`. */
  private place(i: number, c: number) {
    const { w, f } = this, was = w[i];
    for (const { j, a, b } of JOINTS_AT[i]) {
      const x = w[a], y = w[b];
      if (x < 0 || y < 0) continue;
      if (was >= 0) {
        if (x === y) { if (x === was) { f.embers--; if (j < CENTRE_JOINTS) f.heart--; this.joints -= this.ember[j]; } else this.joints -= this.dull[j]; }
        else if (x !== was && y !== was) { f.prisms--; this.joints -= this.prism[j]; } else this.joints -= this.dull[j];
      }
      if (c >= 0) {
        if (x === y) { if (x === c) { f.embers++; if (j < CENTRE_JOINTS) f.heart++; this.joints += this.ember[j]; } else this.joints += this.dull[j]; }
        else if (x !== c && y !== c) { f.prisms++; this.joints += this.prism[j]; } else this.joints += this.dull[j];
      }
    }
    if (was >= 0) { f.mask[was] &= ~BIT[i]; if (c < 0) { f.all &= ~BIT[i]; this.weight -= WEIGHT[i]; this.panes--; } }
    if (c >= 0) { f.mask[c] |= BIT[i]; if (was < 0) { f.all |= BIT[i]; this.weight += WEIGHT[i]; this.panes++; } }
    w[i] = c;
  }

  /** What one colour adds and costs. */
  private colour(c: number) {
    const { f, p } = this, m = f.mask[c], group = largest(m), n = bits(group), todo = m & ~p.done, g = p.glass[c];
    f.size[c] = n;
    if (n >= FIELD_FROM) { this.hold[c] = p.pane[bits(group & ~p.done)]; this.field[c] = n * this.hold[c]; } else { this.hold[c] = 0; this.field[c] = 0; }
    if (!todo) { this.miss[c] = 0; this.cost[c] = 0; this.loose[c] = g; return; }
    const n1 = bits(todo & byWeight[0]), n2 = bits(todo & byWeight[1]), n3 = bits(todo & byWeight[2]), n4 = todo & byWeight[3] ? 1 : 0;
    const miss = n1 + 2 * n2 + 3 * n3 + 4 * n4 - g;
    this.miss[c] = miss > 0 ? miss : 0;
    this.cost[c] = miss > 0 ? this.price.one[LOW + miss] : 0;
    // what could be spent on panes of this colour right away
    this.loose[c] = g ? g - (31 - Math.clz32(TOTALS[n1 + 7 * n2 + 49 * n3 + 343 * n4] & ((2 << g) - 1))) : 0;
  }

  set(i: number, c: number) {
    const was = this.w[i];
    this.place(i, c);
    if (was >= 0) this.colour(was);
    if (c >= 0) this.colour(c);
  }

  value(): number {
    const { p, b, f, field, hold, miss, cost, loose } = this, clear = p.glass[CLEAR];
    let v = this.weight + this.joints + (this.panes > FINISH_FROM ? this.panes - FINISH_FROM : 0), kinds = 0, all = 1;
    for (let c = 0; c < 5; c++) if (hold[c]) { v += field[c]; kinds++; all *= hold[c]; }
    if (kinds >= FIELD_COLOURS) v += FIELD_BONUS * all;
    for (let k = 0; k < p.goals.length; k++) if (metBy(p.goals[k].id, f, this.w)) v += p.goals[k].points * p.sure[k];
    const short = miss[0] + miss[1] + miss[2] + miss[3] + miss[4] - clear;
    v -= cost[0] + cost[1] + cost[2] + cost[3] + cost[4] + this.price.all[LOW + (short < -LOW ? -LOW : short)];
    if (p.closing) {
      const idle = loose[0] + loose[1] + loose[2] + loose[3] + loose[4] + clear - KEEP;
      if (idle > 0) v -= b.spill * idle;
    }
    return v;
  }
}
const draft = new Draft();

/** The worth of a planned window: what it promises, less what it takes in glass that may never come. */
export const appraise = (plan: Board, p: Prospect, b: Budget): number => draft.load(plan, p, b);

/** Improves a plan in place, a pane at a time, until nothing helps or the sweeps run out. Returns its worth. */
export function climb(plan: Board, p: Prospect, b: Budget, sweeps: number): number {
  let best = draft.load(plan, p, b);
  for (let s = 0; s < sweeps; s++) {
    let better = false;
    for (let i = 0; i < N; i++) {
      if (p.done & BIT[i]) continue;
      const was = draft.w[i];
      let keep = was;
      for (let c = NONE; c < COLOUR_COUNT; c++) {
        if (c === was) continue;
        draft.set(i, c);
        const v = draft.value();
        if (v > best + 1e-9) { best = v; keep = c; better = true; }
      }
      if (draft.w[i] !== keep) draft.set(i, keep);
    }
    if (!better) break;
  }
  plan.set(draft.w);
  return best;
}

/** Looks widely for a good plan by annealing: early on it also takes steps that cost a little. */
export function dream(start: Board, p: Prospect, b: Budget, steps: number, luck: () => number): { plan: Board; worth: number } {
  const free: number[] = [], best = start.slice();
  for (let i = 0; i < N; i++) if (!(p.done & BIT[i])) free.push(i);
  let at = draft.load(start, p, b), most = at;
  if (free.length) for (let k = 0; k < steps; k++) {
    const heat = 3 * (1 - k / steps) ** 2 + 0.05;
    const i = free[Math.floor(luck() * free.length)], was = draft.w[i], c = Math.floor(luck() * 6) - 1;
    if (c === was) continue;
    draft.set(i, c);
    const v = draft.value();
    if (v >= at || luck() < Math.exp((v - at) / heat)) { at = v; if (v > most) { most = v; best.set(draft.w); } } else draft.set(i, was);
  }
  return { worth: climb(best, p, b, 4), plan: best };
}

/** Shards of each colour the plan still takes. */
export function demand(plan: Board, done: number): Int8Array {
  const d = new Int8Array(COLOUR_COUNT);
  for (let i = 0; i < N; i++) if (plan[i] >= 0 && !(done & BIT[i])) d[plan[i]] += WEIGHT[i];
  return d;
}
