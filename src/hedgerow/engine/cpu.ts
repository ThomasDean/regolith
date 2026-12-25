// The CPU players, each working from its own seat's view. Easy and Normal try every legal move one
// step ahead (answering any choices the same way) and keep the one that leaves their hedge looking
// best, Easy with a loose eye. Hard follows its best lines for several turns (see ai/think.ts).
import { random, type Level } from '../../kit/engine';
import { plan, type Depth } from './ai/think';
import { BIRDS } from './birds';
import { applyMut, legal, mustDiscard, turnsAhead, view } from './game';
import { linksAt, NEIGHBOURS } from './links';
import { forageTotal, hungerAt, partsOf, storedTotal, winterPlan } from './score';
import { tallyRows } from './tallies';
import { FORAGE, HOURS, type Cost, type Effect, type HAction, type HPlayer, type Hour, type HState } from './types';

/** A copy to try moves on: far quicker than structuredClone. Tasks and choices are never changed in place. */
const fork = (s: HState): HState => ({
  ...s, log: [], events: [], deck: [...s.deck], discard: [...s.discard], lane: [...s.lane], queue: [...s.queue], haul: { ...s.haul, forage: { ...s.haul.forage } },
  players: s.players.map((p) => ({ ...p, hand: [...p.hand], forage: { ...p.forage }, hedge: p.hedge.map((t) => t && { ...t }), tallyPoints: [...p.tallyPoints] })),
});

/** What matters how much. Found by playing versions of itself against each other. */
export const W = {
  /** a forage in hand while there's time to spend it: the first few, then the next few (any more count as leftovers) */
  first: 1.2, firstN: 5, next: 0.45, nextN: 3,
  /** a card drawn; the best card in hand, and how fast the others count for less */
  card: 1.8, hand: 0.85, handStep: 0.08,
  /** songs: share of turns spent calling, and how evenly the hours get called */
  songs: 0.45, even: 2,
  hunger: 0.35, tally: 0.9, later: 0.45,
};

/** What one forage is worth with this many turns to go: a third of a point at the end, more before. */
const forageWorth = (ahead: number) => 0.33 + (W.first - 0.33) * Math.min(1, ahead / 4);
const cardWorth = (ahead: number) => W.card * Math.min(1, ahead / 5);

function effectWorth(p: HPlayer, e: Effect, space: number, ahead: number): number {
  const f = forageWorth(ahead), c = cardWorth(ahead);
  switch (e.k) {
    case 'gain': return e.n * f;
    case 'draw': return e.n * c;
    case 'store': return e.n;
    case 'near': return f * NEIGHBOURS[space].filter((n) => { const t = p.hedge[n]; return t && BIRDS[t.id].kin === e.kin; }).length;
    case 'perLink': return f * linksAt(p, space).length;
    case 'swap': return f * 0.9;
    case 'copy': return Math.max(0, ...NEIGHBOURS[space].map((n) => { const a = p.hedge[n] && BIRDS[p.hedge[n].id].ability; return a && a.on === 'wake' && a.do.k !== 'copy' ? effectWorth(p, a.do, space, ahead) : 0; }));
    case 'all': return (e.what === 'card' ? c : f) * 1.5;
  }
}

const costSize = (c: Cost) => Object.values(c).reduce((a, b) => a + b, 0);

/** A rough worth for a card still in hand. */
function handWorth(p: HPlayer, id: string, ahead: number): number {
  const c = BIRDS[id];
  if (!c) return 2.4; // one we can't see
  const a = c.ability;
  const does = a.on === 'end' ? 2.5 : a.on === 'arrive' ? effectWorth(p, a.do, 0, ahead) : Math.min(3.5, ahead * 0.22);
  return c.points + 1.3 + (c.company ? 1.3 : 0) + does - costSize(c.cost) * forageWorth(ahead) * 0.9;
}

function worth(s: HState, pid: number, ahead: number): number {
  const p = s.players[pid], parts = partsOf(p);
  let v = parts.birds + parts.links + parts.tallies + parts.endings + storedTotal(p);
  // supplies: worth most while there's time to spend them
  const have = forageTotal(p), soon = Math.min(1, ahead / 4), third = 1 / 3;
  const early = Math.min(have, W.firstN), mid = Math.min(have - early, W.nextN);
  v += have * third + soon * (early * (W.first - third) + mid * (W.next - third));
  if (ahead) for (const f of FORAGE) v += 0.15 * Math.min(p.forage[f], 3, p.hand.reduce((n, id) => n + (BIRDS[id]?.cost[f] ?? 0), 0));
  // cards: only the best few will ever be played
  const room = Math.min(p.hedge.filter((t) => !t).length, Math.ceil(ahead * 0.65));
  p.hand.map((id) => Math.max(0, handWorth(p, id, ahead))).sort((a, b) => b - a).slice(0, room).forEach((x, i) => { v += x * Math.max(0.1, W.hand - W.handStep * i); });
  // what songs will bring over the rest of the year
  const at = Object.fromEntries(HOURS.map((h) => [h, 0])) as Record<Hour, number>;
  p.hedge.forEach((t, i) => {
    const c = t && BIRDS[t.id];
    if (c && c.ability.on === 'wake') at[c.hour] += effectWorth(p, c.ability.do, i, ahead * 0.6) * (linksAt(p, i).length === 2 ? 2 : 1);
  });
  const pull = HOURS.reduce((n, h) => n + W.even + at[h], 0);
  v += ahead * W.songs * HOURS.reduce((n, h) => n + at[h] * (W.even + at[h]) / pull, 0);
  // winter: exact near the end, a rough guess before (each missing link may yet be made)
  if (!s.options.gentle && s.phase === 'play') v -= ahead <= 3 ? winterPlan(p).cost : W.hunger * 0.5 * p.hedge.reduce((n, _, i) => n + hungerAt(p, i), 0);
  // tallies still to come
  for (let r = s.round; r <= s.tallies.length; r++) {
    const rows = tallyRows(s, s.tallies[r - 1], r), mine = rows.find((x) => x.pid === pid)!;
    const best = Math.max(...rows.filter((x) => x.pid !== pid).map((x) => x.value));
    const sure = r === s.round ? W.tally - 0.08 * s.turnsLeft : W.later / (r - s.round);
    v += sure * (mine.points + 0.4 * Math.max(-3, Math.min(2, mine.value - best)));
  }
  return v;
}

/** How far Hard looks: turns ahead, lines followed, and when to plan to the end of the year. */
export const HARD: Depth = { turns: 4, width: 10, endgame: 6 };

export function cpuAction(real: HState, level: Level): HAction {
  const pid = real.active, s = view(real, pid), ahead = turnsAhead(s) - 1;
  if (level === 'hard') return plan(s, HARD);
  const dice = { rng: s.turn * 7919 + pid };
  const best = (at: HState, wobble: number): HAction => {
    if (mustDiscard(at)) {
      const p = at.players[pid];
      return { t: 'discard', card: p.hand.reduce((a, b) => (handWorth(p, b, ahead) < handWorth(p, a, ahead) ? b : a)) };
    }
    const moves = legal(at);
    if (moves.length === 1) return moves[0];
    let top = moves[0], most = -Infinity;
    for (const m of moves) {
      const t = fork(at);
      applyMut(t, m);
      // answer whatever this move asks, one choice at a time
      if (!at.choice) while (t.active === pid && (t.choice || mustDiscard(t))) applyMut(t, best(t, 0));
      const v = worth(t, pid, ahead) + (wobble ? wobble * random(dice) : 0);
      if (v > most) { most = v; top = m; }
    }
    return top;
  };
  return best(s, level === 'easy' ? 8 : 0);
}
