// Everything that isn't the map or a works card: wagons, mailbags, charters, company badges,
// weather marks, and the little engine and ferry that run a delivery.
import { memo, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Kind, Point, Suit } from '../../engine/types';
import { reducedMotion } from '../../../kit/ui/motion';
import { WorksCard } from './Cards';
import { companyOf, type Company } from './companies';

const INK = '#2b2620', PAPER = '#fdf3dc';
/** The largest letters, up to `max`, that let `text` fit `room` units in the narrow face. */
const fit = (text: string, room: number, max: number) => Math.min(max, +(room / (text.length * 0.43)).toFixed(2));

// ---------------------------------------------------------------- wagons

export interface WagonProps {
  /** the load, 0 to 4 cards, first at the left */
  cards: Suit[];
  /** which wagon it is: chalked on its side as 1, 2 or 3 */
  number: number;
  /** width in px; the height is 0.9 times it. Good from 84px. */
  width?: number;
  selected?: boolean;
  dim?: boolean;
}
/** An open wagon with its load standing in it. Each card carries `data-place` so it can be found and flown to a hand. */
export const Wagon = memo(function Wagon({ cards, number, width = 108, selected, dim }: WagonProps) {
  const n = cards.length, card = width * 0.44, room = width * 0.9 - card, step = n > 1 ? Math.min(card * 0.62, room / (n - 1)) : 0, left = (width - card - step * (n - 1)) / 2;
  return (
    <div className="cw-wagon" data-on={selected || undefined} data-dim={dim || undefined} style={{ width, height: width * 0.9 }}>
      {cards.map((c, i) => <div key={i} data-place={i} className="cw-load" style={{ left: left + step * i, top: width * (0.03 + 0.018 * Math.abs(i - (n - 1) / 2)), rotate: `${(i - (n - 1) / 2) * 3}deg` }}><WorksCard suit={c} width={card} /></div>)}
      <svg viewBox="0 0 120 52" width={width} height={width * (52 / 120)} aria-hidden="true">
        <path d="M0 47.5H120" stroke="#8d6238" strokeWidth="4" strokeDasharray="5 5" /><path d="M0 44.5H120" stroke="#cfd6d4" strokeWidth="1.8" />
        <path d="M0 30h6M114 30h6" stroke={INK} strokeWidth="4" />
        {[24, 96].map((x) => <g key={x} transform={`translate(${x} 36)`}><circle r="8" fill="#3b4147" stroke={INK} strokeWidth="1.6" /><circle r="5.3" fill="#8b959a" /><path d="M0-5.3V5.3M-5.3 0H5.3" stroke={INK} strokeWidth="1.3" /><circle r="1.7" fill={INK} /></g>)}
        <path d="M5 26H115V33H5Z" fill="#3b4147" stroke={INK} strokeWidth="1.5" />
        <path d="M7 2H113L116 27H4Z" fill="#a5472f" stroke={INK} strokeWidth="1.6" /><path d="M6.2 10H113.8M5.3 18.5H114.7" stroke="#7c2f1e" strokeWidth="1.3" /><path d="M7 3.5H113" stroke="#d98260" strokeWidth="1.6" />
        <path d="M20 2V27M44 2V27M76 2V27M100 2V27" stroke="#59231a" strokeWidth="3" />
        <text className="cw-chalk" x="60" y="21" textAnchor="middle">{number}</text>
      </svg>
    </div>
  );
});

// ---------------------------------------------------------------- post

export interface MailbagProps {
  from: string; to: string; points: number;
  /** width in px, 0.6 times as high; even the longest names stay near 12px from 100px up */
  width?: number;
  /** being looked at: gold edge */
  selected?: boolean;
  /** seat colour of whoever delivered it: stamped across */
  delivered?: string;
}
/** A mailbag's canvas tag: where from, where to, and its points in wax. */
export const Mailbag = memo(function Mailbag({ from, to, points, width = 104, selected, delivered }: MailbagProps) {
  return (
    <svg className="cw-bag" width={width} height={width * 0.6} viewBox="0 0 104 62.4" aria-hidden="true">
      <path d="M12 3H96Q101 3 101 8V52Q101 57 96 57H12L3 47V13Z" fill="#000" opacity="0.3" transform="translate(0 3)" />
      <path d="M12 3H96Q101 3 101 8V52Q101 57 96 57H12L3 47V13Z" fill="#f3e3bd" stroke={selected ? '#ffd766' : INK} strokeWidth={selected ? 3.6 : 1.4} strokeLinejoin="round" />
      <path d="M19 3.7V56.3H12.3L3.7 46.7V13.3L12.3 3.7Z" fill="#d9bf85" /><circle cx="11.5" cy="30" r="3.4" fill="#14282b" stroke="#8d6a2c" strokeWidth="1.8" />
      <text className="cw-narrow" x="22.5" y="17" fontSize={fit(from, 75, 14)}>{from}</text>
      <text className="cw-narrow" x="22.5" y="52" fontSize={fit(to, 75, 14)}>{to}</text>
      {delivered
        ? <g transform="translate(48 30.6)"><rect x="-26" y="-7" width="52" height="14" rx="3" fill={companyOf(delivered).line} stroke={INK} strokeWidth="1" /><text className="cw-stamp" y="3.6" textAnchor="middle" fontSize="9.5" fill={companyOf(delivered).mark}>CARRIED</text></g>
        : <><path d="M23 30H64" stroke="#8a6c3a" strokeWidth="1.5" strokeDasharray="3 2.2" /><path d="m63 26.6 6 3.4-6 3.4Z" fill="#8a6c3a" /></>}
      <Seal x={87} y={29.6} r={10.4} points={points} />
    </svg>
  );
});
/** Points pressed in wax. */
function Seal({ x, y, r, points, color = '#b5342a' }: { x: number; y: number; r: number; points: number; color?: string }) {
  const edge = Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12, q = r * (1 + 0.055 * Math.sin(i * 2.6) + (i % 2 ? 0.05 : -0.03)); return `${(Math.cos(a) * q).toFixed(1)} ${(Math.sin(a) * q).toFixed(1)}`; });
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M${edge.join('L')}Z`} fill={color} stroke="#5d1510" strokeWidth="1.2" strokeLinejoin="round" /><circle r={r * 0.74} fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" />
      <text className="cw-points" y={r * 0.4} fontSize={r * 1.16} textAnchor="middle">{points}</text>
    </g>
  );
}

export interface CharterCardProps {
  from: string; to: string; points: number;
  /** `open`, `done` (joined by your own links) or `missed` at the end */
  state?: 'open' | 'done' | 'missed';
  /** e.g. "2 links to go"; shown under the names */
  note?: string;
  /** width in px, 0.62 times as high; good from 140px */
  width?: number;
  /** chosen to keep */
  selected?: boolean;
}
const GUILLOCHE = Array.from({ length: 34 }, (_, i) => `M${4 + i * 4.5} 5q2.25 5.6 4.5 0M${4 + i * 4.5} 94q2.25-5.6 4.5 0`).join('') + Array.from({ length: 19 }, (_, i) => `M5 ${7 + i * 4.5}q5.6 2.25 0 4.5M155 ${7 + i * 4.5}q-5.6 2.25 0 4.5`).join('');
/** A private charter: an engraved certificate for a line between two towns. */
export const CharterCard = memo(function CharterCard({ from, to, points, state = 'open', note, width = 170, selected }: CharterCardProps) {
  const green = '#2c6e49', tone = state === 'done' ? green : state === 'missed' ? '#8a3b2c' : '#3d5a5c';
  return (
    <svg className="cw-charter" data-state={state} width={width} height={width * 0.62} viewBox="0 0 160 99" aria-hidden="true">
      <rect x="1.5" y="1.5" width="157" height="96" rx="6" fill={PAPER} stroke={selected ? '#ffd766' : INK} strokeWidth={selected ? 3.4 : 1.5} />
      <path d={GUILLOCHE} fill="none" stroke={tone} strokeWidth="1.2" /><path d="M11 11H149V88H11Z" fill="none" stroke={tone} strokeWidth="0.9" />
      <text className="cw-fine" x="80" y="21.5" textAnchor="middle" fill={tone}>Charter</text>
      <path d="M22 18h34M104 18h34" stroke={tone} strokeWidth="1" />
      <text className="cw-narrow" x="18" y="43" fontSize={fit(from, 84, 19)}>{from}</text>
      <g fill="none"><path d="M20 53H96" stroke={tone} strokeWidth="5.6" strokeDasharray="1.6 3" /><path d="M20 53H96" stroke={INK} strokeWidth="1.5" /></g><circle cx="20" cy="53" r="3" fill={PAPER} stroke={INK} strokeWidth="1.6" /><circle cx="97" cy="53" r="3" fill={PAPER} stroke={INK} strokeWidth="1.6" />
      <text className="cw-narrow" x="18" y="72" fontSize={fit(to, 84, 19)}>{to}</text>
      {note && state === 'open' && <text className="cw-fine" x="18" y="83.5" fill={tone}>{note}</text>}
      <path d="M121 62 115 86l9-5 5 6 1-22ZM135 62l6 24-9-5-5 6-1-22Z" fill={tone} />
      <Seal x={128} y={51} r={18} points={points} color={state === 'done' ? green : state === 'missed' ? '#77706a' : '#b5342a'} />
      {state !== 'open' && <g transform="translate(42 83) rotate(-4)"><rect x="-25" y="-7.6" width="50" height="14" rx="3" fill={PAPER} stroke={tone} strokeWidth="1.8" /><text className="cw-stamp" y="3.4" textAnchor="middle" fill={tone} fontSize="10">{state === 'done' ? 'JOINED' : 'MISSED'}</text></g>}
    </svg>
  );
});

// ---------------------------------------------------------------- companies

const FRAME: Record<Company['id'], string> = {
  mockingbird: 'M0-22A22 22 0 1 1 0 22 22 22 0 0 1 0-22Z',
  windmill: 'M-19-20H19Q21-20 21-18V4Q21 16 0 23-21 16-21 4V-18Q-21-20-19-20Z',
  pecan: 'M-12-21H12L22-9V9L12 21H-12L-22 9V-9Z',
  lonelamp: 'M0-24 24 0 0 24-24 0Z',
  thistle: 'M-18-21H18Q21-21 21-18V18Q21 21 18 21H-18Q-21 21-21 18V-18Q-21-21-18-21Z',
};
const EMBLEM: Record<Company['id'], ReactNode> = {
  mockingbird: <path d="M-15 1C-9 1-6-2-4-6-3-11 1-13.5 5-12.5 7.5-12 9-10.3 9.3-8.3L14.5-7.2 9.2-5C9.5 2 5.5 7.5-1 8.5L-3 14h-2.6L-4 8.5C-8 8-11.5 5.5-15 1ZM-14 .5-19 7-8.5 6Z" fill="currentColor" />,
  windmill: <><path d="M0 1-5.5 15H5.5Z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d="M-1-3-3.8-13.5H2.8L1-3Z" fill="currentColor" transform={`translate(0 -2) rotate(${a})`} />)}<circle cy="-2" r="2.6" fill="currentColor" /></>,
  pecan: <><path d="M-4-4C2-11 9-9 10-3 11 5 4 13-4 13-9 13-11 9-10.5 5-10 1-7-1-4-4Z" fill="currentColor" /><path d="M-6 9C0 7 5 2 6.5-3M-2 10.5C3 8 7 4 8.3 0" stroke="var(--co)" strokeWidth="1.5" fill="none" /><path d="M2-7C0-13-6-15-12-13-11-8-6-4 2-7Z" fill="currentColor" /></>,
  lonelamp: <><path d="M-1.4 17V-1H1.4V17ZM-5 17H5V14.4H-5ZM-5 6.6H5" fill="currentColor" stroke="currentColor" strokeWidth="1.2" /><path d="M-4.6-1-6.6-10.5H6.6L4.6-1ZM-7.4-11.6 0-16.4 7.4-11.6Z" fill="currentColor" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /><path d="M-3-3-4-9H4L3-3Z" fill="var(--co)" /><path d="M-11-6h-4.4M11-6h4.4M-9.5.5l-3 2.4M9.5.5l3 2.4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></>,
  thistle: <><path d="M0-3-11-12-7.6-12.6-9-17-4.4-14 0-19 4.4-14 9-17 7.6-12.6 11-12Z" fill="currentColor" stroke="currentColor" strokeLinejoin="round" /><circle cy="0.5" r="6.8" fill="currentColor" /><path d="M-5-3.5 4 5M-6.5 1 0 7M5-3.5-4 5M6.5 1 0 7" stroke="var(--co)" strokeWidth="1.3" /><path d="M0 7V18M0 17C-3 11-8 13-13 9-13 15-6 19 0 17ZM0 17C3 11 8 13 13 9 13 15 6 19 0 17Z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" /></>,
};
/** A company's badge: its own shape, colour and emblem. `color` is the seat colour. */
export const Badge = memo(function Badge({ color, size = 30, title }: { color: string; size?: number; title?: string }) {
  const co = companyOf(color), dark = co.mark !== PAPER;
  return (
    <svg className="cw-badge" width={size} height={size} viewBox="-26 -26 52 52" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ '--co': co.line, color: dark ? co.mark : PAPER } as CSSProperties}>
      <path d={FRAME[co.id]} fill={co.line} stroke={INK} strokeWidth="5" strokeLinejoin="round" /><path d={FRAME[co.id]} fill={co.line} stroke={PAPER} strokeWidth="2" strokeLinejoin="round" />
      {EMBLEM[co.id]}
    </svg>
  );
});

// ---------------------------------------------------------------- weather

/** Fair weather (a card less) is a round sun; foul (a card more) is a cloud with rain and lightning. */
export function WeatherMark({ kind, size = 24, title }: { kind: 'fair' | 'foul'; size?: number; title?: string }) {
  return (
    <svg className="cw-weather" width={size} height={size} viewBox="-12 -12 24 24" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {kind === 'fair'
        ? <><path d={Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4, p = (r: number, d: number) => `${(Math.cos(a + d) * r).toFixed(1)} ${(Math.sin(a + d) * r).toFixed(1)}`; return `M${p(6.6, -0.26)}L${p(11.4, 0)}L${p(6.6, 0.26)}Z`; }).join('')} fill="#ffd766" stroke="#6b4a06" strokeWidth="0.9" strokeLinejoin="round" /><circle r="5.6" fill="#ffd766" stroke="#6b4a06" strokeWidth="1.3" /></>
        : <><path d="M-6 3A4.6 4.6 0 0 1-6.6-6 6 6 0 0 1 4.6-7.4 5.2 5.2 0 0 1 5.6 3Z" fill="#c5d0d8" stroke="#24313a" strokeWidth="1.5" strokeLinejoin="round" /><path d="M-6.5 5.5-8 9.5M7.3 5.5 5.8 9.5M-2.5 5.5-3.3 8" stroke="#7fc4e8" strokeWidth="1.9" strokeLinecap="round" /><path d="M2.6.5-1.5 6H1.2L-.5 11.5 5 4.8H2.2Z" fill="#ffd766" stroke="#24313a" strokeWidth="1" strokeLinejoin="round" /></>}
    </svg>
  );
}

// ---------------------------------------------------------------- the delivery

/** A little tank engine in side view, nose to the right, wheels on y = 0; about 5 units long at scale 1. SVG, map units. */
export function Engine({ color }: { color: string }) {
  const co = companyOf(color);
  return (
    <g strokeLinejoin="round">
      <g className="cw-steam" fill="#fffdf4"><circle cx="1.3" cy="-4.4" r="0.55" /><circle cx="0.9" cy="-5.3" r="0.75" /><circle cx="0.1" cy="-6.3" r="0.95" /></g>
      <path d="M-2.7-.5H2.9V-1.2H2.5V-2.6H1.7V-3.7H.9V-2.6H-.5V-4H-2.9V-3.5H-2.7Z" fill={co.line} stroke={INK} strokeWidth="0.34" />
      <path d="M-2.2-3.3H-1V-2.4H-2.2Z" fill="#fff2b8" /><path d="M-.4-1.7H2.4" stroke={co.mark} strokeWidth="0.3" /><path d="M2.4-.8 3.3-.1H2.2Z" fill={INK} />
      <g fill={PAPER} stroke={INK} strokeWidth="0.32"><circle cx="-1.7" cy="-.62" r="0.6" /><circle cx="0" cy="-.62" r="0.6" /><circle cx="1.7" cy="-.62" r="0.6" /></g><path d="M-1.7-.62H1.7" stroke={INK} strokeWidth="0.2" />
    </g>
  );
}
/** A small steam ferry in side view, bow to the right, waterline at y = 0. */
export function Ferry({ color }: { color: string }) {
  const co = companyOf(color);
  return (
    <g strokeLinejoin="round">
      <g className="cw-steam" fill="#fffdf4"><circle cx="-.4" cy="-4.9" r="0.5" /><circle cx="-.8" cy="-5.7" r="0.7" /><circle cx="-1.6" cy="-6.6" r="0.9" /></g>
      <path d="M-.9-2.3V-4.2H.1V-2.3Z" fill={co.line} stroke={INK} strokeWidth="0.3" /><path d="M-.9-3.5H.1" stroke={co.mark} strokeWidth="0.36" />
      <path d="M-2.3-2.4H1.7V-1.2H-2.3Z" fill={PAPER} stroke={INK} strokeWidth="0.3" /><path d="M-1.7-1.8H1.3" stroke={INK} strokeWidth="0.42" strokeDasharray="0.45 0.38" />
      <path d="M-3.1-1.3H3.5L2.5.3H-2.5Z" fill={co.line} stroke={INK} strokeWidth="0.34" /><path d="M-2.8-.8H3" stroke={co.mark} strokeWidth="0.28" />
      <path d="M-3.7.5q.8-.7 1.6 0t1.6 0 1.6 0 1.6 0 1.4-.1" fill="none" stroke="#fffdf4" strokeWidth="0.42" strokeLinecap="round" />
    </g>
  );
}

const Sack = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}><path d="M-1 0Q-1.7-1.6-.5-2.2L-.7-2.8H.7L.5-2.2Q1.7-1.6 1 0Z" fill="#f3e3bd" stroke={INK} strokeWidth="0.26" strokeLinejoin="round" /><circle cy="-.9" r="0.42" fill="#b5342a" /></g>
);

/** One stretch of a journey, in travelling order: its curve as points, and what it runs on. */
export interface Leg { kind: Kind; points: Point[] }
export interface RunProps {
  legs: Leg[];
  /** the sender's seat colour */
  color: string;
  /** the whole trip, in ms (default 1400) */
  ms?: number;
  /** size, as `k` for `TownMark` (default 1) */
  k?: number;
  /** called when it arrives; at once under reduced motion */
  onDone?: () => void;
}
/** Runs an engine along `legs`, changing to a ferry over the water, with the mailbag riding on top. Put it last in the map's SVG.
 * Keep `legs` the same array between renders (useMemo), and give each delivery its own `key`: a new array starts the trip again. */
export function Run({ legs, color, ms = 1400, k = 1, onDone }: RunProps) {
  const at = useRef<SVGGElement>(null), engine = useRef<SVGGElement>(null), boat = useRef<SVGGElement>(null), done = useRef(onDone);
  useLayoutEffect(() => { done.current = onDone; });
  useLayoutEffect(() => {
    const stops = legs.flatMap((l) => l.points.map((p) => ({ p, sea: l.kind === 'ferry' })));
    if (reducedMotion() || stops.length < 2 || !at.current?.animate) { done.current?.(); return; }
    const far = [0]; for (let i = 1; i < stops.length; i++) far.push(far[i - 1] + Math.hypot(stops[i].p[0] - stops[i - 1].p[0], stops[i].p[1] - stops[i - 1].p[1]));
    const total = far[far.length - 1] || 1, when = far.map((d) => d / total);
    let face = 1;
    const move = stops.map(({ p }, i) => { const dx = (stops[i + 1] ?? stops[i]).p[0] - (stops[i + 1] ? p : stops[i - 1].p)[0]; if (Math.abs(dx) > 0.05) face = dx < 0 ? -1 : 1; return { transform: `translate(${p[0]}px, ${p[1]}px) scale(${face * k}, ${k})`, offset: when[i] }; });
    const opts = { duration: ms, easing: 'cubic-bezier(.4,0,.4,1)', fill: 'both' } as const;
    const show = (sea: boolean) => stops.map((s, i) => ({ opacity: s.sea === sea ? 1 : 0, offset: when[i], easing: 'steps(1, end)' }));
    const all = [at.current.animate(move, opts), engine.current!.animate(show(false), opts), boat.current!.animate(show(true), opts)];
    let live = true;
    all[0].finished.then(() => { if (live) done.current?.(); }, () => {});
    return () => { live = false; all.forEach((a) => a.cancel()); };
  }, [legs, ms, k]);
  return (
    <g ref={at} className="cw-run" style={{ opacity: legs.length ? 1 : 0 }}>
      <g ref={engine}><Engine color={color} /><Sack x={-1.9} y={-4.1} /></g>
      <g ref={boat}><Ferry color={color} /><Sack x={-1.75} y={-2.5} /></g>
    </g>
  );
}

// ---------------------------------------------------------------- the menu

/** The wide picture for the top of the menu and the lobby: a train over a tidal causeway at dusk. */
export function MenuArt() {
  return <img className="cw-menu-art" src={`${import.meta.env.BASE_URL}art/causeway/hero.webp`} width={1600} height={900} alt="" draggable={false} decoding="async" />;
}
