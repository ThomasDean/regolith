import type { CSSProperties } from 'react';
import { PLANTS } from '../../engine/birds';
import { picture } from './paths';
import { useTurns } from './turns';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];
/** The season of a round, 1 to 4. */
export const seasonOf = (round: number): Season => SEASONS[Math.min(4, Math.max(1, round)) - 1];

export interface PlantProps {
  /** plant id, e.g. 'dog-rose' */
  id: string;
  /** changing it cross-fades the plant into its next dress */
  season: Season;
  /** Default: the plant's name. Set to '' when the name is written beside it. */
  alt?: string;
  className?: string;
  style?: CSSProperties;
}

/** One plant of the hedge foot, cut out and square, rooted at its bottom edge: stand it on the bank. */
export function Plant({ id, season, alt, className, style }: PlantProps) {
  const turns = useTurns(season), name = alt ?? PLANTS[id]?.name ?? '';
  return (
    <span className={`h-plant${className ? ` ${className}` : ''}`} style={style} role={name ? 'img' : undefined} aria-label={name || undefined}>
      {turns.map((t) => <img key={t.n} className={t.now ? 'h-in' : 'h-out'} src={picture(`plants/${id}-${t.key}`)} width={200} height={200} alt="" decoding="async" draggable={false} />)}
    </span>
  );
}
