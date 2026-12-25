// One player's whole ocean on a phone: 18 places over the painting, and down each site a line with
// everything a diver would collect hanging from it in order. Reading down the line is reading the dive.
import { memo } from 'react';
import { BAIT, fishDef, SITE_NAMES, ZONE_NAMES } from '../../engine/cards';
import { BOTTOM_BONUS, endAbility, MID_BONUS, top, TOP_BONUS, TWI_BONUS } from '../../engine/game';
import { effectText } from '../../engine/text';
import { COLS, colOf, ROWS, rowOf, SLOTS, slotOf, zoneOfRow, type Effect, type FPlayer, type Zone } from '../../engine/types';
import { FishArt, fishScale, Painted } from '../FishArt';
import { Swimmers } from '../Swimmers';
import { Ico } from './Ico';
import { GAIN_ORDER, planDive, type DivePlan, type Gain } from './story';

export interface SlotDeco { cls?: string; tag?: React.ReactNode; ghost?: string }
const BONUS: Record<Zone, Effect[]> = { sun: TOP_BONUS, twi: TWI_BONUS, mid: MID_BONUS };
const KIND: Record<Exclude<Effect['k'], 'all'>, Gain> = { draw: 'card', egg: 'egg', eggEach: 'egg', hatch: 'hatch', fry: 'fry', move: 'move', recover: 'card', cycle: 'cycle' };
const kindOf = (e: Effect): Gain => (e.k === 'all' ? KIND[e.e.k] : KIND[e.k]);
const countOf = (e: Effect) => (e.k === 'all' ? countOfN(e.e) : countOfN(e));
const countOfN = (e: Effect) => ('n' in e ? e.n : 1);
export const placeName = (i: number) => `${SITE_NAMES[colOf(i)]} ${rowOf(i) + 1}`;

export const GainRow = ({ gains, size = 16 }: { gains: Partial<Record<Gain, number>>; size?: number }) => (
  <>{GAIN_ORDER.filter((k) => gains[k]).map((k) => <span key={k} className="fp-gain"><Ico n={k} size={size} />{gains[k]}</span>)}</>
);

function Bead({ e, className, label }: { e: Effect; className: string; label?: string }) {
  const n = countOf(e);
  return <span className={`fp-bead ${className}`} role={label ? 'img' : undefined} aria-label={label}><Ico n={kindOf(e)} size={18} />{n > 1 && <small>{n}</small>}</span>;
}

function Place({ p, i, deco, dim, onTap }: { p: FPlayer; i: number; deco?: SlotDeco; dim: boolean; onTap?: (i: number) => void }) {
  const sl = p.ocean[i], id = deco?.ghost ?? top(sl), d = id ? fishDef(id) : null;
  const row = rowOf(i), z = zoneOfRow(row), end = id && !deco?.ghost ? endAbility(p, i) : 0, ate = sl.fish.length - 1 + (deco?.ghost && sl.fish.length ? 1 : 0);
  const on = row % 2 === 0 && [row, row + 1].some((r) => top(p.ocean[slotOf(r, colOf(i))]));
  const fx = d?.dive ?? [];
  const label = `${placeName(i)}: ${d ? `${d.name}, ${d.pts + end} point${d.pts + end === 1 ? '' : 's'}${ate > 0 ? `, ate ${ate}` : ''}${fx.length ? `, each dive: ${fx.map(effectText).join(', ').toLowerCase()}` : ''}` : 'empty'}${sl.egg ? ', egg' : ''}${sl.fry ? `, ${sl.fry} fry` : ''}${sl.school ? ', school worth 6' : ''}`;
  return (
    <button type="button" className={`fp-slot ${d ? 'has' : 'open'} ${deco?.cls ?? ''}`} data-slot={i} style={{ gridArea: `${row + 1} / ${colOf(i) + 1}` }} data-dim={dim || undefined} aria-label={label} onClick={onTap ? () => onTap(i) : undefined}>
      {id && <span className="fp-fish" style={{ ['--k' as string]: fishScale(id) }}><FishArt id={id} size="mini" /></span>}
      <span className="fp-top">
        {deco?.tag ? <span className="fp-tag">{deco.tag}</span> : (
          <>
            {sl.school && <span className={`fp-school ${d ? '' : 'big'}`}><Painted src="tokens/school" w={d ? 22 : 38} h={d ? 22 : 38} or={<Ico n="school" size={d ? 22 : 34} />} /><b>6</b></span>}
            {ate > 0 && <span className="fp-pill"><Ico n="eat" size={14} />{ate}</span>}
          </>
        )}
      </span>
      <span className="fp-low">
        {id && id !== BAIT && <span className="fp-pts">{d!.pts}{end > 0 && <small>+{end}</small>}</span>}
        {sl.egg && <Painted src="tokens/egg" className="fp-egg" w={20} h={20} or={<Ico n="egg" size={20} />} />}
        {sl.fry > 0 && <span className="fp-fry"><Painted src="tokens/fry" w={28} h={18} or={<Ico n="fry" size={20} />} />{sl.fry > 1 && <b>{sl.fry}</b>}</span>}
      </span>
      {row % 2 === 0 && <Bead e={BONUS[z][colOf(i)]} className={`zone ${on ? 'on' : 'off'}`} label={`${ZONE_NAMES[z]} bonus, ${effectText(BONUS[z][colOf(i)]).toLowerCase()}: ${on ? 'lit' : 'needs a fish here'}`} />}
      {fx.map((e, k) => <Bead key={k} e={e} className="fx" />)}
    </button>
  );
}

const NOTHING: Record<Gain, string> = { card: 'No cards left', egg: 'No fish free', hatch: 'No egg to hatch', fry: 'No fry', move: 'Nothing to move', cycle: 'No card to swap' };
/** The dive spelled out beside its line, each step at the depth where it happens. */
function Steps({ p, col, plan }: { p: FPlayer; col: number; plan: DivePlan }) {
  const word = (k: Gain, n: number) => (n ? { card: `Draw ${n} card${n === 1 ? '' : 's'}`, egg: `Lay ${n} egg${n === 1 ? '' : 's'}`, hatch: `Hatch ${n} egg${n === 1 ? '' : 's'}`, fry: `Add ${n} fry`, move: 'Move one', cycle: 'Swap a card' }[k] : NOTHING[k]);
  return (
    <ol className="fp-steps" data-col={col} aria-label={`What diving ${SITE_NAMES[col]} gives`}>
      {plan.steps.map((x, k) => {
        const row = x.zone ? { sun: 0, twi: 2, mid: 4 }[x.zone] : x.slot !== undefined ? rowOf(x.slot) + (x.slot >= SLOTS - COLS ? 0.06 : 0.52) : ROWS;
        const from = x.zone ? `${ZONE_NAMES[x.zone]} bonus` : x.slot !== undefined ? fishDef(top(p.ocean[x.slot])!).name : 'Bottom bonus';
        return x.bottom && k > 0 && plan.steps[k - 1].bottom ? null : (
          <li key={k} className={x.n ? '' : 'none'} style={{ top: `calc(${(row / ROWS) * 100}% ${row === ROWS ? '- 34px' : '+ 1px'})` }}>
            <i>{k + 1}</i><span><b>{x.bottom ? plan.steps.filter((y) => y.bottom).map((y) => word(y.k, y.n)).join(', ') : word(x.k, x.n)}</b><small>{from}</small></span>
          </li>
        );
      })}
    </ol>
  );
}

export interface SeaProps {
  p: FPlayer;
  name: string;
  deco: Map<number, SlotDeco>;
  /** `pick`: only decorated places are lit; `dive`: only this site is */
  mode: 'pick' | 'dive' | null;
  /** the site whose line is traced (a planned dive, or one just made) */
  path: number | null;
  onSlot?: (i: number) => void;
}

/** The water and the 18 places. */
export const Sea = memo(function Sea({ p, name, deco, mode, path, onSlot }: SeaProps) {
  const plan = mode === 'dive' && path !== null ? planDive(p, path) : null;
  return (
    <div className="fp-sea" data-mode={mode ?? undefined} role="group" aria-label={`${name}: ocean`}>
      <div className="fp-water" aria-hidden="true"><Swimmers school="sea" /></div>
      {(['sun', 'twi', 'mid'] as Zone[]).map((z) => <span key={z} className={`fp-zone ${z}`} aria-hidden="true">{ZONE_NAMES[z]}</span>)}
      <div className="fp-slots">
        {Array.from({ length: COLS }, (_, c) => <i key={c} className={`fp-line ${path === c ? 'traced' : ''}`} style={{ gridArea: `1 / ${c + 1} / -1` }} aria-hidden="true" />)}
        {Array.from({ length: SLOTS }, (_, i) => <Place key={i} p={p} i={i} deco={deco.get(i)} dim={mode === 'pick' ? !deco.has(i) : mode === 'dive' ? colOf(i) !== path : false} onTap={onSlot} />)}
        {plan && <Steps p={p} col={path!} plan={plan} />}
      </div>
    </div>
  );
});

/** The three sites under the water, each with what a dive pays there right now. */
export function Beds({ p, whose, onDive }: { p: FPlayer; whose: string; onDive?: (col: number) => void }) {
  return (
    <div className="fp-beds">
      {Array.from({ length: COLS }, (_, c) => {
        const plan = planDive(p, c), words = GAIN_ORDER.filter((k) => plan.total[k]).map((k) => `${k === 'card' ? 'cards' : k} ${plan.total[k]}`).join(', ') || 'nothing yet';
        const body = (
          <>
            <b>{onDive ? `Dive ${SITE_NAMES[c].replace('Open ', '')}` : SITE_NAMES[c]}</b>
            <span className="fp-bed-gains">{GAIN_ORDER.some((k) => plan.total[k]) ? <GainRow gains={plan.total} size={15} /> : <small>nothing yet</small>}</span>
            <span className={`fp-bottom ${p.bottom[c] ? 'taken' : ''}`}>{p.bottom[c] ? <Ico n="check" size={13} /> : BOTTOM_BONUS[c].map((e, i) => <span key={i} className="fp-gain"><Ico n={kindOf(e)} size={15} />{countOf(e) > 1 ? countOf(e) : ''}</span>)}</span>
          </>
        );
        const label = `${SITE_NAMES[c]}: a dive gives ${whose} ${words}. ${p.bottom[c] ? 'Bottom bonus taken this tide' : 'Bottom bonus still there'}`;
        return onDive ? <button key={c} type="button" className="fp-bed" data-dive={c} onClick={() => onDive(c)} aria-label={`Dive ${label}`}>{body}</button> : <div key={c} className="fp-bed look" role="img" aria-label={label}>{body}</div>;
      })}
    </div>
  );
}
