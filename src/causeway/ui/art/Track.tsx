// Links on the map: the empty bed that shows what country a link crosses and how many sections it
// takes, and the finished line in a company's colour and pattern. All SVG, in map units.
import { memo, type CSSProperties } from 'react';
import { along, measure, sections, slotSide, TOWN_R } from '../../engine/map';
import type { Kind, Link } from '../../engine/types';
import { companyOf, type Company } from './companies';
import { SUIT_LOOK, SuitDisc } from './suits';

const INK = '#2b2620', PAPER = '#fdf3dc';
const f = (n: number) => +n.toFixed(2);
type At = { x: number; y: number; angle: number };
const spot = (p: At) => `${f(p.x)} ${f(p.y)}`;

/** The line `side` units off a link's curve, between two distances from town `a`. */
export function linkRun(l: Link, from: number, to: number, side = 0): string {
  const n = Math.max(1, Math.ceil((to - from) / 0.9));
  return Array.from({ length: n + 1 }, (_, i) => (i ? 'L' : 'M') + spot(along(l, from + ((to - from) * i) / n, side))).join('');
}
/** Short strokes across the line: sleepers, trestle bents, slanted marks. */
function ticks(l: Link, from: number, to: number, side: number, gap: number, half: number, lean = 0): string {
  const n = Math.max(1, Math.round((to - from) / gap)), step = (to - from) / n;
  return Array.from({ length: n }, (_, i) => {
    const d = from + (i + 0.5) * step;
    return `M${spot(along(l, d - lean, side - half))}L${spot(along(l, d + lean, side + half))}`;
  }).join('');
}
/** A long lens with pointed ends, like a hull seen from above. */
function hull(l: Link, from: number, to: number, side: number, half: number): string {
  const n = 8, edge = (s: number) => Array.from({ length: n + 1 }, (_, i) => { const t = s > 0 ? i / n : 1 - i / n; return spot(along(l, from + (to - from) * t, side + s * half * Math.sin(Math.PI * t) ** 0.55)); });
  return `M${[...edge(1), ...edge(-1)].join('L')}Z`;
}

/** The empty bed of one slot: a framed box per section in the terrain's colour. `u` thins it when zoomed in. */
function Bed({ link, slot, u }: { link: Link; slot: number; u: number }) {
  const look = SUIT_LOOK[link.terrain], two = link.slots === 2, side = slotSide(link, slot), half = (two ? 0.62 : 0.86) * u, w = (two ? 0.72 : 1.02) * u, rim = 0.26 * u;
  const runs = sections(link, slot).map((s) => [s.from + 0.34, s.to - 0.34] as const);
  const mark = link.terrain === 'prairie' || link.terrain === 'open' ? look.deep : PAPER;
  if (link.kind === 'ferry') {
    return (
      <>
        <path d={runs.map(([a, b]) => hull(link, a, b, side, half + 0.12 * u)).join('')} fill={PAPER} stroke={INK} strokeWidth={0.14 * u} />
        <path d={runs.map(([a, b]) => hull(link, a + 0.5, b - 0.5, side, w / 2 + 0.1 * u)).join('')} fill={look.color} />
        <path d={runs.map(([a, b]) => linkRun(link, a + 1, b - 1, side)).join('')} fill="none" stroke={PAPER} strokeWidth={0.2 * u} strokeDasharray="0.7 0.5" />
      </>
    );
  }
  const line = runs.map(([a, b]) => linkRun(link, a, b, side)).join('');
  return (
    <g fill="none">
      {link.kind === 'trestle' && <path d={runs.map(([a, b]) => ticks(link, a, b, side, 1.0, half + 0.5 * u)).join('')} stroke="#4a2c17" strokeWidth={0.42 * u} />}
      <path d={line} stroke={INK} strokeWidth={half * 2 + 0.24 * u} />
      <path d={line} stroke={PAPER} strokeWidth={half * 2} />
      <path d={runs.map(([a, b]) => linkRun(link, a + rim, b - rim, side)).join('')} stroke={look.color} strokeWidth={w} />
      {link.kind === 'rail' && <path d={runs.map(([a, b]) => ticks(link, a + rim, b - rim, side, 0.92, w / 2)).join('')} stroke={mark} strokeWidth={0.15 * u} opacity="0.7" />}
    </g>
  );
}

/** A finished stretch from `a` to `b`: sleepers, bents or foam by kind, then the company's ribbon. */
function Ribbon({ link, slot, co, a, b, u }: { link: Link; slot: number; co: Company; a: number; b: number; u: number }) {
  const k = (link.slots === 2 ? 0.76 : 1) * u, side = slotSide(link, slot), d = linkRun(link, a, b, side), w = 1.34 * k;
  return (
    <g fill="none" strokeLinejoin="round">
      {link.kind === 'rail' && <path d={ticks(link, a, b, side, 0.78 * u, 1.16 * k)} stroke="#3b2a1d" strokeWidth={0.34 * u} />}
      {link.kind === 'trestle' && <><path d={ticks(link, a, b, side, 1.15 * u, 1.55 * k)} stroke="#3b2413" strokeWidth={0.54 * u} /><path d={ticks(link, a, b, side, 1.15 * u, 1.46 * k)} stroke="#c0915b" strokeWidth={0.24 * u} /></>}
      {link.kind === 'ferry' && <path d={d} stroke="#f6fbf1" strokeWidth={2.4 * k} strokeDasharray={`0 ${1.02 * u}`} strokeLinecap="round" />}
      <path d={d} stroke={INK} strokeWidth={w + 0.46 * u} />
      <path d={d} stroke={co.line} strokeWidth={w} />
      {co.pattern === 'blocks' && <path d={d} stroke={co.mark} strokeWidth={w} strokeDasharray={`${1.05 * u} ${1.65 * u}`} strokeDashoffset={-0.8 * u} />}
      {co.pattern === 'beads' && <path d={d} stroke={co.mark} strokeWidth={0.86 * k} strokeDasharray={`0 ${1.7 * u}`} strokeDashoffset={-0.85 * u} strokeLinecap="round" />}
      {co.pattern === 'spine' && <path d={d} stroke={co.mark} strokeWidth={0.46 * k} />}
      {co.pattern === 'slant' && <path d={ticks(link, a, b, side, 1.45 * u, 0.67 * k, 0.5 * u)} stroke={co.mark} strokeWidth={0.46 * u} />}
      {link.kind !== 'ferry' && <path d={linkRun(link, a, b, side - 0.47 * k) + linkRun(link, a, b, side + 0.47 * k)} stroke={co.dark} strokeWidth={0.1 * u} />}
    </g>
  );
}

export interface LinkTrackProps {
  link: Link;
  /** for each slot, the seat colour of whoever built it, or null while it's open */
  built?: (string | null)[];
  /** `lit`: could be built now. `picked`: chosen on the map. `route`: part of a delivery being shown */
  glow?: 'lit' | 'picked' | 'route';
  /** fade it back while other links matter more */
  dim?: boolean;
  /** the slot just built: it's laid section by section */
  laying?: number;
  /** ms per section while laying (default 130) */
  pace?: number;
  /** show the terrain's symbol at the middle while any slot is open (default true) */
  badge?: boolean;
  /** thickness: 1 when the whole map fits; try 0.75 at 3x zoom so more of the country shows */
  k?: number;
}

/** One link of the map, as an SVG group in map units. Draw all links before any `TownMark`. */
export const LinkTrack = memo(function LinkTrack({ link, built = [], glow, dim, laying, pace = 130, badge = true, k = 1 }: LinkTrackProps) {
  const { total } = measure(link), slots = Array.from({ length: link.slots }, (_, i) => i), open = slots.some((s) => !built[s]);
  // the badge sits over the gap nearest the middle, so every section can be counted
  const runs = sections(link), mid = link.length > 1 ? along(link, runs[Math.ceil(link.length / 2) - 1].to) : along(link, total / 2);
  return (
    <g className={`cw-link${dim ? ' dim' : ''}`} data-glow={glow}>
      {glow && [0.7, 0].map((rim) => <path key={rim} className={rim ? 'cw-glow-rim' : 'cw-glow'} d={linkRun(link, TOWN_R, total - TOWN_R)} fill="none" strokeLinecap="round" strokeWidth={(link.slots === 2 ? 4.5 : 3.3) * (0.4 + 0.6 * k) + rim * k} />)}
      {slots.map((s) => (built[s] ? null : <Bed key={s} link={link} slot={s} u={k} />))}
      {slots.map((s) => {
        const color = built[s];
        if (!color) return null;
        const co = companyOf(color), from = TOWN_R * 0.55, to = total - from;
        if (laying !== s) return <Ribbon key={s} link={link} slot={s} co={co} a={from} b={to} u={k} />;
        const size = (to - from) / link.length;
        return (
          <g key={s}>
            <g className="cw-bed-out"><Bed link={link} slot={s} u={k} /></g>
            {Array.from({ length: link.length }, (_, i) => (
              <g key={i} className="cw-lay" style={{ '--i': i, '--pace': `${pace}ms` } as CSSProperties}><Ribbon link={link} slot={s} co={co} a={from + i * size} b={from + (i + 1) * size + (i < link.length - 1 ? 0.05 : 0)} u={k} /></g>
            ))}
          </g>
        );
      })}
      {open && badge && <g transform={`translate(${spot(mid)}) scale(${k})`}><circle r="1.6" fill={INK} opacity="0.55" cy="0.12" /><SuitDisc suit={link.terrain} r={1.34} /></g>}
    </g>
  );
});

/** A short straight sample of a kind of line, for the rules and for company chips. */
export function TrackSample({ kind = 'rail', color, width = 90 }: { kind?: Kind; color: string; width?: number }) {
  const co = companyOf(color), id = `s-${co.id}`;
  return (
    <svg className="cw-sample" width={width} height={width * 0.2} viewBox="0 0 90 18" aria-hidden="true" data-id={id}>
      <g fill="none" transform="translate(0 9)">
        {kind === 'rail' && <path d="M0 0H90" stroke="#3b2a1d" strokeWidth="15" strokeDasharray="2.6 3.6" strokeDashoffset="-2" />}
        {kind === 'trestle' && <path d="M0 0H90" stroke="#6b4527" strokeWidth="18" strokeDasharray="3 6" strokeDashoffset="-3" />}
        {kind === 'ferry' && <path d="M0 0H90" stroke="#f6fbf1" strokeWidth="17" strokeDasharray="0 7.2" strokeLinecap="round" />}
        <path d="M0 0H90" stroke={INK} strokeWidth="12.4" />
        <path d="M0 0H90" stroke={co.line} strokeWidth="9.4" />
        {co.pattern === 'blocks' && <path d="M0 0H90" stroke={co.mark} strokeWidth="9.4" strokeDasharray="7.4 11.6" strokeDashoffset="-6" />}
        {co.pattern === 'beads' && <path d="M0 0H90" stroke={co.mark} strokeWidth="6" strokeDasharray="0 12" strokeDashoffset="-9" strokeLinecap="round" />}
        {co.pattern === 'spine' && <path d="M0 0H90" stroke={co.mark} strokeWidth="3.2" />}
        {co.pattern === 'slant' && <path d="M2 4.7 9-4.7M12 4.7l7-9.4M22 4.7l7-9.4M32 4.7l7-9.4M42 4.7l7-9.4M52 4.7l7-9.4M62 4.7l7-9.4M72 4.7l7-9.4M82 4.7l7-9.4" stroke={co.mark} strokeWidth="3.2" />}
      </g>
    </svg>
  );
}
