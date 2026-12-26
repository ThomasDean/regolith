// Paying for birds. Any two forage stand in for one that's missing.
import { BIRDS } from './birds';
import { aName, costText, nameOf, plainName } from './text';
import { FORAGE, layerOf, SPACES, type Cost, type Forage, type HPlayer, type Purse } from './types';

const amount = (p: Purse, f: Forage) => p[f] ?? 0;

/** Forage a payment is short (above 0) or over (below 0). 0 is exactly right. */
export function shortfall(cost: Cost, pay: Purse): number {
  let missing = cost.any ?? 0, spare = 0;
  for (const f of FORAGE) {
    const d = amount(pay, f) - (cost[f] ?? 0);
    if (d < 0) missing += -2 * d; else spare += d;
  }
  return missing - spare;
}

/** A sensible exact payment, or null if the player can't afford it. Keeps what the rest of the hand needs. */
export function autoPay(p: HPlayer, card: string): Purse | null {
  const cost = BIRDS[card]?.cost;
  if (!cost || shortfall(cost, p.forage) > 0) return null;
  const left = { ...p.forage }, pay: Purse = {};
  const spend = (f: Forage, n: number) => { if (n > 0) { left[f] -= n; pay[f] = amount(pay, f) + n; } };
  let more = cost.any ?? 0;
  for (const f of FORAGE) {
    const need = cost[f] ?? 0, direct = Math.min(need, left[f]);
    spend(f, direct);
    more += 2 * (need - direct);
  }
  const wanted = (f: Forage) => p.hand.reduce((n, id) => n + (id !== card ? BIRDS[id]?.cost[f] ?? 0 : 0), 0);
  const want = Object.fromEntries(FORAGE.map((f) => [f, wanted(f)])) as Record<Forage, number>;
  for (; more > 0; more--) spend(FORAGE.filter((f) => left[f] > 0).reduce((a, b) => (left[b] - want[b] * 0.6 > left[a] - want[a] * 0.6 ? b : a)), 1);
  return pay;
}

/** Empty spaces this bird can live in. */
export const spacesFor = (p: HPlayer, card: string): number[] => {
  const c = BIRDS[card];
  return c ? p.hedge.flatMap((t, i) => (!t && c.layers.includes(layerOf(i)) ? [i] : [])) : [];
};

/** Why this bird can't be lured (to this space, if one is given), or null if it can. */
export function whyNot(p: HPlayer, card: string, space?: number): string | null {
  const c = Object.hasOwn(BIRDS, card) ? BIRDS[card] : undefined;
  if (!c || !p.hand.includes(card)) return 'That bird isn’t in your hand';
  const homes = c.layers.join(' or ');
  if (space !== undefined) {
    if (!Number.isInteger(space) || space < 0 || space >= SPACES) return 'That isn’t a space in your hedge';
    const there = p.hedge[space];
    if (there) return `${nameOf(there.id)} already lives there`;
    if (!c.layers.includes(layerOf(space))) return `${nameOf(card)} lives only in the ${homes}`;
  } else if (!spacesFor(p, card).length) return `No empty space left in the ${homes}`;
  const short = shortfall(c.cost, p.forage);
  return short > 0 ? `${nameOf(card)} costs ${costText(c.cost)}, and you’re ${short} forage short (any 2 stand in for a missing 1)` : null;
}

/** Checks a payment someone sent. Throws in plain words unless it's exactly right and they have it. */
export function checkPay(p: HPlayer, card: string, pay: unknown): Purse {
  if (!pay || typeof pay !== 'object' || Array.isArray(pay)) throw new Error('Choose the forage to pay with');
  const given = pay as Record<string, unknown>, clean: Purse = {};
  if (Object.keys(given).some((k) => !(FORAGE as string[]).includes(k))) throw new Error('Pay with berries, seeds or grubs');
  for (const f of FORAGE) {
    const n = given[f] ?? 0;
    if (!Number.isInteger(n) || (n as number) < 0) throw new Error('Pay in whole forage');
    if ((n as number) > p.forage[f]) throw new Error(`You don’t have that much ${f}`);
    if (n) clean[f] = n as number;
  }
  const cost = BIRDS[card].cost, short = shortfall(cost, clean);
  if (short > 0) throw new Error(`That isn’t enough: ${aName(card)} costs ${costText(cost)}, and any 2 stand in for a missing 1`);
  if (short < 0) throw new Error(`That’s too much: the ${plainName(card)} costs ${costText(cost)}`);
  return clean;
}
