// From the game as one seat sees it to the planner's model of it.
import { DECK, PLANTS } from '../birds';
import { TALLIES } from '../tallies';
import { FORAGE, HOURS, STATIONS, TALLY_POINTS, TURNS, type HState } from '../types';
import { BIRDS } from '../birds';
import { cardOf, FOOD, type Card } from './cards';
import type { Sim, Table, TallyHope } from './plan';
import { cardWorth, HOPES, read } from './worth';

/** Turns of the year left after each season's end. */
export const AFTER = TURNS.map((_, r) => TURNS.slice(r + 1).reduce((a, b) => a + b, 0));

/** How much each tally's count grows in a turn, and how far off a guess is after that many turns. */
export const GROWTH: Record<string, [perTurn: number, spread: number]> = {
  threads: [0.65, 0.8], 'well-seated': [0.2, 0.5], 'full-hedge': [0.53, 0.45], songsters: [0.13, 0.35], 'small-bills': [0.22, 0.4], 'dawn-chorus': [0.18, 0.38],
  evensong: [0.18, 0.38], 'fine-feathers': [1.3, 1.5], larder: [0.6, 1.8], 'high-crown': [0.18, 0.38],
};

const metricOf = (s: HState, id: string, pid: number) => TALLIES[id].metric(s.players[pid]);

/** Points to expect from each count, given where the rivals look like ending. */
function hopeTable(theirs: number[], spread: number, points: number[]): number[] {
  return Array.from({ length: HOPES }, (_, k) => {
    const mine = k / 4;
    if (mine < 0.5) return 0;
    // odds[j]: j rivals end ahead (a tie counts for us)
    let odds = [1];
    for (const v of theirs) {
      const p = 1 / (1 + Math.exp((mine + 0.35 - v) / spread));
      odds = Array.from({ length: odds.length + 1 }, (_, j) => (odds[j] ?? 0) * (1 - p) + (odds[j - 1] ?? 0) * p);
    }
    return odds.reduce((n, o, j) => n + o * (points[j] ?? 0), 0);
  });
}

/** Everything about the table that a plan doesn't change. `s` is what the seat sees. */
export function tableOf(s: HState, pid: number): Table {
  const p = s.players[pid], n = s.players.length;
  const rivals = s.players.filter((x) => x.id !== pid && !x.forfeited);
  // turns left this season: whoever comes after the active player in the order still has this round's turn
  const order = (id: number) => (id - s.first + n) % n;
  const tallies = s.tallies.flatMap((id, r): TallyHope[] => {
    if (r < s.round - 1) return [];
    const later = TURNS.slice(s.round, r + 1).reduce((a, b) => a + b, 0), [growth, wide] = GROWTH[id];
    const theirs = rivals.map((x) => metricOf(s, id, x.id) + growth * (later + s.turnsLeft - (order(x.id) < order(s.active) ? 1 : 0)));
    const spread = 0.25 + 0.55 * wide * Math.sqrt(later + s.turnsLeft - 0.5);
    return [{ id, endsAt: AFTER[r], growth, hope: hopeTable(theirs, spread, TALLY_POINTS[r]) }];
  });
  return {
    grows: p.plants.map((x) => FOOD[PLANTS[x].grows]), rivals: n - 1, gentle: s.options.gentle, tallies,
    answers: HOURS.map((h) => rivals.filter((x) => x.hedge.some((t) => t && BIRDS[t.id].hour === h)).length),
    spite: 1 / (n - 1), won: p.tallyPoints.reduce((a, b) => a + b, 0), meanCard: 3,
  };
}

/** Cards this seat hasn't seen: in the deck or in rivals' hands. */
export function unseenBy(s: HState, pid: number): Card[] {
  const seen = new Set([...s.lane, ...s.discard, ...s.players[pid].hand, ...s.players.flatMap((x) => x.hedge.flatMap((t) => (t ? [t.id] : [])))]);
  return DECK.filter((id) => !seen.has(id)).map((id) => cardOf(id)!);
}

export function simOf(s: HState, pid: number, ahead: number): Sim {
  const p = s.players[pid], hand = p.hand.flatMap((id) => cardOf(id) ?? []);
  return {
    hedge: p.hedge.map((t) => t && cardOf(t.id)), store: p.hedge.map((t) => t?.stored ?? 0), f: [...FORAGE.map((f) => p.forage[f]), 0],
    hand, unseen: p.hand.length - hand.length, ahead, bonus: 0, lane: s.lane.flatMap((id) => cardOf(id) ?? []),
  };
}

/** Sets what a card from the deck is worth to this hedge, on average. */
export function setMeanCard(t: Table, sim: Sim, unseen: Card[]) {
  read(sim, t);
  t.meanCard = unseen.length ? unseen.reduce((n, c) => n + cardWorth(sim, t, c), 0) / unseen.length : 0;
}
export { STATIONS };
