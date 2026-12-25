import type { CSSProperties } from 'react';
import type { Glass } from '../../engine/types';
import { SHARD_OUTLINE, SHARD_SYMBOL } from './shards';
import { Etching } from './Symbol';
import { art, LIGHT, SHADE } from './palette';

export interface ShardProps {
  glass: Glass;
  /** width: px, or any CSS length; default 36. Drawn for 20-56px, sharp to about 80. */
  size?: number | string;
  /** degrees; a few either way makes a pile look dropped rather than dealt */
  tilt?: number;
  /** grey it out: can't be used now */
  dim?: boolean;
  /** read out by screen readers; leave out where a button's label already says it */
  label?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * A broken piece of glass with its symbol etched on it. Each colour has its own outline: amber a
 * wedge, rose a petal, cobalt a wavy slab, moss a leaf, violet a star, clear a round.
 * Carries `data-glass`, so an animation can find it.
 */
export function Shard({ glass, size = 36, tilt = 0, dim, label, className, style }: ShardProps) {
  const [x, y, s] = SHARD_SYMBOL[glass];
  const big = typeof size === 'number' && size < 30 ? 1.14 : 1; // a small piece needs a bolder mark
  return (
    <svg className={`ll-shard${className ? ` ${className}` : ''}`} data-glass={glass} data-dim={dim || undefined} viewBox="0 0 100 100" 
      style={{ width: size, height: size, rotate: tilt ? `${tilt}deg` : undefined, ...style }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <polygon points={SHARD_OUTLINE[glass]} fill={LIGHT[glass]} stroke={SHADE[glass]} strokeWidth="5" transform="translate(3 3) scale(0.94)" opacity={glass === 'clear' ? 0.5 : 1} />
      <image href={art(`shard-${glass}`)} x="0" y="0" width="100" height="100" />
      <Etching glass={glass} x={x} y={y} size={s * big} />
    </svg>
  );
}
