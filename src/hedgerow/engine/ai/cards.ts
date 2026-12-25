// The birds as the planner reads them: the same data as BIRDS, with words turned into numbers once.
import { BIRDS } from '../birds';
import { FORAGE, HOURS, KINS, layerOf, LAYERS, SPACES, type Bird, type Effect, type EndRule } from '../types';

export interface Card {
  bird: Bird;
  kin: number;
  hour: number;
  food: number;
  /** the kin it likes, or -1 */
  company: number;
  points: number;
  /** points lost if it flies south */
  lost: number;
  /** berry, seed, grub */
  cost: number[];
  any: number;
  price: number;
  /** spaces it can live in */
  spaces: number[];
  wake: Effect | null;
  arrive: Effect | null;
  end: EndRule | null;
}

const known = new Map<string, Card>();

/** Null for a card that can't be seen. */
export function cardOf(id: string): Card | null {
  const bird = BIRDS[id], had = known.get(id);
  if (!bird) return null;
  if (had?.bird === bird) return had;
  const a = bird.ability, cost = FORAGE.map((f) => bird.cost[f] ?? 0), any = bird.cost.any ?? 0;
  const card: Card = {
    bird, kin: KINS.indexOf(bird.kin), hour: HOURS.indexOf(bird.hour), food: FORAGE.indexOf(bird.food), company: bird.company ? KINS.indexOf(bird.company) : -1,
    points: bird.points, lost: bird.points - Math.floor(bird.points / 2), cost, any, price: cost[0] + cost[1] + cost[2] + any,
    spaces: Array.from({ length: SPACES }, (_, i) => i).filter((i) => bird.layers.includes(layerOf(i))),
    wake: a.on === 'wake' ? a.do : null, arrive: a.on === 'arrive' ? a.do : null, end: a.on === 'end' ? a.rule : null,
  };
  known.set(id, card);
  return card;
}

export const KIN = Object.fromEntries(KINS.map((k, i) => [k, i])) as Record<string, number>;
export const HOUR = Object.fromEntries(HOURS.map((h, i) => [h, i])) as Record<string, number>;
export const LAYER = Object.fromEntries(LAYERS.map((l, i) => [l, i])) as Record<string, number>;
export const FOOD = Object.fromEntries(FORAGE.map((f, i) => [f, i])) as Record<string, number>;
