// A player's mat: stock and production, reusable actions, always-on effects and every tag, on
// one page of the swipeable pager. Pulled up, it lays the actual cards out; split, it stands
// beside yours.
import { useRef, useState } from 'react';
import type { GameState, Res } from '../../engine/types';
import { RESOURCES } from '../../engine/types';
import { maxTemp } from '../../engine/board';
import { CARDS } from '../../engine/cards';
import { cardActionAvailable, greeneryCost, score } from '../../engine/queries';
import { CardPicture, Token } from '../Art';
import { Card } from '../Card';
import { cardRows } from '../cardFx';
import { Num } from '../Fx';
import { FxLine, TempGlyph, TileGlyph } from '../Symbols';
import { RES_LABEL, resLabel, signed } from '../format';
import { actionLine, canConvertHeat, canConvertPlants, cardActionMove, cardQueued, queuePlace, toggleCardQueued } from '../turn';
import { cardGroups, effectText, tagList, twoColumns } from './facts';
import { Chevron, Pict } from './Pict';
import { useWho } from '../who';
import type { TableProps } from './types';

export type OpenCard = (id: string, pid: number) => void;

// ---------- resources ----------
/** Stock over production. On your own mat, plants and heat light up when you can convert them. */
export function ResRow({ t, pid }: { t: TableProps; pid: number }) {
  const { s, view, viewer } = t;
  const p = view.players[pid];
  const mine = pid === viewer;
  const you = viewer !== null && !mine ? view.players[viewer] : null;
  const final = t.canAct && s.phase === 'finalGreenery' && !s.prompt;
  const go: Partial<Record<Res, { a: () => void; label: string; out: React.ReactNode }>> = {};
  if (mine && (t.canPlay || final) && canConvertPlants(s, pid)) go.plants = { a: () => t.act({ t: 'plants' }), label: `Turn ${greeneryCost(s, pid)} plants into a greenery`, out: <TileGlyph tile="greenery" size={16} /> };
  if (mine && t.canPlay && canConvertHeat(s, pid)) go.heat = { a: () => t.act({ t: 'heat' }), label: 'Spend 8 heat to raise the temperature', out: <TempGlyph size={16} /> };
  return (
    <div className="pt-res-row" role="group" aria-label={`${mine ? 'Your' : `${p.name}’s`} resources`}>
      {RESOURCES.map((r) => {
        const g = go[r];
        const need = r === 'plants' ? greeneryCost(view, pid) : 8;
        const goal = mine && !g && ((r === 'plants') || (r === 'heat' && view.temperature < maxTemp(view)));
        const body = (
          <>
            <span className="pt-stock"><Token r={r} size={24} /><b><Num value={p.res[r]} /></b></span>
            <span className={`pt-prod ${p.prod[r] > 0 ? 'up' : p.prod[r] < 0 ? 'down' : ''}`}>{signed(p.prod[r]).replace('-', '−')}</span>
            {g ? <span className="pt-res-go">➜ {g.out}</span>
              : you ? <span className="pt-res-you">you {you.res[r]}</span>
                : goal ? <span className="pt-res-you">{Math.min(p.res[r], need)} of {need}</span> : null}
          </>
        );
        const title = `${RES_LABEL[r]}: ${p.res[r]}, ${signed(p.prod[r])} production`;
        return g ? <button key={r} type="button" className="pt-res go" onClick={g.a} aria-label={`${title}. ${g.label}`}>{body}</button>
          : <span key={r} className="pt-res" title={title}>{body}</span>;
      })}
    </div>
  );
}

// ---------- actions ----------
/** Whether an action can still be used this generation, in a word. */
export function actionState(view: GameState, pid: number, id: string): 'Ready' | 'Used' | 'Not yet' {
  if (view.players[pid].usedActions.includes(id)) return 'Used';
  return cardActionAvailable(view, pid, id) ? 'Ready' : 'Not yet';
}
const ORDER = { Ready: 0, 'Not yet': 1, Used: 2 } as const;
/** A player's reusable actions, ready ones first. */
export const sortedActions = (view: GameState, pid: number) =>
  cardGroups(view, pid).actions.map((id) => ({ id, state: actionState(view, pid, id) })).sort((a, b) => ORDER[a.state] - ORDER[b.state]);

export function ActionTile({ t, pid, id, state, slim, open }: { t: TableProps; pid: number; id: string; state: string; slim?: boolean; open: OpenCard }) {
  const c = CARDS[id];
  const p = t.view.players[pid];
  const mine = pid === t.viewer;
  const queued = mine && cardQueued(t.queue, id);
  const usable = mine && t.canPlay && cardActionAvailable(t.s, pid, id);
  const queueable = mine && !!t.queue && (queued || !t.s.players[pid].usedActions.includes(id));
  const line = actionLine(id);
  // an either/or action has too many symbols for a tile: say it in words, or just by name
  const plain = !!line && ((slim && !!c.resource) || [...line.left, ...line.right].some((x) => x.s === 'choose'));
  const go = () => { if (usable) t.act(cardActionMove(t.s, pid, id)); else if (queueable) toggleCardQueued(t.queue!, id); else open(id, pid); };
  const n = p.cardRes[id] ?? 0;
  return (
    <button type="button" className={`pt-act ${slim ? 'slim' : ''} ${usable ? 'usable' : ''} ${queued ? 'queued' : ''}`} data-state={state} data-card={id} onClick={go}
      aria-label={`${c.name}: ${c.action!.text}. ${queued ? 'Queued for your turn' : usable ? 'Use it' : queueable ? 'Queue it for your turn' : state}`}>
      <span className="pt-act-art" aria-hidden="true"><CardPicture card={c} /></span>
      <b className="pt-act-name">{c.name}</b>
      <span className="pt-act-fx">
        {slim && state === 'Used' ? <span className="pt-act-mark used in">used</span> : !plain && line ? <FxLine l={line} size={slim ? 14 : 16} /> : !slim && <span className="pt-act-text">{c.action!.text}</span>}
        {c.resource && <span className="pt-act-res" title={`${n} ${resLabel(c.resource, n)}`}>{n}<Pict p={`cres-${c.resource}`} size={13} /></span>}
      </span>
      {queued ? <span className="pt-act-mark">{queuePlace(t.queue!, id)}</span> : state === 'Used' ? !slim && <span className="pt-act-mark used">used</span> : queueable && <span className="pt-act-mark plus">+</span>}
    </button>
  );
}

/** How a mat arranges its actions: up to three wide tiles, then slim ones, then two rows. */
function Actions({ t, pid, open, expand }: { t: TableProps; pid: number; open: OpenCard; expand: () => void }) {
  const acts = sortedActions(t.view, pid);
  const mine = pid === t.viewer;
  if (!acts.length) return <div className="pt-acts none">{mine ? 'No reusable actions yet. Blue cards add them.' : 'No reusable actions yet.'}</div>;
  const rows = acts.length > 5 ? 2 : 1;
  const max = 10;
  const shown = acts.length > max ? acts.slice(0, max - 1) : acts;
  return (
    <div className="pt-acts" data-rows={rows} data-slim={acts.length > 3 ? 'yes' : undefined} style={{ ['--cols' as string]: rows === 2 ? Math.ceil(Math.min(acts.length, max) / 2) : acts.length }}>
      {shown.map((a) => <ActionTile key={a.id} t={t} pid={pid} id={a.id} state={a.state} slim={acts.length > 3} open={open} />)}
      {acts.length > max && <button type="button" className="pt-act slim more" onClick={expand}>{acts.length - shown.length} more</button>}
    </div>
  );
}

// ---------- always-on effects ----------
export function Effects({ ids: all, open, pid, max = 6, tall }: { ids: string[]; open: OpenCard; pid: number; max?: number; tall?: boolean }) {
  // a corporation that only gives a start has nothing to say here
  const ids = all.filter((id) => effectText(id));
  if (!ids.length) return <div className="pt-fx none">No always-on effects.</div>;
  const wide = tall || ids.length <= 3;
  const shown = ids.length > max ? ids.slice(0, max - 1) : ids;
  return (
    <div className={`pt-fx ${tall ? 'tall' : ''}`} data-cols={wide ? 1 : 2}>
      {shown.map((id) => {
        const rows = cardRows(id).filter((r) => r.kind === 'effect');
        return (
          <button key={id} type="button" className="pt-fx-line" onClick={() => open(id, pid)} title={CARDS[id].text}>
            <b>{CARDS[id].name}</b>{wide || !rows.length ? <span>{effectText(id)}</span> : <span className="pt-fx-sym"><FxLine l={rows[0]} size={14} /></span>}
          </button>
        );
      })}
      {ids.length > max && <span className="pt-fx-line more">and {ids.length - shown.length} more on the cards</span>}
    </div>
  );
}

// ---------- tags ----------
/** TR, hand and every tag played, events too. Always all of them, on two lines if need be. */
export function Tags({ view, pid, size = 21 }: { view: GameState; pid: number; size?: number }) {
  const p = view.players[pid];
  const tags = tagList(view, pid);
  const many = tags.length > 9;
  const k = many ? size - 3 : size;
  return (
    <div className="pt-tags" data-many={many ? 'yes' : undefined} role="group" aria-label="Terraform rating, hand and tags">
      <span className="pt-tag own" title={`Terraform rating ${p.tr}`}><Pict p="tr" size={k} /><b><Num value={p.tr} float={false} /></b></span>
      <span className="pt-tag own" title={`${p.hand.length} cards in hand`}><Pict p="card" size={k} /><b>{p.hand.length}</b></span>
      {tags.map(({ tag, n }) => <span key={tag} className="pt-tag" title={tag === 'event' ? `${n} event${n === 1 ? '' : 's'} played` : `${n} ${tag} tag${n === 1 ? '' : 's'}`}><Pict p={`tag-${tag}`} size={k} /><b>{n}</b></span>)}
      {!tags.length && <span className="pt-tag muted">no tags yet</span>}
    </div>
  );
}
const cardsInPlay = (view: GameState, pid: number) => view.players[pid].played.length + (view.players[pid].corp ? 1 : 0);

// ---------- the cards themselves ----------
function CardsView({ t, pid, open, close }: { t: TableProps; pid: number; open: OpenCard; close: () => void }) {
  const { view } = t;
  const p = view.players[pid];
  const mine = pid === t.viewer;
  const g = cardGroups(view, pid);
  const acts = sortedActions(view, pid);
  const state = new Map(acts.map((a) => [a.id, a.state as string]));
  const cols = twoColumns([...acts.map((a) => a.id), ...g.effects]);
  const ready = acts.filter((a) => a.state === 'Ready').length;
  return (
    <div className="pt-cards">
      <div className="pt-cards-head">
        <h3>{mine ? 'Your cards' : `${p.name}’s cards`}</h3>
        <span>{ready ? `${ready} action${ready === 1 ? '' : 's'} ready` : acts.length ? 'All actions used' : ''}</span>
        <button type="button" className="pt-icon-btn" onClick={close} aria-label="Show less"><Chevron d="down" /></button>
      </div>
      {cols[0].length > 0 && (
        <div className="pt-cols">
          {cols.map((ids, k) => (
            <div key={k} className="pt-col">
              {ids.map((id) => {
                const st = state.get(id) ?? (CARDS[id].type === 'corp' && !effectText(id) ? 'Corporation' : 'Always on');
                return (
                  <div key={id} className="pt-card" data-state={st}>
                    <Card id={id} s={view} pid={pid} played still resources={CARDS[id].resource ? p.cardRes[id] ?? 0 : undefined} onClick={() => open(id, pid)} />
                    <span className="pt-badge">{st}</span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
      {g.once.length > 0 && (
        <>
          <h3 className="pt-once-head">Played once <span>{g.once.length}</span></h3>
          <div className="pt-once">{g.once.map((id) => <Card key={id} id={id} s={view} pid={pid} played compact still onClick={() => open(id, pid)} />)}</div>
        </>
      )}
      {!cols[0].length && !g.once.length && <p className="pt-empty">No cards in play yet.</p>}
    </div>
  );
}

/** One page of the pager. `near` pages are drawn in full when the cards are out; far ones wait. */
export function MatPage({ t, pid, cards, near, open, setCards }: { t: TableProps; pid: number; cards: boolean; near: boolean; open: OpenCard; setCards: (on: boolean) => void }) {
  const p = t.view.players[pid];
  const g = cardGroups(t.view, pid);
  const busy = g.actions.length > 5;
  return (
    <section className={`pt-mat ${cards ? 'flow' : ''}`} data-pid={pid} aria-label={pid === t.viewer ? 'Your mat' : `${p.name}’s mat`} style={{ ['--pc' as string]: p.color }}>
      <ResRow t={t} pid={pid} />
      {cards ? near && <CardsView t={t} pid={pid} open={open} close={() => setCards(false)} /> : (
        <>
          <Actions t={t} pid={pid} open={open} expand={() => setCards(true)} />
          {!busy && <Effects ids={g.effects} open={open} pid={pid} />}
          <div className="pt-tags-row">
            <Tags view={t.view} pid={pid} />
            <button type="button" className="pt-more" onClick={() => setCards(true)} aria-label={`Show ${pid === t.viewer ? 'your' : `${p.name}’s`} ${cardsInPlay(t.view, pid)} cards`}><Chevron d="up" /><b>{cardsInPlay(t.view, pid)} card{cardsInPlay(t.view, pid) === 1 ? '' : 's'}</b></button>
          </div>
        </>
      )}
    </section>
  );
}

// ---------- two mats side by side ----------
export function Split({ t, a, b, open, turn }: { t: TableProps; a: number; b: number; open: OpenCard; turn: (by: 1 | -1) => void }) {
  const { view, viewer } = t;
  const { who } = useWho(view, viewer);
  const pair = [a, b];
  const [from, setFrom] = useState<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const cells = (cls: string, draw: (pid: number, other: number) => React.ReactNode) => pair.map((pid, i) => (
    <div key={`${cls}-${pid}`} className={`pt-half ${cls}`} style={{ ['--pc' as string]: view.players[pid].color }}>{draw(pid, pair[1 - i])}</div>
  ));
  return (
    <div className="pt-split" onTouchStart={(e) => setFrom({ x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        if (!from) return;
        const dx = e.changedTouches[0].clientX - from.x, dy = e.changedTouches[0].clientY - from.y;
        setFrom(null);
        if (Math.abs(dx) > 46 && Math.abs(dx) > 1.6 * Math.abs(dy)) { swiped.current = true; setTimeout(() => { swiped.current = false; }, 300); turn(dx < 0 ? 1 : -1); }
      }}
      onClickCapture={(e) => { if (swiped.current) { e.stopPropagation(); e.preventDefault(); } }}>
      {cells('head', (pid) => {
        const p = view.players[pid];
        return <><b>{who(pid)}</b><span>{score(view, pid).total} VP, TR {p.tr}<br />{p.hand.length} in hand</span></>;
      })}
      {cells('duel', (pid, other) => RESOURCES.map((r) => {
        const p = view.players[pid], q = view.players[other];
        return (
          <span key={r} className={`pt-duel ${p.prod[r] > q.prod[r] ? 'lead' : ''}`} title={`${RES_LABEL[r]}: ${signed(p.prod[r])} production, ${p.res[r]} in stock`}>
            <span><Token r={r} size={22} /><b>{signed(p.prod[r]).replace('-', '−')}</b></span><small>has {p.res[r]}</small>
          </span>
        );
      }))}
      {cells('acts', (pid) => {
        const acts = sortedActions(view, pid);
        return acts.length ? acts.map((x) => <ActionTile key={x.id} t={t} pid={pid} id={x.id} state={x.state} open={open} />) : <span className="pt-none">No actions</span>;
      })}
      {cells('fxs', (pid) => <Effects ids={cardGroups(view, pid).effects} open={open} pid={pid} tall max={99} />)}
      {cells('tagsets', (pid) => <Tags view={view} pid={pid} size={20} />)}
      {cells('tops', (pid) => cardGroups(view, pid).once.map((id) => <Card key={id} id={id} s={view} pid={pid} played compact still onClick={() => open(id, pid)} />))}
    </div>
  );
}
