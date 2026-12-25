// Hard's planning: every legal move is played out in the planner's model, the most promising few are
// followed for several of our own turns (what rivals do is only allowed for on average), and the
// move that starts the best line is played. Near the year's end the lines run to the last turn.
import { legal, mustDiscard, turnsAhead } from '../game';
import { FORAGE, HAND_LIMIT, HOURS, SPACES, STATIONS, type ChoiceOption, type HAction, type HState } from '../types';
import { cardOf } from './cards';
import { AFTER, setMeanCard, simOf, tableOf, unseenBy } from './look';
import { call, canPay, copySim, doEffect, draw, gainOf, lure, songBeside, storeOn, type Sim, type Table } from './plan';
import { cardWorth, HOPES, read, tallyCount, worth } from './worth';

export interface Depth {
  /** own turns to look ahead, this one included */
  turns: number;
  /** lines followed from each turn to the next */
  width: number;
  /** from this many turns left, plan to the very end */
  endgame: number;
}
interface Line { sim: Sim; root: number; v: number }

/** What a rival's calls bring in a turn for each hour we have a bird of. */
const ANSWER = 0.157;

function discardWorst(s: Sim, t: Table, keep: number) {
  if (s.hand.length + s.unseen <= keep) return;
  s.unseen = Math.floor(s.unseen);
  read(s, t);
  while (s.hand.length + s.unseen > keep) {
    let k = -1, least = t.meanCard;
    for (let i = 0; i < s.hand.length; i++) { const v = cardWorth(s, t, s.hand[i]); if (v < least || (k < 0 && !s.unseen)) { least = v; k = i; } }
    if (k < 0) s.unseen--; else s.hand.splice(k, 1);
  }
}

/** Between our turns: a season's tally is settled, and rivals' calls are answered. */
function nextTurn(s: Sim, t: Table) {
  if (AFTER.indexOf(s.ahead) >= 0) {
    read(s, t);
    for (const x of t.tallies) if (x.endsAt === s.ahead) s.bonus += x.hope[Math.min(HOPES - 1, Math.round(4 * tallyCount(x.id)))];
    discardWorst(s, t, HAND_LIMIT);
  }
  for (let h = 0; h < 3; h++) for (let i = 0; i < SPACES; i++) if (s.hedge[i]?.hour === h) { s.f[t.grows[i % STATIONS]] += ANSWER * t.rivals; break; }
  s.ahead--;
}

function answer(s: Sim, t: Table, at: HState, o: ChoiceOption | null) {
  const c = at.choice!;
  let done: number[] = [];
  if (o) switch (c.kind) {
    case 'gain': FORAGE.forEach((f, k) => { s.f[k] += o.gain?.[f] ?? 0; }); break;
    case 'draw': {
      const card = typeof o.draw === 'number' && o.card ? cardOf(o.card) : null;
      if (card) { s.hand.push(card); s.lane = s.lane!.filter((x) => x !== card); } else s.unseen++;
      break;
    }
    case 'store': s.store[o.space!]++; done = [o.space!]; break;
    case 'swap': s.f[FORAGE.indexOf(o.give!)]--; FORAGE.forEach((f, k) => { s.f[k] += c.gets?.[f] ?? 0; }); break;
    case 'copy': { const e = s.hedge[o.space!]?.wake; if (e) doEffect(s, t, e, c.space!); }
  }
  for (const q of at.queue) switch (q.k) {
    case 'gain': gainOf(s, q.of, q.n); break;
    case 'draw': draw(s, t, q.n); break;
    case 'store': storeOn(s, t, q.n, [...q.done, ...done]); break;
    case 'sing': { const e = s.hedge[q.space]?.wake; if (e) doEffect(s, t, e, q.space); break; }
    case 'arrive': { const e = s.hedge[q.space]?.arrive; if (e) doEffect(s, t, e, q.space); }
  }
}

/** The whole of this turn after a move, choices still to come answered sensibly. */
function play(at: HState, s: Sim, t: Table, a: HAction) {
  switch (a.t) {
    case 'lure': {
      FORAGE.forEach((f, k) => { s.f[k] -= a.pay[f] ?? 0; });
      lure(s, t, s.hand.findIndex((c) => c.bird.id === a.card), a.space, true);
      break;
    }
    case 'call': call(s, t, HOURS.indexOf(a.hour)); break;
    case 'answer': answer(s, t, at, a.choice === null ? null : at.choice!.options[a.choice]); break;
    case 'discard': s.hand.splice(s.hand.findIndex((c) => c.bird.id === a.card), 1);
  }
  s.lane = null;
}

export function plan(s: HState, d: Depth): HAction {
  const pid = s.active, ahead = turnsAhead(s) - 1, moves = legal(s);
  if (moves.length === 1) return moves[0];
  const t = tableOf(s, pid), now = simOf(s, pid, ahead);
  setMeanCard(t, now, unseenBy(s, pid));
  if (mustDiscard(s)) return discard(s, now, t, moves);
  let lines: Line[] = moves.map((a, root) => {
    const sim = copySim(now);
    play(s, sim, t, a);
    return { sim, root, v: worth(sim, t) };
  });
  const more = ahead <= d.endgame ? ahead : Math.min(ahead, d.turns - 1);
  for (let k = 0; k < more; k++) {
    const from = best(lines, d.width);
    lines = [];
    for (const l of from) grow(l, t, lines);
  }
  return moves[lines.reduce((a, b) => (b.v > a.v ? b : a)).root];
}

/** The best few lines, leaving out ones that come to the same thing by another road. */
function best(lines: Line[], width: number): Line[] {
  lines.sort((a, b) => b.v - a.v);
  const out: Line[] = [];
  for (const l of lines) {
    if (out.length >= width) break;
    const last = out[out.length - 1];
    if (last && Math.abs(last.v - l.v) < 1e-9 && last.root !== l.root) continue;
    out.push(l);
  }
  return out;
}

/** Every move of the next turn from the end of this one. */
function grow(l: Line, t: Table, out: Line[]) {
  const from = l.sim;
  nextTurn(from, t);
  const add = (sim: Sim) => out.push({ sim, root: l.root, v: worth(sim, t) });
  for (let h = 0; h < 3; h++) { const s = copySim(from); call(s, t, h); add(s); }
  for (let h = 0; h < from.hand.length; h++) {
    const c = from.hand[h];
    if (!canPay(from, c)) continue;
    for (const i of c.spaces) if (from.hedge[i] === null) { const s = copySim(from); lure(s, t, h, i); add(s); }
  }
}

function discard(s: HState, now: Sim, t: Table, moves: HAction[]): HAction {
  read(now, t);
  let least = Infinity, out = moves[0];
  for (const a of moves) {
    const c = a.t === 'discard' ? cardOf(a.card) : null, v = c ? cardWorth(now, t, c) + 0.01 * c.points : t.meanCard;
    if (v < least) { least = v; out = a; }
  }
  void s;
  return out;
}
export { songBeside };
