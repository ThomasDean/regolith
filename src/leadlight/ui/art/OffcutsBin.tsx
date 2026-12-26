import type { CSSProperties } from 'react';
import { BIN_SIZE, GLASS_NAME, type Glass } from '../../engine/types';
import { Shard } from './Shard';
import { art } from './palette';

export interface OffcutsBinProps {
  /** the shards in it, oldest first, up to six: one to a pocket */
  glass: readonly Glass[];
  /** 'tray' is three by two (default, 44px pockets from 148px wide); 'row' is six across (from 280px) */
  shape?: 'tray' | 'row';
  /** makes each shard a button. `at` is its place in `glass`. */
  onPick?: (glass: Glass, at: number) => void;
  /** the place in `glass` of the chosen shard */
  picked?: number | null;
  /** CSS width (a number is px), default '100%' */
  size?: number | string;
  label?: string;
  className?: string;
  style?: CSSProperties;
}

/** The shared offcuts bin: a sorting tray with six pockets, so how full it is shows at a glance. */
export function OffcutsBin({ glass, shape = 'tray', onPick, picked, size = '100%', label = 'Offcuts bin', className, style }: OffcutsBinProps) {
  return (
    <div className={`ll-bin ${shape}${className ? ` ${className}` : ''}`} data-choosing={onPick ? '' : undefined} style={{ width: size, ...style }} role="group" aria-label={`${label}, ${glass.length ? glass.map((g) => GLASS_NAME[g]).join(', ') : 'empty'}`}>
      <img src={art(shape === 'row' ? 'bin-6' : 'bin-3')} width={shape === 'row' ? 540 : 300} height={shape === 'row' ? 116 : 208} alt="" draggable={false} />
      <div>
        {Array.from({ length: BIN_SIZE }, (_, i) => {
          const g = glass[i];
          if (!g) return <span key={i} />;
          const piece = <Shard glass={g} size="80%" tilt={[-5, 4, -3, 6, -6, 3][i]} />;
          return onPick
            ? <button key={i} type="button" className="ll-pick" data-on={picked === i || undefined} aria-pressed={picked === i} aria-label={`Take ${GLASS_NAME[g]}`} onClick={() => onPick(g, i)}>{piece}</button>
            : <span key={i} className="ll-pick">{piece}</span>;
        })}
      </div>
    </div>
  );
}
