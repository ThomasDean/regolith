// What the global tracks pay, step by step, for the gauges and their guide.
import type { GameState } from '../engine/types';
import { MIN_TEMP } from '../engine/types';
import { maxOxy, maxTemp, MAX_VENUS, params, type TrackBonus } from '../engine/board';
import { fmtTemp } from './format';

export type RewardKind = TrackBonus | 'tr';
export type TrackId = 'temp' | 'oxy' | 'venus';
export interface Reward {
  track: TrackId;
  kind: RewardKind;
  /** the value that pays it, printed the way the track reads: "-24°C", "8%" */
  at: string;
  /** how far along the track it sits, 0 to 1 */
  p: number;
  got: boolean;
  /** steps still to go (0 once reached) */
  steps: number;
}

export const REWARD_TEXT: Record<RewardKind, string> = {
  heatProd: '+1 heat production', plantProd: '+1 plant production', ocean: 'Place an ocean', temp: 'Raise temperature 1 step', card: 'Draw a card', tr: '+1 terraform rating',
};
/** Short enough for a chip on a phone. */
export const REWARD_SHORT: Record<RewardKind, string> = {
  heatProd: '+1 heat prod.', plantProd: '+1 plant prod.', ocean: 'Free ocean', temp: 'Temp +1 step', card: 'Draw a card', tr: '+1 extra TR',
};
export const TRACK_NAME: Record<TrackId, string> = { temp: 'Temperature', oxy: 'Oxygen', venus: 'Venus' };

/** Venus pays the same on every map (see the 'venus' op in engine/game.ts). */
const VENUS_REWARDS: { at: number; kind: RewardKind }[] = [{ at: 8, kind: 'card' }, { at: 16, kind: 'tr' }];

/** Every bonus on every track in this game, in track order. */
export function trackRewards(s: GameState): Reward[] {
  const pr = params(s), mt = maxTemp(s), mo = maxOxy(s), v = s.venus;
  return [
    ...pr.temp.map((b): Reward => ({ track: 'temp', kind: b.bonus, at: fmtTemp(b.at), p: (b.at - MIN_TEMP) / (mt - MIN_TEMP), got: s.temperature >= b.at, steps: Math.max(0, (b.at - s.temperature) / 2) })),
    ...pr.oxy.map((b): Reward => ({ track: 'oxy', kind: b.bonus, at: `${b.at}%`, p: b.at / mo, got: s.oxygen >= b.at, steps: Math.max(0, b.at - s.oxygen) })),
    ...(v === undefined ? [] : VENUS_REWARDS.map((b): Reward => ({ track: 'venus', kind: b.kind, at: `${b.at}%`, p: b.at / MAX_VENUS, got: v >= b.at, steps: Math.max(0, (b.at - v) / 2) }))),
  ];
}

/** The next unclaimed bonus on each track. */
export function nextRewards(s: GameState): Reward[] {
  const all = trackRewards(s);
  return (['temp', 'oxy', 'venus'] as TrackId[]).flatMap((t) => all.find((r) => r.track === t && !r.got) ?? []);
}
