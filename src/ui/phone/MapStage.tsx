// The planet: small with a track in each corner, or enlarged to place a tile or read a space.
import { useMemo, useState } from 'react';
import type { GameState, Space, SpaceBonus } from '../../engine/types';
import { CARDS } from '../../engine/cards';
import { neighbours } from '../../engine/board';
import { Board } from '../Board';
import { preview, REWARD_PIC, towers, type Tower } from './facts';
import { stepColor } from './Boards';
import { GainView, Pict } from './Pict';
import { useWho } from '../who';
import type { TableProps } from './types';

function Corner({ w, go }: { w: Tower; go: () => void }) {
  const at = Object.keys(w.bonus).map(Number).filter((i) => i >= w.done).sort((a, b) => a - b)[0];
  return (
    <button type="button" className={`pt-corner ${w.id}`} onClick={go} aria-label={`${w.name} ${w.value}. ${w.next} ${w.when}. Open the tracks`}>
      <span>{w.name === 'Temperature' ? 'Temp' : w.name}</span>
      <b>{w.value}</b>
      <span className="pt-corner-bar" aria-hidden="true">{Array.from({ length: w.count }, (_, i) => <i key={i} style={i < w.done ? { background: stepColor(w, i) } : undefined} />)}</span>
      {at !== undefined ? <span className="pt-corner-next"><Pict p={REWARD_PIC[w.bonus[at]]} size={19} />{at - w.done === 0 ? 'next' : `in ${at - w.done + 1}`}</span>
        : w.done >= w.count ? <span className="pt-corner-next done">complete</span> : <span className="pt-corner-next"><Pict p="tr" size={17} />+1</span>}
    </button>
  );
}

export function MapStage({ t, zoom, tracks }: { t: TableProps; zoom: () => void; tracks: () => void }) {
  const list = towers(t.view, t.viewer);
  return (
    <div className="pt-map">
      <div className="pt-globe"><Board s={t.view} fresh={t.fresh} pulse={t.pulse} bare /><button type="button" className="pt-zoom" onClick={zoom} aria-label="Enlarge the map" /></div>
      {list.map((w) => <Corner key={w.id} w={w} go={tracks} />)}
    </div>
  );
}

const BONUS: Record<SpaceBonus, string> = { delegate: 'a delegate', steel: 'steel', titanium: 'titanium', plants: 'plant', card: 'card', heat: 'heat', energy: 'energy', ocean: 'an ocean, for 6 M€', temp: 'a temperature step, for 4 M€', wild: 'resource of your choice' };
const bonusPic = (b: SpaceBonus) => (b === 'wild' ? 'any' : b === 'card' || b === 'ocean' || b === 'temp' || b === 'delegate' ? b : `res-${b}`);
/** What a space is called, for the line under the map. */
function spaceName(s: GameState, sp: Space, me: (pid: number) => boolean): string {
  if (sp.tile) {
    const kind = sp.tile.card ? CARDS[sp.tile.card]?.name ?? 'Special tile' : { ocean: 'Ocean', greenery: 'Greenery', city: 'City', special: 'Special tile' }[sp.tile.kind];
    return sp.tile.owner === null ? kind : `${me(sp.tile.owner) ? 'Your' : `${s.players[sp.tile.owner].name}’s`} ${sp.tile.card ? kind : kind.toLowerCase()}`;
  }
  return sp.name ?? (sp.type === 'ocean' ? 'Reserved for an ocean' : sp.volcanic ? 'Volcanic area' : 'Open land');
}

/** The map at full width. While placing, tap a lit space to see what it pays, then place. */
export function BigMap({ t, onClose }: { t: TableProps; onClose: () => void }) {
  const { view, s, viewer, spacePrompt: pr } = t;
  const { me } = useWho(view, viewer);
  const [picked, setPicked] = useState<{ id: string; pr: typeof pr } | null>(null);
  // a new question (or the end of one) clears the last pick
  const sel = picked && picked.pr === pr ? picked.id : null;
  const sp = sel ? view.board.find((x) => x.id === sel) : undefined;
  const can = !!pr && !!sel && pr.options.includes(sel);
  const pid = pr?.pid ?? viewer ?? 0;
  const taking = pr?.item.op.k === 'removeOcean';
  const verb = taking ? 'Remove it' : pr?.item.op.k === 'tile' && pr.item.op.rule === 'claim' ? 'Claim it' : 'Place it here';
  const tried = useMemo(() => (can ? preview(s, { t: 'answer', space: sel! }, pid) : null), [can, s, sel, pid]);
  const seas = sp && !sp.tile ? neighbours(view.board, sp.id).filter((x) => x.tile?.kind === 'ocean').length : 0;
  return (
    <div className={`pt-big ${pr ? 'placing' : ''}`} role="dialog" aria-label={pr ? pr.title : 'The map'}>
      <header>
        <b>{pr ? pr.title.replace(/\.$/, '') : 'The map'}</b>
        <button type="button" className="pt-text-btn" onClick={onClose}>{pr ? 'Look around' : 'Done'}</button>
      </header>
      <div className="pt-big-map"><Board s={view} options={pr?.options} fresh={t.fresh} pulse={t.pulse} sel={sel} onTap={(id) => setPicked({ id, pr })} /></div>
      <div className="pt-big-info" aria-live="polite">
        {sp ? (
          <>
            <b>{spaceName(view, sp, me)}</b>
            {can && tried ? (
              <span className="pt-big-gains">
                {tried.changes.length ? tried.changes.map((c) => <GainView key={c.pic} g={{ pic: c.pic, n: c.to - c.from, label: c.label }} size={20} />) : taking ? 'Goes back to an empty ocean space' : 'Pays nothing extra'}
                {tried.next.prompt?.pid === pid && <small>then: {tried.next.prompt.title.replace(/\.$/, '').toLowerCase()}</small>}
              </span>
            ) : !sp.tile ? (
              <span className="pt-big-gains">
                {sp.bonus.map((b, i) => <span key={i} title={BONUS[b]}><Pict p={bonusPic(b)} size={20} /></span>)}
                {seas > 0 && <small>{seas} ocean{seas === 1 ? '' : 's'} next to it, 2 M€ each</small>}
                {!sp.bonus.length && !seas && <small>Pays nothing extra</small>}
                {sp.cost ? <small>costs {sp.cost} M€ to build on</small> : null}
              </span>
            ) : null}
            {pr && !can && <small className="pt-reason">You can’t choose this one.</small>}
          </>
        ) : <span>{pr ? taking ? 'Tap a lit ocean to choose it.' : 'Tap a lit space to see what it pays.' : 'Tap a space to read it, or a player to light up their tiles.'}</span>}
      </div>
      {pr && (
        <footer>
          {t.draft && <button type="button" className="btn ghost big" onClick={t.draft.undo}>Undo</button>}
          <button type="button" className="btn big" disabled={!can} onClick={() => t.act({ t: 'answer', space: sel! })}>{verb}</button>
        </footer>
      )}
    </div>
  );
}
