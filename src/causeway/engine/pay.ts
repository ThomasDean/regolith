// Paying for a link: n cards of its suit, crew standing in for any, with at least one of the real suit.
import { LINK, linkName } from './map';
import { SUITS, TERRAINS, TERRAIN_NAMES, type CState, type Link, type LinkId, type Suit, type Terrain, type Work } from './types';

export const suitOf = (card: Work): Suit | null => { const x = card.slice(0, card.lastIndexOf('-')) as Suit; return SUITS.includes(x) ? x : null; };

/** Cards a link takes today: its length, one fewer in fair weather (never below 1), one more in foul. Open country has no weather. */
export function costOf(s: Pick<CState, 'weather'>, link: LinkId): number {
  const l = LINK[link];
  if (!s.weather || l.terrain === 'open') return l.length;
  return Math.max(1, l.length + (l.terrain === s.weather.foul ? 1 : 0) - (l.terrain === s.weather.fair ? 1 : 0));
}

/** Why this seat can't build here whatever it holds, or null if only cards are needed. */
export function blocked(s: CState, pid: number, l: Link): string | null {
  const slots = s.built[l.id];
  if (slots.includes(pid)) return `You have already built ${linkName(l)}`;
  if (!slots.includes(null)) return `${linkName(l)} is already built`;
  if (l.length > s.players[pid].pieces) return `${linkName(l)} needs ${l.length} pieces and you have ${s.players[pid].pieces}`;
  return null;
}

const plural = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
const need = (l: Link, n: number) => (l.terrain === 'open' ? `${plural(n, 'card')} of one suit` : `${n} ${TERRAIN_NAMES[l.terrain]}`);

/** What's wrong with paying `cards` for this link, or null if they're right. Doesn't look at whose cards they are. */
export function payProblem(s: Pick<CState, 'weather'>, l: Link, cards: Work[]): string | null {
  const n = costOf(s, l.id), suits = cards.map(suitOf);
  if (suits.includes(null)) return 'Those aren’t works cards';
  const real = [...new Set(suits.filter((x) => x !== 'crew'))] as Terrain[];
  if (l.terrain !== 'open' && real.some((x) => x !== l.terrain)) return `${linkName(l)} takes ${TERRAIN_NAMES[l.terrain]} cards, or crew`;
  if (real.length > 1) return `${linkName(l)} crosses open country: use any suit, but only one`;
  if (cards.length !== n) return `${linkName(l)} takes ${need(l, n)}; you chose ${cards.length}`;
  if (!real.length) return `Crew can’t build alone: play at least one ${l.terrain === 'open' ? 'other' : TERRAIN_NAMES[l.terrain]} card`;
  return null;
}

export type Pay = { cards: Work[]; why: null } | { cards: null; why: string };

/** The cards of a hand to play for a link: the fewest crew, and for open country the suit that leaves the best hand. */
export function payFrom(s: Pick<CState, 'weather'>, hand: Work[], l: Link): Pay {
  const n = costOf(s, l.id), crew = hand.filter((c) => suitOf(c) === 'crew');
  let best: Work[] | null = null, bestKey = [0, 0], most = 0, mostSuit: Terrain | null = null;
  for (const t of l.terrain === 'open' ? TERRAINS : [l.terrain]) {
    const mine = hand.filter((c) => suitOf(c) === t), wild = Math.max(0, n - mine.length);
    if (mine.length > most) { most = mine.length; mostSuit = t; }
    if (!mine.length || wild > crew.length) continue;
    // fewest crew; then spend from the smallest pile that will do, so long suits stay long
    const key = [wild, mine.length];
    if (!best || key[0] < bestKey[0] || (key[0] === bestKey[0] && key[1] < bestKey[1])) { best = [...mine.slice(0, n), ...crew.slice(0, wild)]; bestKey = key; }
  }
  if (best) return { cards: best, why: null };
  if (!most) return { cards: null, why: l.terrain === 'open' ? 'You have no cards but crew, and crew can’t build alone' : `You have no ${TERRAIN_NAMES[l.terrain]} cards` };
  return { cards: null, why: `${linkName(l)} takes ${need(l, n)}; you have ${most}${l.terrain === 'open' ? ` ${TERRAIN_NAMES[mostSuit!]}` : ''} and ${crew.length} crew` };
}

/** The best cards for this seat to build a link with right now, or why it can't. */
export function bestPay(s: CState, pid: number, link: LinkId): Pay {
  const l = LINK[link], why = blocked(s, pid, l);
  return why ? { cards: null, why } : payFrom(s, s.players[pid].hand, l);
}
