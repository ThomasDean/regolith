import type { CSSProperties } from 'react';

export interface LinkThreadProps {
  /** ends in pixels, inside the nearest positioned parent */
  from: { x: number; y: number };
  to: { x: number; y: number };
  /** food threads carry dewdrops, company threads carry paired beads */
  why: 'food' | 'company';
  /** wait before it draws itself, in ms: stagger several */
  delay?: number;
  /** false: already there, so appear without drawing */
  draw?: boolean;
  /** a preview of a link not yet made: fainter and broken */
  ghost?: boolean;
  className?: string;
}

/**
 * A gossamer thread that spins itself from one point to another, with a slight sag. It is one box, turned to the
 * right angle and unrolled with scaleX, so it costs nothing to animate. Lay it over the cards; it takes no taps.
 */
export function LinkThread({ from, to, why, delay = 0, draw = true, ghost = false, className }: LinkThreadProps) {
  const dx = to.x - from.x, dy = to.y - from.y, len = Math.max(1, Math.hypot(dx, dy)), a = (Math.atan2(dy, dx) * 180) / Math.PI, sag = Math.min(7, len * 0.07) * (Math.abs(a) > 90 ? -1 : 1) * Math.abs(Math.cos((a * Math.PI) / 180));
  const at = (t: number) => [len * t, 12 + 4 * sag * t * (1 - t)], beads = len < 26 ? [0.5] : len < 70 ? [0.34, 0.66] : [0.22, 0.5, 0.78], d = `M0 12Q${len / 2} ${12 + 2 * sag} ${len} 12`;
  const style = { left: from.x, top: from.y - 12, width: len, transform: `rotate(${a}deg)`, ['--h-wait' as string]: `${delay}ms` } as CSSProperties;
  return (
    <span className={`h-thread ${why}${draw ? ' draw' : ''}${ghost ? ' ghost' : ''}${className ? ` ${className}` : ''}`} style={style} aria-hidden="true">
      <svg width={len} height={24} viewBox={`0 0 ${len} 24`}>
        <path className="glow" d={d} /><path className="dark" d={d} /><path className="silk" d={d} />
        <g className="beads">{beads.map((t) => { const [x, y] = at(t); return why === 'food' ? <path key={t} d={`M${x} ${y - 4.4}c2 2.2 3 3.7 3 5.2a3 3 0 0 1-6 0c0-1.5 1-3 3-5.2z`} /> : <g key={t}><circle cx={x - 2.2} cy={y} r="2.5" /><circle cx={x + 2.2} cy={y} r="2.5" /></g>; })}</g>
      </svg>
    </span>
  );
}
