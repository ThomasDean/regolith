// The other players along the top: a live window each, the score, and how much glass they hold.
// With room to spare (a wide screen) the windows are larger and each rack is spelled out.
import { useSyncExternalStore } from 'react';
import { useCount } from '../../kit/ui/motion';
import { countGlass, scoreOf } from '../engine/game';
import { GLASS, type LPlayer } from '../engine/types';
import { PANES, paneCount } from '../engine/window';
import { Shard, Window as Rose } from './art';
import type { Float } from './usePlayback';

const HEX = Array.from({ length: 6 }, (_, i) => `${(96 * Math.cos((i * Math.PI) / 3)).toFixed(0)},${(96 * Math.sin((i * Math.PI) / 3)).toFixed(0)}`).join(' ');

/** The same condition as table.css's roomy layout. */
const ROOMY = '(min-width: 1000px) and (min-height: 640px) and (min-aspect-ratio: 11/10)';
const watch = (f: () => void) => { const m = matchMedia(ROOMY); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };
export const useRoomy = () => useSyncExternalStore(watch, () => matchMedia(ROOMY).matches);

/** Shards held, whatever their colour. */
const Pile = () => <svg viewBox="0 0 20 16" width="15" height="12" aria-hidden="true" fill="currentColor"><path d="M1 14.5L5.2 4.2L9.6 7.2L8 14.5Z" /><path d="M10.4 14.5L11.4 1.2L16.2 4.6L19 14.5Z" opacity="0.72" /></svg>;

/** Another player's rack, by colour; `held` leaves out the colours they have none of. */
export function Rack({ p, held }: { p: LPlayer; held?: boolean }) {
  return <span className="lt-theirs" data-held={held || undefined} aria-hidden="true">{GLASS.filter((g) => !held || p.glass[g]).map((g) => <span key={g} data-none={!p.glass[g] || undefined}><Shard glass={g} size={22} /><b>{p.glass[g]}</b></span>)}{held && !countGlass(p.glass) && <small>no glass</small>}</span>;
}

export function Rival({ p, active, looking, fresh, floats, first, over, onLook }: {
  p: LPlayer;
  /** the table is waiting on them */
  active: boolean;
  /** their window is the one shown large */
  looking: boolean;
  /** panes they've laid since your last turn, ringed so you can spot them */
  fresh: readonly number[];
  floats: readonly Float[];
  first: boolean;
  over: boolean;
  onLook: () => void;
}) {
  const score = useCount(scoreOf(p)), held = countGlass(p.glass), roomy = useRoomy();
  return (
    <button type="button" className="lt-chip" data-chip={p.id} data-active={active || undefined} data-passed={(p.passed && !over) || undefined} aria-pressed={looking} onClick={onLook} style={{ ['--pc' as string]: p.color }}
      aria-label={`${p.name}: ${scoreOf(p)} points, ${held} shards, ${paneCount(p.window)} of 19 panes${p.passed ? ', fires banked' : ''}${first ? ', went first this firing' : ''}. ${looking ? 'Go back to your window' : 'Look at their window'}`}>
      <span className="lt-mini">
        <Rose mini panes={p.window} size={roomy ? 168 : undefined} label="" />
        <svg viewBox="-466 -466 932 932" aria-hidden="true">{fresh.filter((i) => p.window[i]).map((i) => <polygon key={i} points={HEX} transform={`translate(${PANES[i].x * 100} ${PANES[i].y * 100})`} />)}</svg>
      </span>
      <span className="lt-who">{p.name}</span>
      <span className="lt-nums"><b>{score}</b>{p.passed && !over ? <em>out</em> : !roomy && <small><Pile />{held}</small>}</span>
      {roomy && <Rack p={p} held />}
      {floats.map((f) => <span key={f.id} className="lt-float chip" data-tone={f.tone} aria-hidden="true">{f.text.replace(/^\D* (?=[+−])/, '')}</span>)}
    </button>
  );
}
