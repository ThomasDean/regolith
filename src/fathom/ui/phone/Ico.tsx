// Small symbols for the phone table. Drawn for Fathom: dark outlines keep them clear on light and
// dark water alike, down to 14 pixels.
import type { Gain } from './story';

const OUT = { stroke: '#0e2f3c', strokeWidth: 1.7, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const LINE = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const Fish = ({ t }: { t: string }) => <g transform={t}><path d="M-9 0Q-3-7 4-1L9-5V5L4 1Q-3 7-9 0Z" fill="#c9f1ff" {...OUT} /><circle cx="-4.4" cy="-0.8" r="1.5" fill="#0e2f3c" /></g>;
const Card = <><rect x="5" y="2.5" width="14" height="19" rx="3" fill="#fff" {...OUT} /><path d="M8 13q2-2.6 4 0t4 0M8 17q2-2.6 4 0t4 0" fill="none" stroke="#2a8aa0" strokeWidth="1.7" strokeLinecap="round" /></>;

const SHAPES = {
  card: Card,
  egg: <><circle cx="12" cy="12" r="8.8" fill="#ffa63d" {...OUT} /><circle cx="14" cy="10.4" r="2.6" fill="#3a1408" /><path d="M6.8 12.6q.9 5 6 4.6" fill="none" stroke="#a8480e" strokeWidth="2.2" strokeLinecap="round" /></>,
  fry: <Fish t="translate(12 12) scale(1.15)" />,
  hatch: <><path d="M3.5 13.5l3.4-2.6 3 2.4 3-2.4 3 2.4 4.6-2.4Q20.5 21.5 12 21.5T3.5 13.5Z" fill="#ffa63d" {...OUT} /><Fish t="translate(13 6.6) scale(.95)" /></>,
  move: <><Fish t="translate(12 8) scale(.95)" /><path d="M3 18.5H21M6 15.5 3 18.5 6 21.5M18 15.5 21 18.5 18 21.5" {...LINE} /></>,
  cycle: <><rect x="2.5" y="3" width="10.5" height="14.5" rx="2.5" fill="#fff" {...OUT} /><rect x="11" y="7" width="10.5" height="14.5" rx="2.5" fill="#bfe6ee" {...OUT} /></>,
  school: <><Fish t="translate(9 6) scale(.78)" /><Fish t="translate(16 12) scale(.78)" /><Fish t="translate(8 18) scale(.78)" /></>,
  eat: <path d="M21 5.5Q8 1 3 12Q8 23 21 18.5L18 15.4 15 17 12.4 14 9.4 15 8.6 12 9.4 9 12.4 10 15 7 18 8.6Z" fill="#ff8a72" {...OUT} />,
  star: <path d="M12 2.4 14.8 8.9 21.8 9.5 16.5 14.1 18.1 21 12 17.3 5.9 21 7.5 14.1 2.2 9.5 9.2 8.9Z" fill="#ffd45e" {...OUT} />,
  flag: <><path d="M6 22V3" {...LINE} /><path d="M6 3.5 20 8 6 13Z" fill="#ff7d5c" {...OUT} /></>,
  diver: <><path d="M12 21.5Q8.4 17.5 9.4 12L8 4.5 5.5 1.8M12 21.5Q15.6 17.5 14.6 12L16 4.5 18.5 1.8" {...LINE} /><circle cx="12" cy="18" r="4.2" fill="currentColor" /><path d="M9.6 11.5H14.4" {...LINE} /></>,
  check: <path d="M4.5 12.5 10 18 19.5 6.5" {...LINE} strokeWidth="3.2" />,
  x: <path d="M5.5 5.5 18.5 18.5M18.5 5.5 5.5 18.5" {...LINE} strokeWidth="2.8" />,
  up: <path d="M5 15.5 12 8.5 19 15.5" {...LINE} strokeWidth="3" />,
  next: <path d="M8.5 5 15.5 12 8.5 19" {...LINE} strokeWidth="3" />,
  menu: <path d="M4 6H20M4 12H20M4 18H20" {...LINE} strokeWidth="2.6" />,
  undo: <path d="M8.5 4.5 4 9 8.5 13.5M4.5 9H14a5.5 5.5 0 0 1 0 11H9" {...LINE} strokeWidth="2.6" />,
  sun: <><circle cx="12" cy="12" r="5" fill="#ffd45e" {...OUT} /><path d="M12 1.8v2.6M12 19.6v2.6M1.8 12h2.6M19.6 12h2.6M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M4.8 19.2l1.8-1.8M17.4 6.6l1.8-1.8" stroke="#ffd45e" strokeWidth="2.2" strokeLinecap="round" /></>,
  twi: <><path d="M3.5 14a8.5 8.5 0 0 1 17 0Z" fill="#ffb27a" {...OUT} /><path d="M2 18.5H22" stroke="#8fc0ee" strokeWidth="2.4" strokeLinecap="round" /></>,
  mid: <path d="M19.5 14.6A8.5 8.5 0 1 1 10 3.6a7 7 0 0 0 9.5 11Z" fill="#a9b4ff" {...OUT} />,
} as const;
export type IcoName = keyof typeof SHAPES;

export const Ico = ({ n, size, className = '' }: { n: IcoName; size?: number; className?: string }) => (
  <svg viewBox="0 0 24 24" className={`fp-ico ${className}`} aria-hidden="true" style={size ? { width: size, height: size } : undefined}>{SHAPES[n]}</svg>
);

/** "draw 2, lay 1": what each kind of gain is called. */
export const gainWords = (k: Gain, n: number): string => ({
  card: `Draw ${n}`, egg: `Lay ${n} egg${n === 1 ? '' : 's'}`, hatch: `Hatch ${n}`, fry: `Add ${n} fry`, move: `Move ${n}`, cycle: `Swap ${n} card${n === 1 ? '' : 's'}`,
})[k];
