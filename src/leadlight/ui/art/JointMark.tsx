import type { JointKind } from '../../engine/types';
import { art } from './palette';

const FLAT: Record<JointKind, string> = { ember: '#ffb73a', prism: '#e9f3ff', dull: '#77858c' };

/** The mark as SVG, for use inside another drawing. `r` is half its full width, glow and all. */
export function JointGlyph({ kind, x, y, r, ignite, hint }: { kind: JointKind; x: number; y: number; r: number; ignite?: boolean; hint?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`} className="ll-joint" data-kind={kind} data-ignite={ignite || undefined} data-hint={hint || undefined}>
      {hint && <circle className="ll-joint-hint" r={r * 0.86} fill="none" stroke={FLAT[kind]} strokeWidth={r * 0.09} strokeDasharray={`${r * 0.3} ${r * 0.24}`} />}
      {ignite && kind !== 'dull' && <circle className="ll-joint-ring" r={r * 0.8} fill="none" stroke={FLAT[kind]} strokeWidth={r * 0.14} />}
      {ignite && kind !== 'dull' && <image className="ll-joint-flare" href={art(`joint-${kind}`)} x={-r} y={-r} width={r * 2} height={r * 2} />}
      <g className="ll-joint-mark">
        {kind === 'prism' ? <path d={`M0 ${-r * 0.44}L${r * 0.38} ${r * 0.22}H${-r * 0.38}Z`} fill={FLAT.prism} /> : <circle r={r * (kind === 'ember' ? 0.3 : 0.38)} fill={FLAT[kind]} />}
        <image href={art(`joint-${kind}`)} x={-r} y={-r} width={r * 2} height={r * 2} />
      </g>
    </g>
  );
}

export interface JointMarkProps {
  /** ember: a gold spark, three panes alike. prism: a white triangle in a ring of spectrum, all three different. dull: a cold bead of solder. */
  kind: JointKind;
  /** px across, glow included, default 32 */
  size?: number;
  /** play the ignition once. Change the React `key` to play it again. */
  ignite?: boolean;
  /** read out by screen readers */
  label?: string;
  className?: string;
}

/** What a joint became, on its own: for rules, score lines and previews. `Window` draws its own. */
export function JointMark({ kind, size = 32, ignite, label, className }: JointMarkProps) {
  return (
    <svg className={`ll-mark${className ? ` ${className}` : ''}`} viewBox="-100 -100 200 200" width={size} height={size} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <JointGlyph kind={kind} x={0} y={0} r={100} ignite={ignite} />
    </svg>
  );
}
