// A bird's painted picture. The painting comes from public/art/hedgerow/birds; behind it, always, is a
// plain wash of its hour with its kin's mark, so a card is never blank while a picture loads or fails.
import { useState, type CSSProperties } from 'react';
import { BIRDS } from '../../engine/birds';
import { FOCUS } from './focus';
import { KinIcon } from './icons';
import { picture } from './paths';

export interface BirdProps {
  /** bird id, e.g. 'long-tailed-tit' */
  id: string;
  /**
   * `small` closes in on the bird so that it fills the frame: for the hedge, the lane and rivals' boards.
   * `full` (default) shows the whole painting: for hand cards and the large card.
   */
  size?: 'small' | 'full';
  /** flown south: the bird leaves and its frosty perch is left with one feather and a pencil ghost of who it was */
  away?: boolean;
  /** load at once rather than when scrolled near; use it for the card being read */
  eager?: boolean;
  /** Set to '' when the name is written beside it. Default: the bird's name. */
  alt?: string;
  className?: string;
  style?: CSSProperties;
}

/** Where the bird is in its picture; art.css turns this into a close-up for a frame of any shape, bill always in view. */
function whereabouts(id: string): CSSProperties {
  const [x, y, w, h, bx, by] = FOCUS[id] ?? [0.5, 0.52, 0.8, 0.7, 0.5, 0.4];
  return { '--x': x, '--y': y, '--w': w, '--h': h, '--b': bx, '--c': by } as CSSProperties;
}

/** Fills the width it's given at 5:6; set a height (or aspect-ratio) on it to crop differently. */
export function Bird({ id, size = 'full', away = false, eager, alt, className, style }: BirdProps) {
  const [failed, setFailed] = useState(false), b = BIRDS[id];
  if (!b) return null;
  const name = alt ?? (away ? `${b.name}, flown south` : b.name);
  return (
    <span className={`h-bird${className ? ` ${className}` : ''}`} data-size={size} data-hour={b.hour} data-away={away || undefined} style={{ ...whereabouts(id), ...style }} role={name ? 'img' : undefined} aria-label={name || undefined}>
      <KinIcon kin={b.kin} size="38%" className="h-bird-mark" />
      {away && <img className="h-perch" src={picture(`away-${b.kin}`)} width={400} height={480} alt="" decoding="async" draggable={false} />}
      {!failed && <img className="h-paint" src={picture(`birds/${id}`)} width={500} height={600} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} onError={() => setFailed(true)} />}
    </span>
  );
}
