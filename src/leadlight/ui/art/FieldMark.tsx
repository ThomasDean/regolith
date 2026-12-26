import type { Colour } from '../../engine/types';
import { corner } from './hex';
import { LIGHT } from './palette';

export interface FieldMarkProps {
  /** fill it with one colour's light; leave out for the text colour */
  colour?: Colour;
  /** px, default 20 */
  size?: number;
  /** read out by screen readers */
  label?: string;
  className?: string;
}

const TRIO = [[-6, -3.6], [-6, 3.8], [0.4, 0.1]].map(([x, y]) => [x + 1.8, y] as const);
const hex = (x: number, y: number, r: number) => `M${Array.from({ length: 6 }, (_, a) => { const [i, j] = corner(a, r); return `${(x + i).toFixed(2)} ${(y + j).toFixed(2)}`; }).join('L')}Z`;

/** The mark for a field, a joined-up group of one colour: three panes grown together inside one outline. */
export function FieldMark({ colour, size = 20, label, className }: FieldMarkProps) {
  const c = colour ? LIGHT[colour] : 'currentColor';
  return (
    <svg className={`ll-mark${className ? ` ${className}` : ''}`} viewBox="-12 -12 24 24" width={size} height={size} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <g transform="translate(1.9 0)">
        <path d={TRIO.map(([x, y]) => hex(x, y, 5.1)).join('')} fill="none" stroke={c} strokeWidth="3.6" strokeLinejoin="round" />
        <path d={TRIO.map(([x, y]) => hex(x, y, 5.1)).join('')} fill="var(--k-panel, #162226)" stroke="var(--k-panel, #162226)" strokeWidth="0.9" />
        <path d={TRIO.map(([x, y]) => hex(x, y, 3.2)).join('')} fill={c} stroke={c} strokeWidth="0.8" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
