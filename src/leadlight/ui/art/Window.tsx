import { useId, type CSSProperties, type KeyboardEvent } from 'react';
import { JOINT_AT, PANES, jointKind, paneName, type Window as Panes } from '../../engine/window';
import { COLOURS, GLASS_NAME, type Colour } from '../../engine/types';
import { fieldPath } from './hex';
import { JointGlyph } from './JointMark';
import { Etching } from './Symbol';
import { art, cutOf, LIGHT, SHADE } from './palette';

const U = 100; // drawing units to one pane radius
const HALF = 486; // the picture's half width: the iron ring and its shadow
const hexPoints = (r: number) => Array.from({ length: 6 }, (_, i) => `${(r * Math.cos((i * Math.PI) / 3)).toFixed(1)},${(r * Math.sin((i * Math.PI) / 3)).toFixed(1)}`).join(' ');
const HEX = hexPoints(93), HEX_HIT = hexPoints(100), HEX_RING = hexPoints(88), HEX_MINI = hexPoints(91);
const IMG = { w: (276 / 240) * 180, h: 180 }; // the pane pictures reach 0.9 of a radius up and down
const at = (i: number) => ({ x: PANES[i].x * U, y: PANES[i].y * U });

/** Tally strokes scratched in the slate: how many shards the pane takes. */
const STROKES = ['M-3 -27C0 -10 -2 9 -4 28L2 28C5 9 6 -9 4 -27Z', 'M-1 -28C-3 -9 0 8 -2 27L4 28C6 10 3 -10 5 -26Z', 'M-4 -26C-1 -8 -3 10 -1 28L5 27C3 9 6 -11 3 -28Z', 'M-2 -27C-4 -10 -1 11 -4 27L2 29C6 11 3 -8 5 -27Z'];
function Weight({ n, seed }: { n: number; seed: number }) {
  return (
    <g className="ll-weight">
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={STROKES[(i + seed) % 4]} transform={`translate(${((i - (n - 1) / 2) * 19).toFixed(1)} 0) rotate(${[6, 9, 4, 8][(i * 3 + seed) % 4]})`} />
      ))}
    </g>
  );
}

export interface WindowProps {
  /** 19 panes by id: the colour glazed there, or null */
  panes: Panes;
  /** CSS width (a number is px), default '100%'. The window is square. */
  size?: number | string;
  /** flat and simple, for a rival's chip: legible from 44px. Shows embers and prisms as dots from 72px. Ignores everything below. */
  mini?: boolean;
  /** what a screen reader calls the whole window */
  label?: string;
  /** panes that can be glazed now: they glow at the edges and every other empty pane goes quiet */
  selectable?: readonly number[];
  /** a pane being tried out: shown lifted, in colour, with the joints it would complete already marked */
  preview?: { pane: number; colour: Colour } | null;
  /** joints to ring, for example the ones a tapped pane shares */
  highlight?: readonly number[];
  /** panes to outline in chalk, for example a commission's places */
  outline?: readonly number[];
  /** groups of panes to glow round, each a list of pane ids in one colour: a player's fields */
  fields?: readonly (readonly number[])[];
  /** panes laid by the last move: they drop in and light sweeps across. Safe to leave set. */
  fresh?: readonly number[];
  /** joints completed by the last move: they catch fire once */
  ignite?: readonly number[];
  /** etch each pane's symbol, default true */
  symbols?: boolean;
  /** coloured light falling on the table around the window, default true */
  spill?: boolean;
  /** Makes panes tappable, all of them, so an illegal one can say why. */
  onPane?: (pane: number) => void;
  /** the spoken name of each pane; by default its place, and its glass or weight */
  paneLabel?: (pane: number) => string;
  className?: string;
  style?: CSSProperties;
}

const describe = (w: Panes) => `${w.filter(Boolean).length} of 19 panes glazed`;

function Mini({ panes, size, label, className, style }: WindowProps) {
  const marks = typeof size === 'number' && size >= 72;
  return (
    <svg className={`ll-window mini${className ? ` ${className}` : ''}`} viewBox="-466 -466 932 932" width={size ?? '100%'} style={style} role="img" aria-label={label ?? describe(panes)}>
      <circle r="452" fill="#060a0c" stroke="#5b6a70" strokeWidth="26" />
      {PANES.map(({ id }) => {
        const c = panes[id], p = at(id);
        return <polygon key={id} points={HEX_MINI} transform={`translate(${p.x} ${p.y})`} fill={c ? LIGHT[c] : '#1c292e'} />;
      })}
      {marks && JOINT_AT.map((j, i) => {
        const k = jointKind(panes, i);
        if (!k || k === 'dull') return null;
        return k === 'ember' ? <circle key={i} cx={j.x * U} cy={j.y * U} r="30" fill="#fff0b8" stroke="#7a2c00" strokeWidth="14" />
          : <path key={i} d={`M${j.x * U} ${j.y * U - 40}l36 62h-72Z`} fill="#fff" stroke="#0a1420" strokeWidth="14" />;
      })}
    </svg>
  );
}

/**
 * A player's rose window. Empty panes are slate with their weight scratched on; glazed ones are lit
 * glass between lead cames, with a mark at every finished joint. Twelve studs on the ring give the
 * hours the commissions speak of, large at 12, 3, 6 and 9.
 */
export function Window(props: WindowProps) {
  const id = useId();
  if (props.mini) return <Mini {...props} />;
  const { panes, size = '100%', label, selectable, preview, highlight = [], outline = [], fields = [], fresh = [], ignite = [], symbols = true, spill = true, onPane, paneLabel, className, style } = props;
  const after = preview ? panes.map((c, i) => (i === preview.pane ? preview.colour : c)) : panes;
  const glazed = PANES.filter((p) => panes[p.id]);
  const name = (i: number) => paneLabel?.(i) ?? `${paneName(i)}, ${panes[i] ? `glazed in ${GLASS_NAME[panes[i]!]}` : `empty, takes ${PANES[i].weight}`}`;
  const tap = (i: number) => onPane && { role: 'button', tabIndex: 0, 'aria-label': name(i), onClick: () => onPane(i), onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPane(i); } } };
  const pane = (i: number, c: Colour) => {
    const cut = cutOf(i, c);
    return (
      <>
        <polygon points={HEX} fill={LIGHT[c]} stroke={SHADE[c]} strokeWidth="6" />
        <image href={cut.src} x={-IMG.w / 2} y={-IMG.h / 2} width={IMG.w} height={IMG.h} transform={cut.turn ? `rotate(${cut.turn})` : undefined} />
        {symbols && <Etching glass={c} x={0} y={0} size={58} strength={0.88} />}
      </>
    );
  };
  return (
    <svg className={`ll-window${className ? ` ${className}` : ''}`} data-choosing={selectable ? '' : undefined} viewBox={`${-HALF} ${-HALF} ${2 * HALF} ${2 * HALF}`} width={size} style={style} role="group" aria-label={label ?? `Rose window, ${describe(panes)}`}>
      <defs>
        {COLOURS.map((c) => (
          <radialGradient key={c} id={`${id}${c}`}>
            <stop offset="0" stopColor={LIGHT[c]} stopOpacity="0.95" /><stop offset="0.45" stopColor={LIGHT[c]} stopOpacity="0.5" /><stop offset="0.75" stopColor={LIGHT[c]} stopOpacity="0.14" /><stop offset="1" stopColor={LIGHT[c]} stopOpacity="0" />
          </radialGradient>
        ))}
        <clipPath id={`${id}hex`}><polygon points={HEX} /></clipPath>
        <linearGradient id={`${id}sweep`}><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="0.5" stopColor="#fff" stopOpacity="0.85" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      {spill && <g className="ll-spill">{glazed.map(({ id: i }) => <circle key={i} cx={at(i).x * 1.16} cy={at(i).y * 1.16} r="300" fill={`url(#${id}${panes[i]})`} />)}</g>}
      <circle r="470" fill="#0c1417" stroke="#2c363b" strokeWidth="4" />
      <image href={art('window')} x={-HALF} y={-HALF} width={2 * HALF} height={2 * HALF} />

      <g className="ll-halos">{glazed.map(({ id: i }) => <circle key={`${i}${panes[i]}`} data-fresh={fresh.includes(i) || undefined} cx={at(i).x} cy={at(i).y} r="168" fill={`url(#${id}${panes[i]})`} />)}</g>
      {PANES.map(({ id: i, weight }) => {
        const c = panes[i], p = at(i), can = selectable?.includes(i), trying = preview?.pane === i;
        return (
          <g key={i} transform={`translate(${p.x} ${p.y})`} className="ll-pane" data-can={can || undefined}>
            {c ? <g key={c} className="ll-glass" data-fresh={fresh.includes(i) || undefined}>{pane(i, c)}</g> : !trying && <Weight n={weight} seed={i} />}
            {c && fresh.includes(i) && <g key={`${c}s`} clipPath={`url(#${id}hex)`}><rect className="ll-sweep" x="-60" y="-120" width="120" height="240" fill={`url(#${id}sweep)`} /></g>}
            {can && !trying && <polygon className="ll-can" points={HEX_RING} />}
            {outline.includes(i) && <polygon className="ll-chalk" points={HEX_RING} />}
          </g>
        );
      })}
      <g className="ll-bloom">{glazed.map(({ id: i }) => <circle key={`${i}${panes[i]}`} data-fresh={fresh.includes(i) || undefined} cx={at(i).x} cy={at(i).y} r="140" fill={`url(#${id}${panes[i]})`} />)}</g>

      {fields.map((f) => {
        const d = fieldPath(f, U), c = panes[f[0]];
        return c && <g key={f.join()} className="ll-field" stroke={LIGHT[c]}><path d={d} strokeWidth="58" opacity="0.20" /><path d={d} strokeWidth="36" opacity="0.34" /><path d={d} strokeWidth="17" opacity="0.9" /><path d={d} strokeWidth="5" stroke="#fff6df" opacity="0.85" /></g>;
      })}

      {preview && !panes[preview.pane] && (
        <g transform={`translate(${at(preview.pane).x} ${at(preview.pane).y})`} className="ll-trying">
          <circle r="190" fill={`url(#${id}${preview.colour})`} opacity="0.7" />
          <g className="ll-lift">{pane(preview.pane, preview.colour)}<polygon className="ll-trying-edge" points={HEX} /></g>
        </g>
      )}
      <g className="ll-joints">
        {JOINT_AT.map((j, i) => {
          const now = jointKind(panes, i), then = now ?? jointKind(after, i);
          return then && <JointGlyph key={`${i}${then}${now ? '' : '?'}`} kind={then} x={j.x * U} y={j.y * U} r={then === 'dull' ? 30 : then === 'ember' ? 60 : 47} ignite={!!now && ignite.includes(i)} hint={!now} />;
        })}
        {highlight.map((i) => <circle key={i} className="ll-joint-ringed" cx={JOINT_AT[i].x * U} cy={JOINT_AT[i].y * U} r="26" />)}
      </g>
      {onPane && PANES.map(({ id: i }) => <polygon key={i} className="ll-hit" points={HEX_HIT} transform={`translate(${at(i).x} ${at(i).y})`} {...tap(i)} />)}
    </svg>
  );
}
