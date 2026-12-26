// An emblem for each season's tally: a stitched field-club badge with its own picture.
import type { ReactNode } from 'react';
import { TALLIES } from '../../engine/tallies';
import { KIN_COLOR } from './icons';

const INK = 'var(--h-ink)', CREAM = '#fff8e8', st = { stroke: INK, strokeWidth: 1.6, strokeLinejoin: 'round', strokeLinecap: 'round' } as const, pen = { ...st, fill: 'none' } as const;
/** A little perched bird, facing right, about 14 wide, feet at (x, y). */
const chick = (x: number, y: number, fill: string, k = 1, flip = false) => <g key={`${x}${y}`} transform={`translate(${x} ${y}) scale(${flip ? -k : k} ${k})`}><path d="M7.6-9.8L5.9-10.8C4.9-12.9 1.6-12.600.6-10.2c-3.200.6-5.4 2.6-6.5 5.7l-3 2.7 3.7-.2C-2.900.2 1 .2 3.3-2c1.7-1.6 2.5-3.8 2.5-6.4z" fill={fill} {...st} strokeWidth={1.4 / k} /><path d="M-1.2-.5V1.6M1.8-1V1.6" {...pen} strokeWidth={1.3 / k} /><circle cx="3.5" cy="-9.6" r="1" fill={INK} /></g>;
const note = (x: number, y: number, k = 1) => <g transform={`translate(${x} ${y}) scale(${k})`}><path d="M2.4 0V-9.5c2.700.4 4 1.8 4.2 4.2" {...pen} strokeWidth={1.7} /><ellipse cx="0" cy=".4" rx="2.9" ry="2.2" transform="rotate(-18)" fill={INK} /></g>;
const HILL = 'M4 44C4 36 12 33.5 24 33.5S44 36 44 44z';

/** id: [field colour, picture], drawn in 48 x 48 */
const EMBLEM: Record<string, [string, ReactNode]> = {
  threads: ['#3f5670', <><path d="M24 5v38M7 14.5l34 19M7 33.5l34-19" {...pen} stroke="#f2e6c4" strokeWidth={1.3} /><path d="M24 12.5l9.5 6v11L24 35.5l-9.5-6v-11zM24 18l5 3.2v5.6L24 30l-5-3.2v-5.6z" {...pen} stroke="#fff3c8" strokeWidth={1.7} /><circle cx="24" cy="12.5" r="2.7" fill="#ffe08a" {...st} /><circle cx="33.5" cy="29.5" r="2.7" fill="#ffe08a" {...st} /><circle cx="14.5" cy="29.5" r="2.7" fill="#ffe08a" {...st} /></>],
  'well-seated': ['#c98a4a', <><path d="M7 32c4 8.5 9.5 11 17 11s13-2.5 17-11c-10 3.5-24 3.5-34 0z" fill="#7a5436" {...st} /><path d="M10.5 34.5l9 5M16 34.5l10 6.5M24 35l9 5M31 34.5l5 2" {...pen} stroke="#d9b07a" strokeWidth={1.3} />{chick(24, 33, '#e9d2a0', 1.45)}<path d="M9.5 11c2.2 2.5 3.3 4.3 3.3 6a3.3 3.3 0 0 1-6.6 0c0-1.7 1.1-3.5 3.3-6z" fill="#ffe08a" {...st} /><circle cx="33" cy="11" r="3" fill="#ffe08a" {...st} /><circle cx="37.4" cy="11" r="3" fill="#ffe08a" {...st} /></>],
  'full-hedge': ['#a9c3b0', <><path d="M4 42V24c0-3 2-5 5-5 1-4 6-6 9-3.5C20.5 11 27 10.5 30 15c4-2 8.500.5 9 4.5 3 0 5 2 5 5V42z" fill="#5d8344" {...st} />{chick(15, 28, '#c8574a', 0.72)}{chick(33, 27, '#e0a838', 0.72, true)}{chick(24, 35, '#8fb0cc', 0.72)}{chick(12.5, 40, '#e9d2a0', 0.72)}{chick(35.5, 40, '#b98ab8', 0.72, true)}</>],
  songsters: [KIN_COLOR.singer, <><path d="M5 44C3 28 10 17 20.5 17c4 0 7 1.5 9 4l10-5.5-7 11.5 8.5 4.5-12.5 1.5c-2 4.5-4 6-3.5 11z" fill="#f1d3a6" {...st} /><circle cx="21" cy="25" r="2" fill={INK} /><path d="M29.5 26.5l4 .5" {...pen} />{note(29.5, 13.5, 0.9)}{note(37.5, 30.5, 0.8)}</>],
  'small-bills': ['#d2ac48', <><path d="M3 41C2 27 7 18 14 18c5 0 7.5 3 8.5 6.5l3 2.5-4 1.5C21 34 19 36 19 41z" fill="#c8574a" {...st} /><path d="M20.5 20.5L27.5 27l-6 2z" fill="#f0e0b8" {...st} /><circle cx="15" cy="24.5" r="1.7" fill={INK} /><path d="M45 41c1-12-3-20-9-20-4 0-6 2.5-7 5.5-1 7 2 9 1 14.5z" fill="#7fa0c4" {...st} /><path d="M29.3 26l-3.5 2.4 3.7 1z" fill={INK} {...st} strokeWidth={1} /><path d="M29.5 31.5c4 1.5 9 .5 13-3" {...pen} stroke={CREAM} strokeWidth={2.6} /><circle cx="33.5" cy="26" r="1.5" fill={INK} /><path d="M21 14l3-7 3 7c0 3-6 3-6 0z" fill="#e0a838" {...st} /></>],
  'dawn-chorus': ['#f2b7a0', <><path d="M24 7v5M10 12.5l3.5 4M38 12.5l-3.5 4M4.5 24.5l5 1.5M43.5 24.5l-5 1.5" {...pen} stroke="#b8483c" strokeWidth={2.4} /><path d="M12.5 34a11.5 11.5 0 0 1 23 0z" fill="#f7d05c" {...st} /><path d={HILL} fill="#6a8a4a" {...st} />{chick(23, 34.5, '#8a5a3a', 1.05)}{note(35, 27.5, 0.8)}</>],
  evensong: ['#574670', <><path d="M27 5.5c-8.5 1-14 6.5-14 13.5 0 8 6.5 13 14.5 13 5 0 8.5-2 11-5-10.5 1-17-8-11.5-21.5z" fill="#f3d089" {...st} /><path d="M38 8l1.3 3.2 3.2 1.3-3.2 1.3L38 17l-1.3-3.2-3.2-1.3 3.2-1.3z" fill="#fff4d0" {...st} strokeWidth={1.2} /><path d={HILL} fill="#8a6a4c" {...st} />{chick(20, 35, '#d9705c', 1.05)}{note(33.5, 29, 0.8)}</>],
  'fine-feathers': ['#e6d8b4', <>{([['#3f78b0', -34], ['#c8574a', 34], ['#7fa04c', 0]] as const).map(([c, r]) => <g key={r} transform={`rotate(${r} 24 43)`}><path d="M24 44V14" {...pen} /><path d="M24 4.5c6 5.5 7 15.5 0 26.5-7-11-6-21 0-26.5z" fill={c} {...st} /><path d="M24 11.5c2.8 2.5 3.2 7 0 11.5-3.2-4.5-2.8-9 0-11.5z" fill="#ffe08a" {...st} strokeWidth={1.2} /><circle cx="24" cy="17" r="1.9" fill={INK} /></g>)}<circle cx="24" cy="42.5" r="2.6" fill="#ffe08a" {...st} /></>],
  larder: ['#8a6a4a', <><ellipse cx="24" cy="26" rx="19" ry="17.5" fill="#b8956a" {...st} /><ellipse cx="24" cy="26.5" rx="14.5" ry="13" fill="#33231c" {...st} /><circle cx="15.8" cy="32" r="4.4" fill="#cc392c" {...st} /><path d="M29 36.5c-1.5-4.5 2.5-9.5 8-10 .5 6-3 10.5-8 10zM31.3 34.3l3.7-5" fill="#e0a838" {...st} strokeWidth={1.4} /><path d="M18.3 26c0 7 2.2 11.5 5.7 13 3.5-1.5 5.7-6 5.7-13z" fill="#d9943c" {...st} /><path d="M16.8 26.2c0-4.5 3-7 7.2-7s7.2 2.5 7.2 7z" fill="#8a6a3c" {...st} /><path d="M24 19v-3.5" {...pen} stroke="#e8d0a0" strokeWidth={2} /><path d="M10 7.5C14 4 18 6.5 22 3.5M28 5.5c4-2 8 1 11-1.5" {...pen} stroke="#5a4030" /></>],
  'high-crown': ['#a9cbd8', <><path d="M22 44c1-6 1-11 0-17h4c-1 6-1 11 0 17z" fill="#7a5a40" {...st} /><path d="M7 27c-2-5 2-9 6-8.5C13 13 19 10 24 13c5-3 11 0 11 5.5 4-.5 8 3.5 6 8.5-1.5 4-6 5-9 3.5-3 3-13 3-16 0-3 1.5-7.500.5-9-3.5z" fill="#6f9444" {...st} /><path d="M13.5 25l3-3M23 21l2-2.5M32 26l3-3" {...pen} stroke="#cfe09a" />{chick(24, 13.5, '#c8574a', 0.78)}</>],
};
export const TALLY_ART = Object.keys(EMBLEM);

export interface TallyBadgeProps {
  /** tally id, e.g. 'dawn-chorus' */
  id: string;
  /** pixels or any CSS length. Default 48 */
  size?: number | string;
  /** dimmed and unstitched: already scored */
  spent?: boolean;
  /** Default: the tally's name. Set to '' when the name is written beside it. */
  label?: string;
  className?: string;
}
/** A round stitched badge. An id with no emblem of its own gets a plain feather, so a new tally never shows a hole. */
export function TallyBadge({ id, size = 48, spent = false, label, className }: TallyBadgeProps) {
  const [field, art] = EMBLEM[id] ?? ['#d9cba8', <path d="M12 40C14 24 24 11 39 8c1 15-8 27-22 28zM10 43c6-12 14-21 23-28" fill={CREAM} {...st} />], name = label ?? TALLIES[id]?.name ?? '', clip = `h-tally-${id}`;
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={`h-tally${spent ? ' spent' : ''}${className ? ` ${className}` : ''}`} role={name ? 'img' : undefined} aria-label={name || undefined} aria-hidden={name ? undefined : true}>
      <defs><clipPath id={clip}><circle cx="24" cy="24" r="20.5" /></clipPath></defs>
      <circle cx="24" cy="24" r="23" fill="#6d4a34" stroke={INK} strokeWidth="1.5" />
      <circle cx="24" cy="24" r="20.5" fill={field} />
      <g clipPath={`url(#${clip})`}><g transform="translate(24 24) scale(.86) translate(-24 -24)">{art}</g></g>
      <circle cx="24" cy="24" r="21.6" fill="none" stroke={spent ? 'transparent' : '#f0d9a4'} strokeWidth="1.3" strokeDasharray="2.6 1.9" />
      <circle cx="24" cy="24" r="20.2" fill="none" stroke={INK} strokeWidth="1" opacity=".7" />
    </svg>
  );
}
