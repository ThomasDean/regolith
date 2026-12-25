// The CPU players. Easy and Normal look one move ahead and take the move worth most to them, with
// Easy judging loosely and seeing less of what a pane sets up; Hard plans a whole window (see
// ai/hard.ts). All use only what's on the table, and never change the state they're given.
import { random, type Level } from '../../kit/engine';
import { hardAction } from './ai/hard';
import { COMMISSIONS } from './commissions';
import { countGlass, decider, kilnsEmpty, lastFiring, legal, splitKiln, tally } from './game';
import { JOINTS, JOINTS_OF, PANES, jointKind, largestGroup, openPanes, preview, type Window } from './window';
import { COLOURS, GLASS, KEEP, type Colour, type Counts, type Glass, type LAction, type LPlayer, type LState } from './types';

/** how far a level's judgement of a move can be off, in points */
const NOISE: Record<Level, number> = { easy: 2.1, normal: 1.2, hard: 0 };
/** how much of what a pane sets up for later a level sees */
const FORESIGHT: Record<Level, number> = { easy: 0.7, normal: 1, hard: 1 };

/** What an unfinished joint is likely to bring, by how many of its panes are glazed. */
function hope(w: Window, joint: number): number {
  const set = JOINTS[joint].map((i) => w[i]).filter(Boolean);
  if (set.length === 2) return set[0] === set[1] ? 1.8 : 1.3;
  return set.length ? 0.9 : 0.7;
}

/** The change in the window's prospects from glazing a pane: joints made or spoiled, a field on the way, and commissions brought closer. */
function outlook(s: LState, p: LPlayer, pane: number, colour: Colour): number {
  const next = p.window.slice();
  next[pane] = colour;
  let n = 0;
  for (const j of JOINTS_OF[pane]) n += (jointKind(next, j) ? 0 : hope(next, j)) - hope(p.window, j);
  if (largestGroup(p.window, colour).length < 2 && largestGroup(next, colour).length === 2) n += 1.2;
  for (const c of s.commissions) {
    if (c.doneBy.includes(p.id)) continue;
    const def = COMMISSIONS[c.id], a = def.progress(p.window), b = def.progress(next);
    if (b < def.need) n += ((b - a) / def.need) * def.points[c.doneBy.length ? 1 : 0] * (b / def.need) * 1.2;
  }
  return n;
}

/** What one more shard of each kind is worth: a base, more for colours that fit the open panes. */
function shardValues(s: LState, p: LPlayer): Counts {
  const v = { amber: 1.6, rose: 1.6, cobalt: 1.6, moss: 1.6, violet: 1.6, clear: 2.8 };
  const open = openPanes(p.window);
  for (const c of COLOURS) {
    const fits = open.map((pane) => (preview(s, p.id, pane, c).points.total + outlook(s, p, pane, c)) / PANES[pane].weight).sort((a, b) => b - a);
    v[c] = 0.8 + 0.4 * Math.max(0, fits[0] ?? 0) + (p.glass[c] ? 0.3 : 0);
  }
  return v;
}

const worth = (xs: readonly Glass[], v: Counts) => xs.reduce((n, g) => n + v[g], 0);

function judge(s: LState, p: LPlayer, a: LAction, v: Counts, level: Level): number {
  const held = countGlass(p.glass);
  switch (a.t) {
    case 'draw': {
      const { take, leave } = splitKiln(s, a.kiln, a.colour);
      const extra = leave.length ? 0 : Math.max(0, ...s.bin.map((g) => v[g]));
      // late in the last firing, glass that can't be used is only a burden
      const glut = lastFiring(s) ? Math.max(0, held + take.length - 9) * 1.5 : Math.max(0, held + take.length - 12);
      return worth(take, v) + extra - glut;
    }
    case 'glaze': {
      const pre = preview(s, p.id, a.pane, a.colour);
      const paid = pre.cost.colour * v[a.colour] + pre.cost.clear * v.clear;
      const gain = pre.points.total + pre.offcuts * 1.5 + (lastFiring(s) ? 0 : outlook(s, p, a.pane, a.colour) * FORESIGHT[level]);
      if (!kilnsEmpty(s)) return gain - paid;
      // glass that would crack is free to spend; in the last firing all of it is
      const spare = lastFiring(s) ? held : Math.max(0, held - KEEP);
      return gain - paid * Math.max(0, 1 - spare / PANES[a.pane].weight);
    }
    case 'pass': return 0;
    case 'offcut': return v[a.glass] + (p.glass[a.glass] ? 0.5 : 0);
    case 'keep': {
      const g = tally(a.glass);
      return worth(a.glass, v) + GLASS.reduce((n, k) => n + (g[k] > 1 ? 0.4 * (g[k] - 1) : 0), 0);
    }
  }
}

export function cpuAction(s: LState, level: Level): LAction {
  if (level === 'hard') return hardAction(s);
  const p = s.players[decider(s)], v = shardValues(s, p);
  // its own small source of chance, so the same position always gets the same answer
  const luck = { rng: (s.turn + 1) * 7919 + p.id * 104729 + s.round };
  let best: LAction | null = null, most = -Infinity;
  for (const a of legal(s)) {
    const n = judge(s, p, a, v, level) + (random(luck) - 0.5) * 2 * NOISE[level];
    if (n > most) { most = n; best = a; }
  }
  return best!;
}
