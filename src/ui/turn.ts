// What a player can do on their turn, shared by the desktop table and the phone table: which
// moves are open, how they are paid for, moves queued while waiting, and the status line.
import type { Action, GameState, Payment, Premove, StdProject } from '../engine/types';
import { maxTemp } from '../engine/board';
import { heatAvailable } from '../engine/game';
import { CARDS } from '../engine/cards';
import {
  autoPay, availableSpaces, canPlayCard, cardCost, greeneryCost, opsFeasible, redsTax,
  requirementsMet, spCost,
} from '../engine/queries';
import { cardRows } from './cardFx';

export const deciderOf = (s: GameState) => (s.prompt ? s.prompt.pid : s.active);

/** Why a card in hand can't be played now, or null if it can. */
export function whyNot(s: GameState, pid: number, id: string): string | null {
  if (canPlayCard(s, pid, id)) return null;
  if (!requirementsMet(s, pid, id)) return 'Requirement not met';
  const c = CARDS[id];
  if (c.canPlay && !c.canPlay(s, pid)) return 'Its effect can’t resolve right now';
  if (c.play && !opsFeasible(s, pid, c.play(s, pid, id))) return 'Missing production or space for its effect';
  return `Costs ${cardCost(s, pid, id)} M€, more than you can pay`;
}

export const SP_EFFECT: Record<StdProject, string> = {
  sell: 'Discard cards for 1 M€ each', power: '+1 energy production', asteroid: 'Raise temperature', aquifer: 'Place an ocean', greenery: 'Place a greenery', city: 'Place a city, +1 M€ production',
  venus: 'Raise Venus 1 step', colony: 'Place a colony',
};

/** A picture for each standard project. */
export const SP_ART: Record<StdProject, string> = {
  sell: 'cards/market-manipulation', power: 'cards/power-plant', asteroid: 'cards/asteroid', aquifer: 'cards/artificial-lake', greenery: 'cards/trees', city: 'cards/cupola-city',
  venus: 'cards/dirigibles', colony: 'cards/ganymede-colony',
};

/** A card's action as a symbol line, if it has one. */
export const actionLine = (id: string) => cardRows(id).find((r) => r.kind === 'action');

export const canConvertPlants = (s: GameState, pid: number) =>
  s.players[pid].res.plants >= greeneryCost(s, pid) && availableSpaces(s, pid, 'greenery', 'greenery').length > 0;
export const canConvertHeat = (s: GameState, pid: number) =>
  heatAvailable(s, pid) >= 8 && s.temperature < maxTemp(s) && s.players[pid].res.mc >= redsTax(s, 1);

/** Helion pays with heat too; everyone else pays M€ (undefined). */
export const heatPay = (s: GameState, pid: number, cost: number): Payment | undefined =>
  (s.players[pid].corp === 'helion' ? autoPay(s, pid, cost, { steel: false, titanium: false, heat: true }) ?? undefined : undefined);
export const projectMove = (s: GameState, pid: number, id: StdProject): Action => ({ t: 'sp', id, pay: heatPay(s, pid, spCost(s, pid, id)) });
export function cardActionMove(s: GameState, pid: number, card: string): Action {
  const a = CARDS[card].action!;
  return { t: 'cardAction', card, pay: a.mc ? autoPay(s, pid, a.mc, { steel: !!a.steel, titanium: !!a.titanium, heat: false }) ?? undefined : undefined };
}

// ---------- moves queued while you wait ----------
export interface Queue { list: Premove[]; set: (l: Premove[]) => void }
export const cardQueued = (q: Queue | undefined, id: string) => !!q?.list.some((m) => m.t === 'cardAction' && m.card === id);
export const passQueued = (q: Queue | undefined) => !!q?.list.some((m) => m.t === 'pass');
/** Where a card's action sits in the queue, from 1. */
export const queuePlace = (q: Queue, id: string) => q.list.findIndex((m) => m.t === 'cardAction' && m.card === id) + 1;
/** Adds or removes a card action; a queued pass always stays last. */
export function toggleCardQueued(q: Queue, id: string) {
  q.set(cardQueued(q, id)
    ? q.list.filter((m) => !(m.t === 'cardAction' && m.card === id))
    : [...q.list.filter((m) => m.t !== 'pass'), { t: 'cardAction', card: id }, ...(passQueued(q) ? [{ t: 'pass' } as Premove] : [])]);
}
export const togglePassQueued = (q: Queue) => q.set(passQueued(q) ? q.list.filter((m) => m.t !== 'pass') : [...q.list, { t: 'pass' }]);

// ---------- whose turn ----------
/**
 * Whether the turn has just come to this player: it is theirs now, and it wasn't a moment ago.
 * `a` is the table as last shown. Nothing to announce when their own move leads back to them, or
 * when someone else only answered a question during their turn.
 */
export function turnJustCame(a: GameState, s: GameState, viewer: number | null): boolean {
  if (viewer === null || s.phase !== 'action' || s.prompt || s.active !== viewer || s.players[viewer].cpu) return false;
  return deciderOf(a) !== viewer && !(a.phase === 'action' && a.active === viewer);
}

// ---------- status line ----------
/** What the game is waiting for, in a few words (fewer still in `short`), and whose colour it wears. */
export function statusOf(s: GameState, viewer: number | null, online?: { waiting: number[] }, awaiting?: boolean, shared = false): { text: string; short?: string; color: string } {
  if (awaiting && viewer !== null) return { text: shared ? `${s.players[viewer].name}: confirm your turn` : 'Confirm your turn', short: 'Confirm your turn', color: s.players[viewer].color };
  const d = s.players[deciderOf(s)];
  if (online && (s.phase === 'setup' || s.phase === 'research') && !s.prompt && online.waiting.length) {
    const ids = online.waiting, setup = s.phase === 'setup';
    // these picks are made at the same time: if yours is still open, that's what matters
    if (viewer !== null && ids.includes(viewer)) return { text: setup ? 'Choose your corporation' : 'Buy your research cards', color: s.players[viewer].color };
    const names = ids.map((i) => s.players[i].name).join(', ');
    return { text: `Waiting on ${names}: ${setup ? 'founding corporations' : 'buying research'}`, short: `Waiting on ${names}`, color: s.players[ids[0]].color };
  }
  const isYou = d.id === viewer && !d.cpu && !shared;
  let text: string;
  if (s.phase === 'over') text = 'Game over';
  else if (s.phase === 'setup') text = isYou ? 'Choose your corporation' : `${d.name} is choosing a corporation`;
  else if (s.phase === 'research') text = isYou ? 'Buy your research cards' : `${d.name} is buying research cards`;
  else if (s.phase === 'prelude') text = isYou ? 'Play your preludes' : `${d.name} is playing preludes`;
  else if (s.phase === 'finalGreenery') text = isYou ? 'Place your last greeneries' : `${d.name} is placing final greeneries`;
  else text = `${d.name}'s turn`;
  if (d.cpu && s.phase !== 'over') text += '…';
  else if (isYou && s.phase === 'action') text = 'Your turn';
  else if (online && s.phase !== 'over' && !d.cpu) text = `Waiting on ${d.name}`;
  return { text, color: d.color };
}
