// The panels that slide over the kilns when there's something to weigh up: glazing a pane,
// taking an offcut, banking the fires, and where a score comes from.
import { useState, type ReactNode } from 'react';
import { COMMISSIONS } from '../engine/commissions';
import { listGlass, scoreOf } from '../engine/game';
import { COLOURS, FIELD_BONUS, FIELD_COLOURS, FIELD_FROM, FINISH_FROM, GLASS_NAME, KEEP, PARTS, type Colour, type Glass, type LPlayer, type LState, type Part } from '../engine/types';
import { PANES, fields, glazeable, paneCount, paneName, payFor, preview, type Preview } from '../engine/window';
import { FieldMark, JointMark, OffcutsBin, Seal, Shard } from './art';
import { bankCost, bestKeep, clearRange } from './moves';
import { plural, signed, upper } from './words';

function Panel({ title, sub, onClose, children, label }: { title: ReactNode; sub?: ReactNode; onClose?: () => void; children: ReactNode; label: string }) {
  return (
    <section className="lt-panel" aria-label={label}>
      <header><h3>{title}{sub && <small>{sub}</small>}</h3>{onClose && <button type="button" className="kg-x" aria-label="Cancel" onClick={onClose}>×</button>}</header>
      {children}
    </section>
  );
}

const Pay = ({ glass }: { glass: Glass[] }) => <span className="lt-pay" role="img" aria-label={`Pay ${glass.map((g) => GLASS_NAME[g]).join(', ')}`}>{glass.map((g, i) => <Shard key={i} glass={g} size={26} />)}</span>;

/** What a pane would bring, one item for each thing that scores. */
function Gains({ p }: { p: Preview }) {
  const n = (k: string) => p.joints.filter((j) => j.kind === k).length;
  const items: { key: string; mark?: ReactNode; text: string; points?: number }[] = [{ key: 'pane', text: 'Pane', points: p.points.panes }];
  if (n('ember')) items.push({ key: 'ember', mark: <JointMark kind="ember" size={26} />, text: plural(n('ember'), 'ember'), points: p.points.embers });
  if (n('prism')) items.push({ key: 'prism', mark: <JointMark kind="prism" size={26} />, text: plural(n('prism'), 'prism'), points: p.points.prisms });
  if (p.field) items.push({ key: 'field', mark: <FieldMark colour={p.colour} size={20} />, text: `Field of ${p.field.panes.length}`, points: p.field.points });
  if (p.fourFields) items.push({ key: 'four', mark: <FieldMark size={20} />, text: `Fields in ${FIELD_COLOURS} colours`, points: p.fourFields });
  for (const c of p.commissions) items.push({ key: c.id, mark: <Seal id={c.id} size={26} lit />, text: `${COMMISSIONS[c.id].name}${c.first ? ', first' : ''}`, points: c.points });
  if (p.points.finish) items.push({ key: 'finish', text: `Past ${FINISH_FROM} panes`, points: p.points.finish });
  if (n('dull')) items.push({ key: 'dull', mark: <JointMark kind="dull" size={22} />, text: `${plural(n('dull'), 'dull joint')}${p.offcuts ? `: take ${plural(p.offcuts, 'offcut')}` : ', no offcuts left'}` });
  return <ul className="lt-gains">{items.map((x) => <li key={x.key} data-key={x.key}>{x.mark}<span>{x.text}</span>{x.points !== undefined && <b>{signed(x.points)}</b>}</li>)}</ul>;
}

/** The same as small marks, to compare colours by: what each joint becomes, and anything more. */
const Marks = ({ p }: { p: Preview }) => (
  <span className="lt-marks" aria-hidden="true">
    {p.joints.map((j) => <JointMark key={j.joint} kind={j.kind} size={j.kind === 'dull' ? 16 : 22} />)}{p.field && <FieldMark colour={p.colour} size={16} />}{p.commissions.map((c) => <Seal key={c.id} id={c.id} size={20} lit />)}
  </span>
);

export function GlazePanel({ s, me, pane, colour, clear, setClear, canAct, waiting, onClose, onColour, onGlaze }: {
  s: LState; me: number; pane: number; colour: Colour | null;
  /** clear shards to spend, or null for as few as possible */
  clear: number | null;
  setClear: (n: number) => void;
  canAct: boolean;
  /** what the button says while it can't be pressed because it isn't your turn */
  waiting: string;
  onClose: () => void;
  onColour: (c: Colour) => void;
  onGlaze: (colour: Colour, clear: number) => void;
}) {
  const glass = s.players[me].glass, place = upper(paneName(pane));
  if (!colour) {
    const weight = PANES[pane].weight, fits = COLOURS.filter((c) => payFor(glass, pane, c));
    return (
      <Panel label="Glaze a pane" title={place} sub={`takes ${plural(weight, 'shard')}`} onClose={onClose}>
        {fits.length ? (
          <>
            <p className="lt-ask">In which colour?</p>
            <div className="lt-fits">{fits.map((c) => { const x = preview(s, me, pane, c); return <button key={c} type="button" onClick={() => onColour(c)} aria-label={`${GLASS_NAME[c]}: ${plural(x.points.total, 'point')}`}><Shard glass={c} size={26} /><Marks p={x} /><b>{signed(x.points.total)}</b></button>; })}</div>
          </>
        ) : <p className="lt-ask">Nothing on your rack can pay for it yet. It takes {weight === 1 ? 'one shard' : `${weight} shards of one colour, and clear can stand in for all but one`}.</p>}
      </Panel>
    );
  }
  const p = preview(s, me, pane, colour), [least, most] = clearRange(glass, pane, colour), use = Math.min(most, Math.max(least, clear ?? least));
  const paid: Glass[] = p.ok ? [...Array<Glass>(p.weight - use).fill(colour), ...Array<Glass>(use).fill('clear')] : [];
  return (
    <Panel label={`Glaze in ${GLASS_NAME[colour]}`} title={place} sub={`in ${GLASS_NAME[colour]}`} onClose={onClose}>
      <Gains p={p} />
      <div className="lt-act">
        {p.ok ? (
          <>
            <Pay glass={paid} />
            {most > least && (
              <span className="lt-step" role="group" aria-label={`Clear shards to spend: ${use}`}>
                <button type="button" aria-label="Spend one less clear" disabled={use <= least} onClick={() => setClear(use - 1)}>−</button>
                <span><Shard glass="clear" size={20} />{use}</span>
                <button type="button" aria-label="Spend one more clear" disabled={use >= most} onClick={() => setClear(use + 1)}>+</button>
              </span>
            )}
          </>
        ) : <p className="lt-why">{p.why}</p>}
        <button type="button" className="kg-btn lt-go" disabled={!p.ok || !canAct} onClick={() => onGlaze(colour, use)}>{p.ok && !canAct ? waiting : <>Glaze <b>{signed(p.points.total)}</b></>}</button>
      </div>
    </Panel>
  );
}

export function OffcutPanel({ s, why, picked, onPick, onTake, canAct }: { s: LState; why: string; picked: number | null; onPick: (at: number, g: Glass) => void; onTake: (g: Glass) => void; canAct: boolean }) {
  const left = s.choice!.left, g = picked === null ? null : s.bin[picked] ?? null;
  return (
    <Panel label="Take an offcut" title={left > 1 ? `Take ${left} offcuts, one at a time` : 'Take one offcut'} sub={why}>
      <OffcutsBin shape="row" glass={s.bin} picked={picked} onPick={(x, at) => onPick(at, x)} />
      <div className="lt-act"><button type="button" className="kg-btn lt-go wide" disabled={!g || !canAct} onClick={() => g && onTake(g)}>{g ? `Take ${GLASS_NAME[g]}` : 'Tap the shard you want'}</button></div>
    </Panel>
  );
}

/** Banking the fires: says what cracks before anything happens, and lets the player choose what to keep. */
export function BankPanel({ s, me, canAct, sure, onClose, onBank }: {
  s: LState; me: number; canAct: boolean;
  /** the fires are banked already and only the choice is left */
  sure: boolean;
  onClose?: () => void;
  onBank: (keep: Glass[] | null) => void;
}) {
  const p = s.players[me], cost = sure ? { ...bankCost(s, me), choose: true } : bankCost(s, me), all = listGlass(p.glass);
  const [kept, setKept] = useState<ReadonlySet<number>>(() => {
    const want = [...bestKeep(s, me)];
    return new Set(all.flatMap((g, i) => { const k = want.indexOf(g); if (k < 0) return []; want.splice(k, 1); return [i]; }));
  });
  const [full, setFull] = useState(false);
  const toggle = (i: number) => {
    const next = new Set(kept);
    if (next.has(i)) next.delete(i);
    else if (next.size >= KEEP) { setFull(true); return; } else next.add(i);
    setFull(false);
    setKept(next);
  };
  const could = !sure && glazeable(p.window, p.glass).length > 0, short = KEEP - kept.size;
  const loss = cost.points ? ` (${signed(-cost.points)})` : '';
  return (
    <Panel label="Bank the fires" title={sure ? `Keep ${KEEP} shards` : 'Bank the fires?'} sub={sure ? undefined : 'you’re done for this firing'} onClose={onClose}>
      {cost.choose ? (
        <>
          <p className="lt-ask" data-warn={full || undefined}>{full ? `You can keep only ${KEEP}: let one go first.` : <>You can keep {KEEP}. <strong>{plural(cost.crack, 'shard')} will crack{cost.points ? `, ${plural(cost.points, 'point')} lost` : ''}.</strong> Tap to swap.</>}</p>
          <div className="lt-keep" style={{ maxWidth: all.length > 7 ? Math.max(6, Math.ceil(all.length / 2)) * 48 : undefined }} role="group" aria-label={`Shards to keep: ${kept.size} of ${KEEP}`}>
            {all.map((g, i) => <button key={i} type="button" data-kept={kept.has(i) || undefined} aria-pressed={kept.has(i)} aria-label={`${GLASS_NAME[g]}, ${kept.has(i) ? 'keep' : 'will crack'}`} onClick={() => toggle(i)}><Shard glass={g} size={32} /></button>)}
          </div>
        </>
      ) : (
        <p className="lt-ask">
          {cost.crack ? <><strong>{plural(cost.crack, 'shard')} will crack{cost.points ? `, ${plural(cost.points, 'point')} lost` : ''}.</strong> {cost.crack > 0 && `Only ${KEEP} can be kept.`}</> : all.length ? `Nothing cracks: you keep ${all.length === 1 ? 'your shard' : `all ${all.length} of your shards`}.` : 'Your rack is empty, so nothing cracks.'}
        </p>
      )}
      {could && !full && <p className="lt-ask">You can still glaze a pane.</p>}
      <div className="lt-act">
        {onClose && <button type="button" className="kg-btn ghost" onClick={onClose}>Not yet</button>}
        <button type="button" className="kg-btn lt-go" disabled={!canAct || (cost.choose && short !== 0)} onClick={() => onBank(cost.choose ? all.filter((_, i) => kept.has(i)) : null)}>
          {cost.choose && short ? `Choose ${short} more` : sure ? `Keep these${loss}` : `Bank the fires${loss}`}
        </button>
      </div>
    </Panel>
  );
}

const PART: Record<Part, string> = { panes: 'Panes', embers: 'Embers', prisms: 'Prisms', fields: 'Fields', commissions: 'Commissions', finish: `Panes past ${FINISH_FROM}`, cracks: 'Cracked glass' };
const MARK: Partial<Record<Part, ReactNode>> = { embers: <JointMark kind="ember" size={24} />, prisms: <JointMark kind="prism" size={24} />, fields: <FieldMark size={18} /> };

/** Where a score comes from, with the fields glowing on the window above. */
export function ScorePanel({ p, you, onClose }: { p: LPlayer; you: boolean; onClose: () => void }) {
  const all = fields(p.window), more = FIELD_COLOURS - all.length;
  return (
    <Panel label="The score so far" title={`${you ? 'Your score' : `${p.name}’s score`}: ${scoreOf(p)}`} sub={`${paneCount(p.window)} of 19 panes`} onClose={onClose}>
      <ul className="lt-parts">
        {PARTS.map((k) => (k === 'cracks' && !p.points[k] ? null : <li key={k} data-zero={!p.points[k] || undefined}><i>{MARK[k]}</i><span>{PART[k]}</span><b>{p.points[k] < 0 ? signed(p.points[k]) : p.points[k]}</b></li>))}
      </ul>
      <p className="lt-ask">
        {all.length ? <>Fields, glowing above: {all.map((f) => <span key={f.colour} className="lt-field"><FieldMark colour={f.colour} size={16} /> {GLASS_NAME[f.colour]} {f.panes.length}</span>)} </> : `No fields yet: join ${FIELD_FROM} or more panes of a colour, for a point a pane. `}
        {more > 0 ? `Fields in ${FIELD_COLOURS} colours bring ${FIELD_BONUS} more.` : `That includes ${FIELD_BONUS} for having ${FIELD_COLOURS} colours.`}
      </p>
    </Panel>
  );
}
