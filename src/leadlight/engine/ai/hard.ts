// Hard: draws up a target layout for its window, then tries each move by playing the rest of the
// firing out in its head, everyone drawing what their own window wants, and compares the plans it
// ends up with. The last firing's spending is searched outright.
import { random } from '../../../kit/engine';
import { COMMISSIONS } from '../commissions';
import { decider, kilnsEmpty, lastFiring, legal } from '../game';
import { NEIGHBOURS } from '../panes';
import { COLOURS, FIRINGS, GLASS, KEEP, type Counts, type LAction, type LState } from '../types';
import { BIT, N, WEIGHT, JOINT_BITS, bits, isMet, maskOfBoard, score, toBoard, type Board, type Goal } from './board';
import { CLEAR, COLOUR_COUNT, climb, demand, dream, type Budget, type Prospect, type Rack } from './plan';

export interface Tuning {
  budget: Budget;
  /** trust in a joint or field with so many panes still to come */
  pane: number;
  /** trust in a commission for each step still missing: any colour, and particular colours */
  any: number;
  own: number;
  dull: number;
  /** shards a player gains in a firing */
  income: number;
  /** a rival's gain against one's own */
  rival: number;
  /** a wanted shard, any other, and clear, when guessing draws */
  want: number; spare: number; clear: number;
  /** going first next firing */
  lead: number;
  steps: number;
  taste: number;
  plans: number;
  sweeps: number;
}
export const HARD: Tuning = {
  budget: { price: 4, ease: 2, share: 0.5, mono: 1, spill: 3 },
  pane: 0.94, any: 0.95, own: 0.88, dull: 0.6, income: 6.3, rival: 0.3, want: 2.4, spare: 1, clear: 2.8, lead: 1, steps: 4000, taste: 1, plans: 1, sweeps: 3,
};

const rackOf = (g: Counts): Rack => Int8Array.from(GLASS, (k) => g[k]);
const tallyOf = (xs: readonly string[]): Rack => { const r = new Int8Array(6); for (const x of xs) r[(GLASS as readonly string[]).indexOf(x)]++; return r; };
const total = (r: Rack) => r[0] + r[1] + r[2] + r[3] + r[4] + r[5];

/** Commissions that any glass will do for, so that only the panes matter. */
const ANY = new Set(['ladder', 'dial', 'corners', 'arch', 'lantern', 'wheel']);

interface Side {
  id: number;
  w: Board; done: number; glass: Rack;
  /** points that no longer depend on the window */
  banked: number;
  goals: Goal[]; sure: number[];
  /** the best few plans found, best first, and what the first of them still takes */
  plans: Board[]; need: Int8Array;
  /** what 1, 2… more shards of each kind would add to the plan */
  gain: Float64Array[] | null; had: Rack;
  finished: boolean;
}

interface Table { s: LState; me: number; left: number; sides: Side[]; kilns: Rack[]; bin: Rack; pane: number[]; t: Tuning }

/** steps each player still needs for each commission */
const missing = (id: string, w: LState['players'][0]['window']) => COMMISSIONS[id].need - COMMISSIONS[id].progress(w);

function goalsOf(s: LState, pid: number, w: Board, t: Tuning, gaps: number[][], met: readonly boolean[]): { goals: Goal[]; trust: number[] } {
  const goals: Goal[] = [], trust: number[] = [];
  s.commissions.forEach((c, slot) => {
    if (c.doneBy.includes(pid)) return;
    const [first, later] = COMMISSIONS[c.id].points, mine = gaps[slot][pid];
    const taken = c.doneBy.length > 0 || met[slot];
    if (isMet(c.id, w)) { goals.push({ id: c.id, points: c.doneBy.length ? later : first }); trust.push(1); return; }
    let odds = 1;
    if (!taken) s.players.forEach((p) => { if (p.id !== pid) odds += Math.exp((mine - gaps[slot][p.id]) / 1.5); });
    goals.push({ id: c.id, points: taken ? later : later + (first - later) / odds });
    trust.push((ANY.has(c.id) ? t.any : t.own) ** mine);
  });
  return { goals, trust };
}

export function hardAction(s: LState, t: Tuning = HARD): LAction {
  const moves = legal(s);
  if (moves.length === 1) return moves[0];
  const me = decider(s), left = lastFiring(s) ? 0 : FIRINGS - s.round, n = s.players.length;
  const seed = { rng: (s.turn + 1) * 7919 + me * 104729 + s.round }, luck = () => random(seed);
  const gaps = s.commissions.map((c) => s.players.map((p) => missing(c.id, p.window)));
  const pane = Array.from({ length: 12 }, (_, k) => t.pane ** k);
  const kilns = s.kilns.map(tallyOf), bin = tallyOf(s.bin), glassLeft = kilns.reduce((k, r) => k + total(r), 0);
  const open = !kilnsEmpty(s);
  const sides = s.players.map((p): Side => {
    const w = toBoard(p.window), done = maskOfBoard(w), g = goalsOf(s, p.id, w, t, gaps, []);
    return {
      id: p.id, w, done, glass: rackOf(p.glass), banked: p.points.commissions + p.points.cracks, goals: g.goals, sure: g.trust,
      plans: [w], need: new Int8Array(COLOUR_COUNT), gain: null, had: rackOf(p.glass), finished: p.window.every(Boolean),
    };
  });
  const table: Table = { s, me, left, sides, kilns, bin, pane, t };
  const drawing = open || s.choice?.kind === 'offcut';
  for (const side of sides) {
    if (side.id !== me && !open) continue;
    const p: Prospect = { done: side.done, glass: side.glass, goals: side.goals, sure: side.sure, pane: table.pane, dull: t.dull, income: left * t.income + (glassLeft * 1.15) / n, closing: !drawing };
    const got = Array.from({ length: t.plans }, () => dream(side.w, p, t.budget, (side.id === me ? t.steps : t.steps / 3) / t.plans, luck)).sort((a, b) => b.worth - a.worth);
    side.plans = got.map((x) => x.plan);
    side.need = demand(side.plans[0], side.done);
    if (t.taste && open) {
      const at = climbAll(side.plans, p, t, 1);
      side.gain = Array.from({ length: 6 }, (_, c) => {
        const out = new Float64Array(6);
        for (let k = 1; k < 6; k++) {
          if (k > (c === CLEAR ? 2 : 4)) { out[k] = out[k - 1] + 0.3; continue; }
          const glass = side.glass.slice();
          glass[c] += k;
          out[k] = Math.max(out[k - 1] + 0.1, climbAll(side.plans, { ...p, glass }, t, t.taste) - at);
        }
        return out;
      });
    }
  }

  let best = moves[0], most = -Infinity;
  const judge = (a: LAction, v: number) => { if (v > most) { most = v; best = a; } };
  const my = sides[me];

  if (s.choice?.kind === 'keep') {
    for (const a of moves) if (a.t === 'keep') judge(a, worthOf(table, my, tallyOf(a.glass), left, 3));
    return best;
  }
  if (s.choice?.kind === 'offcut') {
    for (const a of moves) if (a.t === 'offcut') {
      const racks = sides.map((x) => x.glass.slice()), b = bin.slice(), c = GLASS.indexOf(a.glass);
      racks[me][c]++; b[c]--;
      judge(a, outcome(table, kilns.map((k) => k.slice()), b, racks, (s.active + 1) % n, my, [], s.emptied));
    }
    return best;
  }

  if (open) {
    for (const a of moves) if (a.t === 'draw') {
      const ks = kilns.map((k) => k.slice()), b = bin.slice(), racks = sides.map((x) => x.glass.slice());
      const c = (GLASS as readonly string[]).indexOf(a.colour), empties = take(ks[a.kiln], c, racks[me]);
      if (empties) offcut(b, racks[me], my, t);
      judge(a, outcome(table, ks, b, racks, (me + 1) % n, my, [], empties && !ks.some(total) ? me : null));
    }
  }
  // glazing: the most promising few, by what they do for the plan
  const glazes = moves.flatMap((a) => {
    if (a.t !== 'glaze') return [];
    const next = glazed(table, my, a.pane, COLOURS.indexOf(a.colour), a.clear, gaps);
    return [{ a, ...next, v: left || open ? worthOf(table, next.side, next.side.glass, open ? left + glassLeft / n / t.income : left, 2) : 0 }];
  }).sort((x, y) => y.v - x.v);
  if (open) {
    for (const g of glazes.slice(0, 3)) {
      const racks = sides.map((x) => (x.id === me ? g.side.glass.slice() : x.glass.slice()));
      judge(g.a, outcome(table, kilns.map((k) => k.slice()), g.bin.slice(), racks, (me + 1) % n, g.side, g.met, null));
    }
    return best;
  }
  if (!left) {
    // nothing carries over: find the best way to spend what's left
    const plan = finale(my.w, my.glass, bin, my.goals, 40);
    if (!plan.first) return { t: 'pass' };
    const { pane: at, colour } = plan.first;
    return moves.find((a) => a.t === 'glaze' && a.pane === at && a.colour === COLOURS[colour]) ?? { t: 'pass' };
  }
  for (const g of glazes) judge(g.a, g.v);
  if (moves.some((a) => a.t === 'pass')) judge({ t: 'pass' }, worthOf(table, my, my.glass, left, 3, true));
  return best;
}

const climbAll = (plans: readonly Board[], p: Prospect, t: Tuning, sweeps: number) => plans.reduce((most, plan) => Math.max(most, climb(plan.slice(), p, t.budget, sweeps)), -Infinity);

/** What a player's position is worth with this rack, and this many firings to come. */
function worthOf(tb: Table, side: Side, glass: Rack, left: number, sweeps: number, stop = false): number {
  const { t } = tb;
  if (side.finished) return score(side.w, side.goals) + side.banked;
  const lost = stop ? Math.max(0, total(glass) - KEEP) : 0;
  const p: Prospect = { done: side.done, glass, goals: side.goals, sure: side.sure, pane: tb.pane, dull: t.dull, income: left * t.income, closing: !stop };
  return climbAll(side.plans, p, t, sweeps) + side.banked - lost * t.budget.spill;
}

/** My side of the table after glazing a pane. */
function glazed(tb: Table, my: Side, pane: number, colour: number, clear: number, gaps: number[][]): { side: Side; bin: Rack; met: boolean[] } {
  const { s, t } = tb, w = my.w.slice(), glass = my.glass.slice(), bin = tb.bin.slice();
  w[pane] = colour;
  glass[colour] -= WEIGHT[pane] - clear;
  glass[CLEAR] -= clear;
  const done = my.done | BIT[pane], plans = my.plans.map((x) => { const y = x.slice(); y[pane] = colour; return y; });
  const need = demand(plans[0], done);
  for (let k = dulls(w, done, pane); k > 0; k--) offcut(bin, glass, { ...my, need }, t);
  const g = goalsOf(s, my.id, w, t, gaps, []);
  const met = s.commissions.map((c) => !c.doneBy.includes(my.id) && isMet(c.id, w));
  return { side: { ...my, w, done, glass, plans, need, goals: g.goals, sure: g.trust, finished: my.finished || !w.includes(-1) }, bin, met };
}

/** Dull joints that a pane just laid has completed. */
function dulls(w: Board, done: number, pane: number): number {
  let n = 0;
  for (const m of JOINT_BITS) {
    if (!(m & BIT[pane]) || (m & done) !== m) continue;
    let seen = 0;
    for (let i = 0; i < N; i++) if (m & BIT[i]) seen |= 1 << w[i];
    if (bits(seen) === 2) n++;
  }
  return n;
}

// ---------------------------------------------------------------- the rest of the firing

/** Takes a colour (and any clear) from a kiln to a rack. True if that empties it. */
function take(kiln: Rack, colour: number, rack: Rack): boolean {
  rack[colour] += kiln[colour];
  kiln[colour] = 0;
  if (colour !== CLEAR) { rack[CLEAR] += kiln[CLEAR]; kiln[CLEAR] = 0; }
  return !total(kiln);
}

const wants = (rack: Rack, side: Side, c: number, t: Tuning) => {
  if (side.gain) { const k = Math.max(0, Math.min(4, rack[c] - side.had[c])); return side.gain[c][k + 1] - side.gain[c][k]; }
  return c === CLEAR ? t.clear : rack[c] < side.need[c] ? t.want : t.spare;
};

/** Takes the most wanted shard from the bin. */
function offcut(bin: Rack, rack: Rack, side: Side, t: Tuning) {
  let best = -1, most = -Infinity;
  for (let c = 0; c < 6; c++) if (bin[c]) { const v = wants(rack, side, c, t); if (v > most) { most = v; best = c; } }
  if (best >= 0) { bin[best]--; rack[best]++; }
}

/**
 * Plays the kilns out from here, each player drawing what suits their plan best, and says how
 * good that is for me: my own prospects, less a share of my closest rivals'.
 */
function outcome(tb: Table, kilns: Rack[], bin: Rack, racks: Rack[], turn: number, mine: Side, met: readonly boolean[], last: number | null): number {
  const { t, me, left } = tb, n = racks.length;
  let shards = kilns.reduce((k, r) => k + total(r), 0);
  for (let p = turn, idle = 0; shards && idle < n; p = (p + 1) % n) {
    const side = p === me ? mine : tb.sides[p], rack = racks[p];
    if (side.finished) { idle++; continue; }
    idle = 0;
    let bk = -1, bc = 0, most = -Infinity;
    for (let k = 0; k < kilns.length; k++) {
      const kiln = kilns[k], all = total(kiln);
      if (!all) continue;
      for (let c = 0; c < 6; c++) {
        if (!kiln[c] || (c === CLEAR && all !== kiln[CLEAR])) continue;
        const wanted = c === CLEAR ? 0 : Math.max(0, Math.min(kiln[c], side.need[c] - rack[c]));
        let v = (c === CLEAR ? 0 : wanted * t.want + (kiln[c] - wanted) * t.spare) + kiln[CLEAR] * t.clear;
        if (side.gain) {
          const k = Math.max(0, Math.min(5, rack[c] - side.had[c])), z = Math.max(0, Math.min(5, rack[CLEAR] - side.had[CLEAR]));
          v = (c === CLEAR ? 0 : side.gain[c][Math.min(5, k + kiln[c])] - side.gain[c][k]) + side.gain[CLEAR][Math.min(5, z + kiln[CLEAR])] - side.gain[CLEAR][z];
        }
        if (kiln[c] + (c === CLEAR ? 0 : kiln[CLEAR]) === all) {
          let extra = 0;
          for (let x = 0; x < 6; x++) if (bin[x]) extra = Math.max(extra, wants(rack, side, x, t));
          v += extra;
        }
        if (v > most) { most = v; bk = k; bc = c; }
      }
    }
    if (take(kilns[bk], bc, rack)) offcut(bin, rack, side, t);
    shards = kilns.reduce((k, r) => k + total(r), 0);
    if (!shards) last = p;
  }
  let own = 0, threat = 0, weight = 0;
  const worth = (side: Side, width: number) => (left ? worthOf(tb, side, racks[side.id], left, side.id === me ? t.sweeps : 1) : finale(side.w, racks[side.id], bin, side.goals, width).worth + side.banked);
  own = worth(mine, 8) + (left && last === me ? t.lead : 0);
  if (t.rival) for (const side of tb.sides) {
    if (side.id === me) continue;
    const goals = met.some(Boolean) ? side.goals.map((g) => {
      const slot = tb.s.commissions.findIndex((c) => c.id === g.id);
      return met[slot] ? { id: g.id, points: COMMISSIONS[g.id].points[1] } : g;
    }) : side.goals;
    const v = worth(goals === side.goals ? side : { ...side, goals }, 2), k = Math.exp(v / 12);
    threat += v * k; weight += k;
  }
  return own - (weight ? (t.rival * threat) / weight : 0);
}

// ---------------------------------------------------------------- the last firing

interface Node { w: Board; done: number; glass: Rack; bin: Rack; first: { pane: number; colour: number } | null; key: number; v: number; rank: number }
const KEYS = (() => { const g = { rng: 20260 }; return Array.from({ length: N * COLOUR_COUNT }, () => Math.floor(random(g) * 2 ** 45)); })();

/** The best score this rack can still reach, glazing until nothing is left to glaze, and the pane to start with. */
function finale(w: Board, glass: Rack, bin: Rack, goals: readonly Goal[], width: number): { worth: number; first: Node['first'] } {
  const end = (n: Node) => n.v - Math.max(0, total(n.glass) - KEEP);
  const root: Node = { w, done: maskOfBoard(w), glass, bin, first: null, key: 0, v: score(w, goals), rank: 0 };
  let level = [root], best = root, most = end(root);
  while (level.length) {
    const next: Node[] = [], seen = new Set<number>();
    for (const n of level) for (let i = 0; i < N; i++) {
      if (n.done & BIT[i] || (n.done && !NEIGHBOURS[i].some((k) => n.done & BIT[k]))) continue;
      for (let c = 0; c < COLOUR_COUNT; c++) {
        const own = Math.min(n.glass[c], WEIGHT[i]), clear = WEIGHT[i] - own;
        if (!own || clear > n.glass[CLEAR]) continue;
        const key = n.key + KEYS[i * COLOUR_COUNT + c];
        if (seen.has(key)) continue;
        seen.add(key);
        const board = n.w.slice(), g = n.glass.slice(), done = n.done | BIT[i];
        board[i] = c; g[c] -= own; g[CLEAR] -= clear;
        let b = n.bin;
        const v = score(board, goals), k = Math.min(dulls(board, done, i), total(b));
        if (k) {
          b = b.slice();
          // the colour there's most of already is the likeliest to be spent
          for (let x = 0; x < k; x++) {
            let at = -1, top = -1;
            for (let y = 0; y < 6; y++) if (b[y] && (y === CLEAR ? 9 : g[y]) > top) { top = y === CLEAR ? 9 : g[y]; at = y; }
            b[at]--; g[at]++;
          }
        }
        let use = g[CLEAR] * 1.8;
        for (let y = 0; y < COLOUR_COUNT; y++) use += Math.min(4, g[y]) * 1.4;
        next.push({ w: board, done, glass: g, bin: b, first: n.first ?? { pane: i, colour: c }, key, v, rank: v + use });
      }
    }
    next.sort((x, y) => y.rank - x.rank);
    level = next.slice(0, width);
    for (const n of level) { const e = end(n); if (e > most) { most = e; best = n; } }
  }
  return { worth: most, first: best.first };
}
