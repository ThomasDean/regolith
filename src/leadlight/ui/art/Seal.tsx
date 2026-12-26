import type { ReactNode } from 'react';
import { COMMISSIONS } from '../../engine/commissions';
import { PANES } from '../../engine/window';
import { art } from './palette';

const polar = (r: number, turns: number) => [r * Math.sin(turns * 2 * Math.PI), -r * Math.cos(turns * 2 * Math.PI)].map((n) => +n.toFixed(2)) as [number, number];
const hex = (x: number, y: number, r: number) => `M${Array.from({ length: 6 }, (_, i) => `${(x + r * Math.cos((i * Math.PI) / 3)).toFixed(2)} ${(y + r * Math.sin((i * Math.PI) / 3)).toFixed(2)}`).join('L')}Z`;
const spark = (x: number, y: number, r: number) => `M${Array.from({ length: 8 }, (_, i) => { const [a, b] = polar(i % 2 ? r * 0.36 : r, i / 8); return `${(x + a).toFixed(2)} ${(y + b).toFixed(2)}`; }).join('L')}Z`;
const tri = (x: number, y: number, r: number) => `M${x} ${y - r}L${(x + r * 0.9).toFixed(2)} ${(y + r * 0.62).toFixed(2)}H${(x - r * 0.9).toFixed(2)}Z`;
const cells = (at: [number, number][], r: number, k: number) => at.map(([q, p]) => hex(1.5 * q * k, Math.sqrt(3) * (p + q / 2) * k, r)).join('');
const seg = (r0: number, r1: number, a: number, b: number) => { const p = [polar(r1, a), polar(r1, b), polar(r0, b), polar(r0, a)]; return `M${p[0]}A${r1} ${r1} 0 0 1 ${p[1]}L${p[2]}A${r0} ${r0} 0 0 0 ${p[3]}Z`; };

/** One emblem per commission, inside a circle of radius 32: solid shapes, or strokes where `line` says so. */
const EMBLEM: Record<string, { d?: string; line?: string; w?: number }> = {
  // a ladder with a rung for each of the five panes
  ladder: { line: 'M-9 -29L-15 29M9 -29L15 29M-9.9 -20H9.9M-11 -10H11M-12 0H12M-13 10H13M-14 20H14', w: 4.6 },
  // a clock face with only the quarters marked
  dial: { line: 'M0 0V-14M0 0L11 6.5M10.7 -25.9A28 28 0 0 1 25.9 -10.7M25.9 10.7A28 28 0 0 1 10.7 25.9M-10.7 25.9A28 28 0 0 1 -25.9 10.7M-25.9 -10.7A28 28 0 0 1 -10.7 -25.9', d: `${[0, 1, 2, 3].map((i) => { const [x, y] = polar(26, i / 4); return `M${x} ${y - 6.5}L${x + 6.5} ${y}L${x} ${y + 6.5}L${x - 6.5} ${y}Z`; }).join('')}M0 -4a4 4 0 1 0 0 8a4 4 0 1 0 0 -8Z`, w: 3.6 },
  // five patches in a quilt block, each cut in two
  sampler: { d: [[0, 0], [-17, -17], [17, -17], [-17, 17], [17, 17]].map(([x, y]) => `M${x - 9} ${y - 9}H${x + 7}L${x - 9} ${y + 7}ZM${x + 9} ${y + 9}H${x - 7}L${x + 9} ${y - 7}Z`).join('') },
  // a shop awning: three stripes, two scallops each
  awning: { d: [-1, 0, 1].map((i) => `M${i * 18 - 7.5} -20H${i * 18 + 7.5}L${i * 20.5 + 8.6} 6a4.3 7 0 0 1 -8.6 0a4.3 7 0 0 1 -8.6 0Z`).join(''), line: 'M-24 22H24', w: 4 },
  // a balance with a spark in one pan and a prism in the other
  scales: { line: 'M0 -26V22M-12 25H12M-22 -16H22M-31 7Q-20 17 -9 7M9 7Q20 17 31 7', d: `${spark(-20, -4, 10)}${tri(20, -3, 9)}`, w: 4 },
  // a storm lantern whose light is the centre and its ring
  lantern: { d: cells([[0, 0], [0, -1], [1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0]], 6.6, 7.9), line: 'M-9 -26Q0 -36 9 -26M-13 28H13', w: 4.4 },
  // six stakes and the line strung between them
  corners: { line: `M${[0, 1, 2, 3, 4, 5].map((i) => polar(24, i / 6)).join('L')}Z`, d: [0, 1, 2, 3, 4, 5].map((i) => { const [x, y] = polar(24, i / 6); return `M${x - 7} ${y}a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z`; }).join(''), w: 2.6 },
  // four sparks over a hearth
  forge: { d: `${spark(0, -21, 11)}${spark(-18, -5, 11)}${spark(18, -5, 11)}${spark(0, 6, 11)}M-26 18H26L20 28H-20Z` },
  // six panes winding like a river
  river: { d: cells([[-2, 0], [-1, -1], [0, -1], [0, 0], [1, 0], [2, 0]], 7.6, 8.0) },
  // seven prisms set like a constellation
  almanac: { d: [[0, 0], ...[0, 1, 2, 3, 4, 5].map((i) => polar(21, i / 6))].map(([x, y]) => tri(x, y + 1, 9)).join('') },
  // a mill wheel with twelve paddles
  wheel: { d: Array.from({ length: 12 }, (_, i) => seg(20, 31, (i + 0.14) / 12, (i + 0.86) / 12)).join(''), line: 'M0 -14V14M-12.1 -7L12.1 7M-12.1 7L12.1 -7', w: 3.6 },
  // a straw skep with its door
  hive: { d: 'M-9 -27Q0 -33 9 -27L12 -20H-12ZM-16 -17H16L20 -9H-20ZM-22 -6H22L25 3H-25ZM-26 6H26L27 15H-27ZM-28 18H28V27H9Q8 19 0 19Q-8 19 -9 27H-28Z' },
  // two leaves of one door, each the other's reflection
  twins: { d: 'M-3 -29Q-22 -26 -23 -2V27H-3ZM3 -29Q22 -26 23 -2V27H3ZM-8 -14V18H-17V0Q-16 -11 -8 -14ZM8 -14V18H17V0Q16 -11 8 -14Z' },
  // five lengths of ribbon round the rim, and its two loose ends
  ribbon: { d: [0, 1, 2, 3, 4].map((i) => seg(17, 30, -0.36 + i * 0.146, -0.36 + i * 0.146 + 0.126)).join(''), line: 'M-15 19Q-7 8 0 16Q7 24 15 13', w: 5 },
  // a gateway: six stones round the arch, on two posts
  arch: { d: `${[0, 1, 2, 3, 4, 5].map((i) => seg(16, 30, -0.25 + (i + 0.07) / 12, -0.25 + (i + 0.93) / 12)).join('')}M-30 4H-16V27H-30ZM16 4H30V27H16Z` },
  // a candle with three sparks for a flame
  candle: { d: `M-7 4H7V28H-7Z${spark(0, -11, 12)}${spark(-19, -2, 9)}${spark(19, -2, 9)}`, line: 'M-17 28H17', w: 4 },
};

/** For a commission without an emblem yet: the window's plan with its panes filled in. */
const plan = (id: string): ReactNode => {
  const on = COMMISSIONS[id]?.panes ?? [], k = 6.6;
  return PANES.map((p) => <path key={p.id} d={hex(p.x * k, p.y * k, on.includes(p.id) || !on.length ? 5.9 : 2.2)} stroke="none" />);
};

export interface SealProps {
  /** the commission's id */
  id: string;
  /** px, default 44 */
  size?: number;
  /** met: the lead turns to gold and light comes through the emblem */
  lit?: boolean;
  /** read out by screen readers, for example the commission's name */
  label?: string;
  className?: string;
}

/** A commission's badge: cast lead with a cut emblem, a different one for each. It lights when met. */
export function Seal({ id, size = 44, lit, label, className }: SealProps) {
  const e = EMBLEM[id];
  const art_ = e ? <>{e.d && <path d={e.d} stroke="none" fillRule="evenodd" />}{e.line && <path d={e.line} fill="none" strokeWidth={e.w ?? 4} strokeLinecap="round" strokeLinejoin="round" />}</> : plan(id);
  return (
    <svg className={`ll-seal${className ? ` ${className}` : ''}`} data-lit={lit || undefined} viewBox="-50 -50 100 100" width={size} height={size} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <circle r="44" fill="#59686e" />
      <image href={art('seal')} x="-50" y="-50" width="100" height="100" />
      <image className="ll-seal-gold" href={art('seal-lit')} x="-66" y="-66" width="132" height="132" />
      <g className="ll-seal-deep" transform="translate(-0.9 -1.3)">{art_}</g>
      <g className="ll-seal-edge" transform="translate(0.9 1.3)">{art_}</g>
      <g className="ll-seal-face">{art_}</g>
    </svg>
  );
}
