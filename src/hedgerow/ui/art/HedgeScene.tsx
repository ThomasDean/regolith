import type { CSSProperties, ReactNode } from 'react';
import type { Hour } from '../../engine/types';
import { picture } from './paths';
import type { Season } from './Plant';
import { useTurns } from './turns';

export interface HedgeSceneProps {
  /** the light: the last hour called. Null (before the first call) is plain day */
  hour: Hour | null;
  /** the hedge's dress */
  season: Season;
  /** 0 to 1: a soft shade over the hedge's middle, to quieten it further behind cards. Default 0.18 */
  shade?: number;
  className?: string;
  style?: CSSProperties;
  /** laid over the scene */
  children?: ReactNode;
}

/**
 * The landscape behind the table: sky and far fields lit by the hour, and in front of them the hedge in its
 * season, crown at the top, thicket through the middle, bank of earth at the foot. It fills its box (position
 * it, or give it a height). Changing `hour` or `season` cross-fades; only opacity moves.
 *
 * The hedge's crown line is about 15% down, and its bank about 87% down, at any size.
 */
export function HedgeScene({ hour, season, shade = 0.18, className, style, children }: HedgeSceneProps) {
  const light = hour ?? 'day', skies = useTurns(light), hedges = useTurns(season);
  return (
    <div className={`h-scene${className ? ` ${className}` : ''}`} data-hour={light} data-season={season} style={style}>
      <div className="h-scene-art" aria-hidden="true">
        {skies.map((t) => <img key={`s${t.n}`} className={t.now ? 'h-in' : 'h-stay'} src={picture(`sky-${t.key}`)} width={600} height={500} alt="" draggable={false} />)}
        {hedges.map((t) => <img key={`h${t.n}`} className={t.now ? 'h-in' : 'h-out'} src={picture(`hedge-${t.key}`)} width={1000} height={833} alt="" draggable={false} />)}
        <i className="h-light dawn" /><i className="h-light dusk" />
        {shade > 0 && <i className="h-shade" style={{ opacity: shade }} />}
      </div>
      {children}
    </div>
  );
}
