import type { Glass } from '../../engine/types';
import { PAINTED } from './palette';

const rays = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4, at = (r: number, off: number) => `${(12 + r * Math.sin(a + off)).toFixed(2)} ${(12 - r * Math.cos(a + off)).toFixed(2)}`;
  return `M${at(6.5, -0.27)}L${at(11.4, 0)}L${at(6.5, 0.27)}Z`;
}).join('');
const star = Array.from({ length: 10 }, (_, i) => {
  const a = (i * Math.PI) / 5, r = i % 2 ? 4.9 : 11.2;
  return `${i ? 'L' : 'M'}${(12 + r * Math.sin(a)).toFixed(2)} ${(12.6 - r * Math.cos(a)).toFixed(2)}`;
}).join('') + 'Z';

/** The six marks on a 24 x 24 square: sun, petal, wave, leaf, star, diamond. Bold enough for 10px. */
const MARK: Record<Glass, string> = {
  amber: `M12 7.1a4.9 4.9 0 1 0 0 9.8a4.9 4.9 0 1 0 0-9.8Z${rays}`,
  // one petal folded over another, so it can't be read as a heart
  rose: 'M10.4 23C4.8 18.8 1.5 13.2 2 8.2C2.5 3.5 6.8 0.9 11.2 1.4C14.5 1.8 17 3.7 18 6.3C20.8 6.7 22.4 8.9 22 11.7C21.2 16.7 16.6 21 10.4 23ZM17.9 8.4C18.9 13 16.2 17.6 11.4 20.8C15 16.8 17.2 12.6 17.9 8.4Z',
  cobalt: 'M1.2 10.4C4.2 4.4 8.6 4 12 7.4C15 10.4 18.6 10.2 21.4 5L23 8.6C19.8 14.2 14.6 14.6 11 11.2C8 8.4 5 8.8 2.6 13.4ZM1.2 18.2C4.2 12.2 8.6 11.8 12 15.2C15 18.2 18.6 18 21.4 12.8L23 16.4C19.8 22 14.6 22.4 11 19C8 16.2 5 16.6 2.6 21.2Z',
  moss: 'M1.8 22.4L4.4 18.2C2 9.4 8.6 2.4 21.8 2C22.4 14.6 15.4 21.6 6.4 19.8L3.6 23.6ZM7.4 17.4L18.2 5.6L5.8 15.6Z',
  violet: star,
  clear: 'M12 0.8L20.8 12L12 23.2L3.2 12ZM12 6.4L7.6 12L12 17.6L16.4 12Z',
};

/** The mark etched in glass, as SVG, for use inside another drawing. Centred on x, y. */
export function Etching({ glass, x, y, size, strength = 1 }: { glass: Glass; x: number; y: number; size: number; strength?: number }) {
  const k = size / 24, painted = PAINTED[glass];
  return (
    <g className="ll-etch" transform={`translate(${x - size / 2} ${y - size / 2}) scale(${k})`} opacity={strength} fillRule="evenodd">
      <path d={MARK[glass]} transform="translate(0 0.9)" fill={painted ? '#fff3cf' : '#0a0410'} stroke={painted ? 'none' : '#0a0410'} strokeWidth="1.7" strokeLinejoin="round" opacity={painted ? 0.55 : 0.42} />
      <path d={MARK[glass]} fill={painted ? '#3f1a02' : '#fff'} opacity={painted ? 0.82 : 0.9} />
    </g>
  );
}

export interface SymbolProps {
  /** which glass: sun, petal, wave, leaf, star, or clear's diamond */
  glass: Glass;
  /** px, default 16 */
  size?: number;
  /** read out by screen readers; leave out where words nearby already say it */
  label?: string;
  className?: string;
}

/** One of the six glass symbols, flat, in the text colour. For rules, buttons and log lines. */
export function Symbol({ glass, size = 16, label, className }: SymbolProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" width={size} height={size} fill="currentColor" fillRule="evenodd" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d={MARK[glass]} />
    </svg>
  );
}
