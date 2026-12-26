// A quick model of one player's own game, for planning several turns ahead. It keeps only what a
// plan needs: the hedge, stores, supply and hand. Forage of a kind still to be chosen is held as
// "wild" and spent as whatever is missing; cards not seen yet are counted, not named.
import { NEIGHBOURS } from '../links';
import { SPACES, STATIONS, type Effect } from '../types';
import { FOOD, KIN, type Card } from './cards';
import { cardWorth, read } from './worth';

export const WILD = 3;

export interface Sim {
  hedge: (Card | null)[];
  store: number[];
  /** berry, seed, grub, wild */
  f: number[];
  hand: Card[];
  /** cards from the deck, or from a lane that isn't there yet */
  unseen: number;
  /** own turns left after this one */
  ahead: number;
  /** points for what the hedge doesn't show: tallies won on the way, less what rivals were given */
  bonus: number;
  /** the birds face up, while this turn lasts; null once rivals may have taken them */
  lane: Card[] | null;
}

/** What stays the same all through one decision. */
export interface Table {
  /** what each station's plant grows */
  grows: number[];
  rivals: number;
  gentle: boolean;
  /** rivals who'd answer each hour now */
  answers: number[];
  /** what a point of a rival's is worth to us, given up */
  spite: number;
  tallies: TallyHope[];
  /** points tallies have already brought */
  won: number;
  /** what an unseen card is worth beside the ones in hand */
  meanCard: number;
}

/** A tally still to come. `hope[k]` is the points to expect for a count of k/4 at season's end. */
export interface TallyHope { id: string; endsAt: number; growth: number; hope: number[] }

export const copySim = (s: Sim): Sim => ({ hedge: s.hedge.slice(), store: s.store.slice(), f: s.f.slice(), hand: s.hand.slice(), unseen: s.unseen, ahead: s.ahead, bonus: s.bonus, lane: s.lane });

// ---------------------------------------------------------------- reading a hedge

export const linked = (s: Sim, t: Table, i: number): number => {
  const c = s.hedge[i]!;
  return (t.grows[i % STATIONS] === c.food ? 1 : 0) + (hasKin(s, i, c.company) ? 1 : 0);
};
export function hasKin(s: Sim, i: number, kin: number): boolean {
  if (kin < 0) return false;
  const ns = NEIGHBOURS[i];
  for (let k = 0; k < ns.length; k++) { const x = s.hedge[ns[k]]; if (x !== null && x.kin === kin) return true; }
  return false;
}
export function nearCount(s: Sim, i: number, kin: number): number {
  let n = 0;
  for (const j of NEIGHBOURS[i]) if (s.hedge[j]?.kin === kin) n++;
  return n;
}

// ---------------------------------------------------------------- moves

export function canPay(s: Sim, c: Card): boolean {
  const f = s.f;
  let need = c.any, have = f[WILD];
  for (let k = 0; k < 3; k++) { const d = f[k] - c.cost[k]; if (d < 0) { need -= 2 * d; } else have += d; }
  // wild forage stands in for a missing kind one for one
  const short = (need - c.any) / 2, eased = Math.min(short, f[WILD]);
  return have >= need - eased - 1e-9;
}

function pay(s: Sim, c: Card) {
  const f = s.f;
  let more = c.any, short = 0;
  for (let k = 0; k < 3; k++) { const d = Math.min(f[k], c.cost[k]); f[k] -= d; short += c.cost[k] - d; }
  const eased = Math.min(short, f[WILD]);
  f[WILD] -= eased;
  more += 2 * (short - eased);
  while (more > 1e-9) {
    let k = 0;
    for (let j = 1; j < 3; j++) if (f[j] > f[k]) k = j;
    if (f[k] <= 1e-9) k = WILD;
    const d = Math.min(more, f[k] > 1 ? 1 : f[k]);
    if (d <= 1e-9) break;
    f[k] -= d;
    more -= d;
  }
}

export function gainOf(s: Sim, of: readonly string[], n: number) {
  if (n <= 0) return;
  if (of.length === 1) { s.f[FOOD[of[0]]] += n; return; }
  if (of.length === 3) { s.f[WILD] += n; return; }
  // one of two kinds: the one the hand is shorter of
  const a = FOOD[of[0]], b = FOOD[of[1]];
  let want = s.f[b] - s.f[a];
  for (const c of s.hand) want += 0.6 * (c.cost[a] - c.cost[b]);
  s.f[want >= 0 ? a : b] += n;
}

/** A song's rough value, to choose whom to copy. */
function songSize(s: Sim, t: Table, e: Effect, i: number): number {
  switch (e.k) {
    case 'gain': return e.n;
    case 'draw': return 1.1 * e.n;
    case 'store': return 1.2 * e.n;
    case 'near': return nearCount(s, i, KIN[e.kin]);
    case 'perLink': return linked(s, t, i);
    case 'swap': return 0.9;
    case 'all': return 1.5;
    case 'copy': return 0;
  }
}
/** The best song beside space i, for a bird that copies; null if there's none. */
export function songBeside(s: Sim, t: Table, i: number): Effect | null {
  let best: Effect | null = null, most = 0;
  for (const j of NEIGHBOURS[i]) {
    const e = s.hedge[j]?.wake;
    if (!e || e.k === 'copy') continue;
    const v = songSize(s, t, e, i);
    if (v > most) { most = v; best = e; }
  }
  return best;
}

/** From this turn's lane if a bird there beats an unknown one; later on, the pick of a lane nobody has seen. */
export function draw(s: Sim, t: Table, n: number) {
  if (!s.lane) { s.unseen += n * 1.25; return; }
  read(s, t);
  for (; n > 0; n--) {
    let best = -1, most = t.meanCard;
    for (let i = 0; i < s.lane.length; i++) { const v = cardWorth(s, t, s.lane[i]); if (v > most) { most = v; best = i; } }
    if (best < 0) { s.unseen++; continue; }
    s.hand.push(s.lane[best]);
    s.lane = s.lane.filter((_, i) => i !== best);
  }
}

export function doEffect(s: Sim, t: Table, e: Effect, i: number) {
  switch (e.k) {
    case 'gain': return gainOf(s, e.of, e.n);
    case 'draw': draw(s, t, e.n); return;
    case 'store': s.store[i] += e.n; return;
    case 'near': return gainOf(s, e.of, nearCount(s, i, KIN[e.kin]));
    case 'perLink': return gainOf(s, e.of, linked(s, t, i));
    case 'swap': {
      const to = FOOD[e.to];
      let k = -1;
      for (let j = 0; j < 4; j++) if (j !== to && s.f[j] >= 1 && (k < 0 || s.f[j] > s.f[k])) k = j;
      if (k >= 0 && s.f[k] >= s.f[to] - 1) { s.f[k]--; s.f[to] += 2; }
      return;
    }
    case 'copy': { const x = songBeside(s, t, i); if (x) doEffect(s, t, x, i); return; }
    case 'all':
      if (e.what === 'card') draw(s, t, 2); else s.f[FOOD[e.what]] += 2;
      s.bonus -= t.spite * t.rivals * 0.6;
  }
}

/** Puts a bird in its space, paid for, and does its arrival. `paid` when the forage has already gone. */
export function lure(s: Sim, t: Table, h: number, space: number, paid = false) {
  const c = s.hand[h];
  if (!paid) pay(s, c);
  s.hand.splice(h, 1);
  s.hedge[space] = c;
  s.store[space] = 0;
  if (c.arrive) doEffect(s, t, c.arrive, space);
}

/** Dusk: one on each of n birds that aren't done yet, the hungriest first. */
export function storeOn(s: Sim, t: Table, n: number, done: number[]) {
  for (; n > 0; n--) {
    let a = -1, va = -1;
    for (let i = 0; i < SPACES; i++) {
      const c = s.hedge[i];
      if (!c || done.includes(i)) continue;
      const need = 2 - linked(s, t, i) - s.store[i], v = need > 0 ? c.lost / need + 0.1 : 0;
      if (v > va) { va = v; a = i; }
    }
    if (a < 0) return;
    s.store[a]++;
    done = [...done, a];
  }
}

/** Calls an hour: its gift, then its songs. */
export function call(s: Sim, t: Table, hour: number) {
  if (hour === 0) draw(s, t, 2); else if (hour === 1) s.f[WILD] += 3; else { s.f[WILD]++; storeOn(s, t, 2, []); }
  sing(s, t, hour);
  s.bonus -= t.spite * t.answers[hour] * 0.6;
}
export function sing(s: Sim, t: Table, hour: number) {
  for (let i = 0; i < SPACES; i++) {
    const c = s.hedge[i];
    if (c === null || c.wake === null || c.hour !== hour) continue;
    doEffect(s, t, c.wake, i);
    if (linked(s, t, i) === 2) doEffect(s, t, c.wake, i);
  }
}
