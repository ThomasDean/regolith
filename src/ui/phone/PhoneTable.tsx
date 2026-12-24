// The table on a phone: nothing scrolls away. The planet or one of the shared boards on top, a
// bar with every seat, and one player's mat at a time that you swipe between. Your hand, the
// projects and the turn buttons stay under your thumb.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { canPlayCard, greeneryCost, score } from '../../engine/queries';
import { canConvertPlants, deciderOf, passQueued, togglePassQueued } from '../turn';
import { Colonies, Goals, Tracks, Turmoil } from './Boards';
import { BottomSheet } from './BottomSheet';
import { cardGroups, seatOrder, tabFacts, type TabId } from './facts';
import { CardSheet, Everyone, Hand, Projects } from './Hand';
import { BigMap, MapStage } from './MapStage';
import { MatPage, Split } from './Mat';
import { Pict } from './Pict';
import { useWho } from '../who';
import type { HeadProps, TableProps } from './types';
import './phone.css';

type Panel = TabId | 'hand' | 'projects' | 'all';
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The slim bar at the top: generation, what's happening, the log and the menu. */
export function PhoneHead({ gen, status, unread, openLog, next, menu }: HeadProps) {
  const [open, setOpen] = useState(false);
  return (
    <header className="pt-head">
      <span className="pt-gen">Gen <b>{gen}</b></span>
      <span className="pt-status" role="status" aria-live="polite" style={{ ['--pc' as string]: status.color }}><i aria-hidden="true" /><span>{status.short ?? status.text}</span></span>
      {next}
      <button type="button" className="pt-text-btn" onClick={openLog} aria-label={`Game log${unread ? `, ${unread} new` : ''}`}>Log{unread > 0 && <span className="pt-count">{unread > 99 ? '99+' : unread}</span>}</button>
      <button type="button" className="pt-icon-btn" onClick={() => setOpen(true)} aria-label="Menu"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button>
      {open && (
        <BottomSheet title="Game menu" onClose={() => setOpen(false)}>
          <div className="pt-menu" onClick={(e) => { if ((e.target as HTMLElement).closest('button')) setOpen(false); }}>{menu}</div>
        </BottomSheet>
      )}
    </header>
  );
}

export function PhoneTable(t: TableProps) {
  const { s, view, viewer, draft, queue, spacePrompt } = t;
  const me = viewer !== null ? s.players[viewer] : null;
  const { who } = useWho(view, viewer);
  const order = useMemo(() => seatOrder(view, viewer), [view, viewer]);
  const [panel, setPanel] = useState<Panel>('map');
  const [mode, setMode] = useState<'mat' | 'cards' | 'split'>('mat');
  /** which page of the pager is showing (an index into `order`) */
  const [page, setPage] = useState(0);
  const [card, setCard] = useState<{ id: string; pid: number } | null>(null);
  const open = useCallback((id: string, pid: number) => setCard({ id, pid }), []);

  // ---- the enlarged map opens by itself when there's a tile to place ----
  const [big, setBig] = useState(false);
  useEffect(() => { setBig(!!spacePrompt); }, [spacePrompt]);

  // ---- the pager ----
  const pager = useRef<HTMLDivElement>(null);
  const auto = useRef(0);
  const at = useRef(0);
  const goPage = useCallback((k: number) => {
    setPage(k);
    at.current = k;
    const el = pager.current;
    if (!el) return;
    auto.current = Date.now() + 600;
    el.scrollTo({ left: el.clientWidth * k, behavior: calm() ? 'auto' : 'smooth' });
  }, []);
  // back from the side-by-side view, or after the phone turns: stay on the same player
  useLayoutEffect(() => {
    const el = pager.current;
    if (!el) return;
    const fit = () => { auto.current = Date.now() + 100; el.scrollLeft = el.clientWidth * at.current; };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode === 'split']); // eslint-disable-line react-hooks/exhaustive-deps
  // the device changed hands: start from the new player's own mat
  useEffect(() => { at.current = 0; setPage(0); setPanel('map'); setMode('mat'); if (pager.current) pager.current.scrollLeft = 0; }, [viewer]);
  const onScroll = () => {
    const el = pager.current;
    if (!el || Date.now() < auto.current) return;
    const k = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
    if (k !== at.current) { at.current = k; setPage(k); }
  };
  // a mat that was scrolled down among its cards starts from the top again when they fold away
  useEffect(() => { if (mode !== 'cards') pager.current?.querySelectorAll('.pt-mat').forEach((x) => { x.scrollTop = 0; }); }, [mode]);

  const show = (p: Panel) => {
    setPanel(p);
    setMode('mat');
    if ((p === 'hand' || p === 'projects') && me) goPage(0);
  };
  const rivals = order.slice(viewer === null ? 0 : 1);
  const partner = page > 0 ? page : Math.min(1, order.length - 1);
  const turnSplit = (by: 1 | -1) => {
    const n = order.length - 1;
    const k = ((partner - 1 + by + n) % n) + 1;
    at.current = k;
    setPage(k);
  };

  // ---- pulling the seat bar up or down ----
  const grab = useRef<{ x: number; y: number; id: number } | null>(null);
  const pulled = useRef(false);
  const pull = {
    onPointerDown: (e: React.PointerEvent) => { grab.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const g = grab.current;
      if (g && Math.abs(e.clientY - g.y) > 10 && !e.currentTarget.hasPointerCapture(g.id)) try { e.currentTarget.setPointerCapture(g.id); } catch { /* already let go */ }
    },
    onPointerUp: (e: React.PointerEvent) => {
      const g = grab.current;
      grab.current = null;
      if (!g) return;
      const dy = e.clientY - g.y, dx = e.clientX - g.x;
      if (Math.abs(dy) < 26 || Math.abs(dy) < Math.abs(dx)) return;
      pulled.current = true;
      setTimeout(() => { pulled.current = false; }, 250);
      // up: from a board back to the mat, from the mat to the cards; down: the other way
      if (dy < 0) { if (panel !== 'map' && mode === 'mat') setPanel('map'); else { setPanel('map'); setMode('cards'); } }
      else if (mode !== 'mat') setMode('mat');
    },
    onPointerCancel: () => { grab.current = null; },
    onClickCapture: (e: React.MouseEvent) => { if (pulled.current) { e.stopPropagation(); e.preventDefault(); } },
  };

  const facts = tabFacts(view, viewer);
  // someone with two rows of actions: short phones give every mat a little more room
  const busy = view.players.some((_, pid) => cardGroups(view, pid).actions.length > 5);
  const acting = view.phase === 'over' ? -1 : deciderOf(view);
  const playable = me ? me.hand.filter((id) => canPlayCard(s, me.id, id)).length : 0;
  const stage = mode === 'mat' && panel !== 'map';
  const body = panel === 'tracks' ? <Tracks t={t} /> : panel === 'goals' ? <Goals t={t} /> : panel === 'colonies' ? <Colonies t={t} /> : panel === 'turmoil' ? <Turmoil t={t} />
    : panel === 'hand' && me ? <Hand t={t} open={(id) => open(id, me.id)} /> : panel === 'projects' && me ? <Projects t={t} done={() => show('map')} />
      : panel === 'all' ? <Everyone t={t} order={order} look={(pid) => { show('map'); goPage(order.indexOf(pid)); }} /> : null;

  return (
    <div className="pt" data-mode={mode} data-stage={stage ? 'tab' : 'map'} data-busy={busy ? 'yes' : undefined}>
      <PhoneHead {...t.head} />
      <nav className="pt-tabs" aria-label="Shared boards">
        {facts.map((f) => (
          <button key={f.id} type="button" className={mode === 'mat' && panel === f.id ? 'on' : ''} aria-pressed={mode === 'mat' && panel === f.id} data-tab={f.id} onClick={() => show(f.id)}>
            <b>{f.name}</b><span className={f.hot ? 'hot' : ''}>{f.pic && <Pict p={f.pic} size={14} />}{f.text}</span>
          </button>
        ))}
      </nav>

      <div className="pt-body">
        <div className="pt-stage">
          {stage ? <div className="pt-panel" key={panel} data-panel={panel}>{body}</div> : <MapStage t={t} zoom={() => setBig(true)} tracks={() => show('tracks')} />}
          {(t.error || t.note || t.catchUp) && (
            <div className="pt-notes">
              {t.error && <div className="pt-note bad" role="alert"><span>{t.error}</span><button type="button" className="pt-icon-btn" onClick={t.clearError} aria-label="Dismiss">×</button></div>}
              {t.note && <div className="pt-note" role="status"><span>{t.note}</span></div>}
              {t.catchUp && <div className="pt-note"><button type="button" className="btn small" onClick={t.catchUp.replay}>Replay {t.catchUp.n} move{t.catchUp.n === 1 ? '' : 's'} you missed</button><button type="button" className="pt-icon-btn" onClick={t.catchUp.dismiss} aria-label="Dismiss">×</button></div>}
            </div>
          )}
        </div>

        <div className="pt-seats" data-n={order.length} {...pull}>
          <span className="pt-grip" aria-hidden="true" />
          {order.map((pid, k) => {
            const p = view.players[pid];
            const on = mode === 'split' ? k === 0 || k === partner : page === k;
            const out = p.passed && view.phase === 'action';
            const first = view.firstPlayer === pid && view.phase !== 'setup' && view.phase !== 'over';
            return (
              <button key={pid} type="button" className={`pt-seat ${on ? 'on' : ''} ${out ? 'out' : ''} ${acting === pid ? 'acting' : ''}`} data-seat={pid} aria-pressed={on} style={{ ['--pc' as string]: p.color }}
                onClick={() => { if (mode === 'split') { if (k) { at.current = k; setPage(k); } } else goPage(k); }}
                aria-label={`${who(pid)}, ${score(view, pid).total} points${first ? ', goes first' : ''}${acting === pid ? ', deciding now' : ''}${out ? ', passed' : ''}`}>
                <i className="pt-dot">{first ? '1' : ''}</i><b>{who(pid)}</b><span>{out ? 'passed' : order.length > 2 ? score(view, pid).total : `${score(view, pid).total} VP`}</span>
              </button>
            );
          })}
          {rivals.length > 0 && order.length > 1 && (
            <button type="button" className={`pt-seat-tool ${mode === 'split' ? 'on' : ''}`} aria-pressed={mode === 'split'} aria-label="Compare two mats side by side" onClick={() => { if (mode === 'split') setMode('mat'); else { setPanel('map'); setMode('split'); if (!page) { at.current = partner; setPage(partner); } } }}>
              <svg viewBox="0 0 24 18" width="24" height="18" aria-hidden="true"><rect x="1.5" y="1.5" width="21" height="15" rx="3" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 2v14" stroke="currentColor" strokeWidth="2" /></svg>
            </button>
          )}
          <button type="button" className={`pt-seat-tool ${stage && panel === 'all' ? 'on' : ''}`} aria-pressed={stage && panel === 'all'} onClick={() => show(stage && panel === 'all' ? 'map' : 'all')} aria-label="Compare everyone">All</button>
        </div>

        <div className="pt-mats">
          {mode === 'split' && order.length > 1
            ? <Split t={t} a={order[0]} b={order[partner]} open={open} turn={turnSplit} />
            : (
              <div className="pt-pager" ref={pager} onScroll={onScroll}>
                {order.map((pid, k) => <MatPage key={pid} t={t} pid={pid} cards={mode === 'cards'} near={Math.abs(k - page) <= 1} open={open} setCards={(on) => { setPanel('map'); setMode(on ? 'cards' : 'mat'); }} />)}
              </div>
            )}
        </div>
      </div>

      <footer className="pt-dock">
        {!me ? <p>{t.idle}</p> : t.replaying ? <p>Replaying the latest moves</p>
          : draft?.ready ? <><button type="button" className="pt-btn" onClick={draft.undo}>Undo</button><button type="button" className="pt-btn gold wide" onClick={draft.confirm}><b>Confirm turn</b><small>Nothing is sent until you do</small></button></>
            : spacePrompt ? <>{draft && <button type="button" className="pt-btn" onClick={draft.undo}>Undo</button>}<button type="button" className="pt-btn gold wide" onClick={() => setBig(true)}><b>Choose a space</b><small>{spacePrompt.title.replace(/\.$/, '')}</small></button></>
              : s.phase === 'finalGreenery' && t.canAct && !s.prompt ? (
                <>
                  <button type="button" className="pt-btn copper wide" disabled={!canConvertPlants(s, me.id)} onClick={() => t.act({ t: 'plants' })}><b>Last greenery</b><small>{greeneryCost(s, me.id)} plants, you have {me.res.plants}</small></button>
                  {draft && <button type="button" className="pt-btn" onClick={draft.undo}>Undo</button>}
                  <button type="button" className="pt-btn red" onClick={() => t.act({ t: 'pass' })}>Finish</button>
                </>
              ) : (
                <>
                  <button type="button" className={`pt-btn copper big-one ${stage && panel === 'hand' ? 'on' : ''}`} aria-pressed={stage && panel === 'hand'} onClick={() => show(stage && panel === 'hand' ? 'map' : 'hand')}><b>Hand {me.hand.length}</b><small>{playable} playable</small></button>
                  {s.phase !== 'over' && <button type="button" className={`pt-btn ${stage && panel === 'projects' ? 'on' : ''}`} aria-pressed={stage && panel === 'projects'} onClick={() => show(stage && panel === 'projects' ? 'map' : 'projects')}>Projects</button>}
                  {draft && <button type="button" className="pt-btn" onClick={draft.undo}>Undo</button>}
                  {t.canPlay && s.actionsThisTurn >= 1 && <button type="button" className="pt-btn" onClick={() => t.act({ t: 'endTurn' })}>End turn</button>}
                  {queue && s.phase === 'action'
                    ? <button type="button" className={`pt-btn pass ${passQueued(queue) ? 'on' : ''}`} aria-pressed={passQueued(queue)} onClick={() => togglePassQueued(queue)}><b>{passQueued(queue) ? 'Will pass' : 'Queue a pass'}</b><small>{queue.list.length ? `${queue.list.length} queued` : 'for your turn'}</small></button>
                    : s.phase === 'action' && <button type="button" className="pt-btn red" disabled={!t.canPlay} onClick={() => t.act({ t: 'pass' })}>{me.passed ? 'Passed' : 'Pass'}</button>}
                </>
              )}
      </footer>

      {big && <BigMap t={t} onClose={() => setBig(false)} />}
      {card && <CardSheet key={`${card.id}-${card.pid}`} t={t} id={card.id} pid={card.pid} onClose={() => setCard(null)} />}
    </div>
  );
}
