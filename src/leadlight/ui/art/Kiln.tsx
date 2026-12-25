import type { CSSProperties } from 'react';
import { GLASS, GLASS_NAME, type Glass } from '../../engine/types';
import { Shard } from './Shard';
import { art } from './palette';

export interface KilnProps {
  /** what's in the mouth, 0-6 shards in any order. Empty: the fire goes out and only coals are left. */
  glass: readonly Glass[];
  /** the colour chosen here: it and any clear lift out and light up, the rest dim. Null or absent: idle. */
  picked?: Glass | null;
  /** Makes each colour a button (no kiln-wide button). Clear is one too, though it only counts on its own, so it can explain that it comes with any colour. */
  onPick?: (colour: Glass) => void;
  /** CSS width (a number is px), default '100%'. Taller than wide by 270/372. At 120px and up the colours are 44px targets, or 40 x 44 with five or more kinds. */
  size?: number | string;
  /** what to call it, for example "Kiln 2"; its contents are added */
  label?: string;
  /** the spoken name of a colour's button; by default "Take 2 rose and 1 clear" */
  pickLabel?: (colour: Glass, count: number, clear: number) => string;
  className?: string;
  style?: CSSProperties;
}

const count = (glass: readonly Glass[]) => GLASS.map((g) => ({ g, n: glass.filter((x) => x === g).length })).filter((x) => x.n);
const words = (glass: readonly Glass[]) => count(glass).map(({ g, n }) => `${n} ${GLASS_NAME[g]}`).join(', ');
const TILT = [-7, 5, -3, 8, -5, 3];

/**
 * A brick kiln with its glass heaped in the mouth, sorted by colour so each can be tapped by itself.
 * Every shard carries `data-glass`, so a flight can start from the right piece.
 */
export function Kiln({ glass, picked = null, onPick, size = '100%', label = 'Kiln', pickLabel, className, style }: KilnProps) {
  const heaps = count(glass), clear = heaps.find((x) => x.g === 'clear')?.n ?? 0;
  const chosen = picked && heaps.some((x) => x.g === picked) ? picked : null;
  const wide = heaps.length > 4 ? 25 : heaps.length > 2 ? 28 : 34; // a shard's width, in hundredths of the kiln's
  const back = heaps.length > 2 ? Math.floor(heaps.length / 2) : 0; // one row for a kind or two, otherwise a second behind
  const rows = [heaps.slice(0, back), heaps.slice(back)].filter((row) => row.length);
  return (
    <div className={`ll-kiln${className ? ` ${className}` : ''}`} data-empty={!glass.length || undefined} data-picked={chosen ?? undefined} style={{ width: size, ...style }} role="group" aria-label={`${label}, ${glass.length ? words(glass) : 'empty'}`}>
      <img src={art('kiln-cold')} width="372" height="270" alt="" draggable={false} />
      <img className="ll-kiln-lit" src={art('kiln-lit')} width="372" height="270" alt="" draggable={false} />
      <div className="ll-heap">
        {rows.map((row, r) => (
          <div key={r}>
            {row.map(({ g, n }, i) => {
              const step = Math.min(wide * 0.4, (100 / row.length - wide - 1) / Math.max(1, n - 1)), on = chosen && (g === chosen || g === 'clear');
              const heap = (
                <span className="ll-heap-glass" style={{ width: `${wide + step * (n - 1)}cqw`, height: `${wide}cqw` }}>
                  {Array.from({ length: n }, (_, k) => <Shard key={k} glass={g} size={`${wide}cqw`} tilt={TILT[(k + i * 2 + r) % 6]} style={{ position: 'absolute', left: `${step * k}cqw`, top: 0 }} />)}
                  {n > 1 && <b>{n}</b>}
                </span>
              );
              const p = { className: 'll-pick', 'data-colour': g, 'data-on': on || undefined };
              return onPick
                ? <button key={g} type="button" {...p} aria-pressed={g === chosen} aria-label={pickLabel?.(g, n, clear) ?? `Take ${n} ${GLASS_NAME[g]}${clear && g !== 'clear' ? ` and ${clear} clear` : ''}`} onClick={() => onPick(g)}>{heap}</button>
                : <span key={g} {...p}>{heap}</span>;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
