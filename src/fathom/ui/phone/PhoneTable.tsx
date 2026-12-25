// Fathom on a phone. Nothing scrolls away: everyone's scores on top, what each of them did since
// your turn under their name, one whole ocean that you swipe between in turn order, and your hand
// under your thumb. Anything you're about to do is previewed on the water before it counts.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BAIT, FISH, fishDef, SITE_NAMES } from '../../engine/cards';
import { canAfford, decider, endAbility, goalPoints, legalSlots, score, top, whyNot } from '../../engine/game';
import { autoPay } from '../../engine/cpu';
import { effectText } from '../../engine/text';
import { DIVERS, TIDES, type FAction, type FPrompt, type FState } from '../../engine/types';
import { FishArt, homeWater, Painted } from '../FishArt';
import { GoalMedal } from '../GoalArt';
import { Abilities, CostRow, HandSheet, livesIn, MiniCard, Sheet, tagLine } from './Cards';
import { Compare } from './Compare';
import { gainWords, Ico, type IcoName } from './Ico';
import { Ring } from './Ring';
import { Beds, GainRow, placeName, Sea, type SlotDeco } from './Sea';
import { freshSnapshot, GAIN_ORDER, goalGain, goalNow, marksFor, midMove, planDive, readyFirst, releaseOutcome, seatOrder, snapshot, standing, storyFor, sumGains, tablePoints, type Pay, type Snapshot, type Story } from './story';
import './phone.css';

type Mode = { k: 'idle' } | { k: 'card'; card: string } | { k: 'pay'; card: string; slot: number; pay: Pay } | { k: 'dive'; col: number } | { k: 'look'; card: string; pid: number; slot?: number };
type Panel = 'compare' | 'hand' | 'menu' | 'log' | 'pile' | null;

export interface PhoneTableProps {
  s: FState;
  /** keeps this game's "since your turn" apart from other games' */
  gameKey: string;
  /** the player at this device, or null when watching */
  viewer: number | null;
  /** only one person plays on this device, so it can call them "You" */
  solo: boolean;
  /** it's up to the viewer to move or answer */
  myTurn: boolean;
  act: (a: FAction) => void;
  error: string | null;
  clearError: () => void;
  /** take back the last step; missing where that isn't offered */
  undo?: { can: boolean; go: () => void };
  /** something else covers the screen, or the CPUs are set to Fast: don't follow moves */
  still: boolean;
  /** opens a card's full explanation */
  inspect: (card: string) => void;
  /** opens the final scores */
  results: (() => void) | null;
  /** jumps to the next game waiting on you (online, where there's no undo in its place) */
  next: React.ReactNode;
  menu: React.ReactNode;
}

// ---------------------------------------------------------------- memory of your last turn
const SINCE = 'fathom-since';
const readSince = (k: string): Snapshot[] => { try { const v = JSON.parse(localStorage.getItem(SINCE) ?? '{}')[k]; return Array.isArray(v) ? v : []; } catch { return []; } };
const writeSince = (k: string, v: Snapshot[]) => {
  try {
    const all = JSON.parse(localStorage.getItem(SINCE) ?? '{}') as Record<string, Snapshot[]>;
    delete all[k];
    localStorage.setItem(SINCE, JSON.stringify(Object.fromEntries([...Object.entries(all).slice(-11), [k, v]])));
  } catch { /* storage unavailable: the story just goes without points */ }
};
function useSince(s: FState, key: string, viewer: number | null): Snapshot | null {
  const k = `${key}:${viewer}`;
  const [held, setHeld] = useState(() => ({ k, v: readSince(k) }));
  const now = held.k === k ? held.v : readSince(k);
  const prev = useRef(s);
  useEffect(() => {
    const a = prev.current;
    prev.current = s;
    if (a === s || viewer === null || a.active !== viewer || s.turn !== a.turn + 1) return;
    const v = [...readSince(k), snapshot(s, viewer)].slice(-3); // a few, so taking a move back still finds its own
    writeSince(k, v);
    setHeld({ k, v });
  }, [s, k, viewer]);
  for (let i = now.length - 1; i >= 0; i--) { const x = freshSnapshot(now[i], s, viewer, midMove(s, viewer)); if (x) return x; }
  return null;
}

const FOLLOW = 'fathom-follow';
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const DIVER_ART: Record<string, string> = { '#e4574a': 'red', '#4a9fe4': 'blue', '#5fc07a': 'green', '#e8c547': 'yellow', '#b077e0': 'purple' };
const Diver = ({ color, size = 24 }: { color: string; size?: number }) => <Painted src={`tokens/diver-${DIVER_ART[color.toLowerCase()] ?? 'blue'}`} w={size} h={size} or={<Ico n="diver" size={size * 0.8} />} />;
const fishName = (id: string) => (id === BAIT ? 'the bait shoal' : fishDef(id).name);
const PROMPT_ICO: Record<FPrompt['kind'], IcoName> = { egg: 'egg', hatch: 'hatch', fry: 'fry', move: 'move', recover: 'card', cycle: 'cycle' };

export function PhoneTable(t: PhoneTableProps) {
  const { s, viewer, myTurn, act } = t;
  const n = s.players.length, over = s.phase === 'over', d = decider(s);
  const order = useMemo(() => seatOrder(s, viewer), [n, viewer]); // eslint-disable-line react-hooks/exhaustive-deps
  const who = useCallback((pid: number) => (pid === viewer && t.solo ? 'You' : s.players[pid].name), [s.players, viewer, t.solo]);
  const g = goalNow(s);
  const story = useMemo(() => storyFor(s.log, viewer, midMove(s, viewer)), [s, viewer]);
  const snap = useSince(s, t.gameKey, viewer);
  const [at, setAt] = useState(0);
  const [mode, setMode] = useState<Mode>({ k: 'idle' });
  const [panel, setPanel] = useState<Panel>(null);
  const [moveFrom, setMoveFrom] = useState<{ slot: number; what: 'fry' | 'school' } | null>(null);
  const [seen, setSeen] = useState<string>('');
  const pr = myTurn ? s.prompt : null;
  const idle = myTurn && !s.prompt && s.acting === null;
  const pid = order[Math.min(at, n - 1)], home = pid === viewer;
  const go = useCallback((k: number) => { setAt(k); setMode((m) => (m.k === 'look' ? { k: 'idle' } : m)); }, []);

  // half-made choices end when the turn moves on; a new pair of hands starts at their own ocean
  useEffect(() => { setMode({ k: 'idle' }); setMoveFrom(null); }, [d, s.turn, s.prompt]);
  useEffect(() => { setAt(0); setPanel(null); }, [viewer]);
  useEffect(() => { if (pr) { setPanel(null); setAt(0); } }, [pr]);

  // ---- following the others: each finished turn is shown on that player's ocean, then back to yours ----
  const [follow, setFollow] = useState(() => { try { return localStorage.getItem(FOLLOW) !== 'off'; } catch { return true; } });
  const [following, setFollowing] = useState(false);
  const queue = useRef<number[]>([]);
  const timer = useRef(0);
  const stop = useCallback((back: boolean) => {
    window.clearTimeout(timer.current);
    timer.current = 0;
    queue.current = [];
    setFollowing(false);
    if (back) setAt(0);
  }, []);
  const pump = useCallback(() => {
    const x = queue.current.shift();
    if (x === undefined) { stop(true); return; }
    setAt(x);
    timer.current = window.setTimeout(pump, 1700);
  }, [stop]);
  const last = useRef(s);
  useEffect(() => {
    const a = last.current;
    last.current = s;
    if (a === s || viewer === null || !follow || t.still || s.turn !== a.turn + 1 || a.active === viewer) return;
    const showing = timer.current !== 0;
    if (!showing && (at !== 0 || mode.k !== 'idle' || panel)) return; // you're busy looking at something
    queue.current.push(order.indexOf(a.active));
    setFollowing(true);
    if (!showing) pump();
  }, [s]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (t.still && timer.current) stop(true); }, [t.still, stop]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const touch = useCallback(() => { if (timer.current) stop(false); }, [stop]);
  const storyKey = (p: number) => `${s.turn}:${p}`;
  useEffect(() => { if (!home) setSeen((x) => (x.includes(`|${storyKey(pid)}|`) ? x : `${x.slice(-400)}|${storyKey(pid)}|`)); }, [pid, home, s.turn]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- your move ----
  const pickCard = (card: string) => { setPanel(null); setAt(0); setMode({ k: 'card', card }); };
  const placeAt = (slot: number) => {
    if (viewer === null || (mode.k !== 'card' && mode.k !== 'pay')) return;
    if (mode.k === 'pay' && mode.slot === slot) { confirm(); return; }
    const pay = autoPay(s, viewer, mode.card, slot);
    if (pay) setMode({ k: 'pay', card: mode.card, slot, pay });
  };
  const payOk = mode.k === 'pay' && ((c) => mode.pay.cards.length === (c.cards ?? 0) && mode.pay.eggs.length === (c.eggs ?? 0) && mode.pay.fry.length === (c.fry ?? 0))(FISH[mode.card].cost);
  const confirm = () => { if (mode.k === 'pay' && payOk && idle) { act({ t: 'release', card: mode.card, slot: mode.slot, pay: mode.pay }); setMode({ k: 'idle' }); } };
  const swap = <T,>(xs: T[], x: T, max: number) => (xs.includes(x) ? xs.filter((y) => y !== x) : xs.length < max ? [...xs, x] : [...xs.slice(1), x]);
  const answer = (choice: number | null) => { setMoveFrom(null); act({ t: 'answer', choice }); };

  const tapSlot = (owner: number, i: number) => {
    const p = s.players[owner], x = top(p.ocean[i]);
    if (owner === viewer) {
      if (pr && pr.kind === 'move') {
        const from = pr.options.filter((o) => o.move!.from === i);
        if (moveFrom && i !== moveFrom.slot) {
          const k = pr.options.findIndex((o) => o.move!.from === moveFrom.slot && o.move!.what === moveFrom.what && o.move!.to === i);
          if (k >= 0) { answer(k); return; }
        }
        if (moveFrom?.slot === i) setMoveFrom(null);
        else if (from.length) setMoveFrom({ slot: i, what: from.some((o) => o.move!.what === 'fry') ? 'fry' : 'school' });
        return;
      }
      if (pr) { const k = pr.options.findIndex((o) => o.slot === i); if (k >= 0) answer(k); return; }
      if (mode.k === 'pay') {
        const c = FISH[mode.card].cost;
        if (i !== mode.slot && c.eggs && p.ocean[i].egg && !legalSlots(p, mode.card).includes(i)) { setMode({ ...mode, pay: { ...mode.pay, eggs: swap(mode.pay.eggs, i, c.eggs) } }); return; }
      }
      if ((mode.k === 'card' || mode.k === 'pay') && idle && canAfford(p, mode.card) && legalSlots(p, mode.card).includes(i)) { placeAt(i); return; }
      if (mode.k === 'dive') { setMode({ k: 'dive', col: i % 3 }); return; }
    }
    if (x) setMode((m) => (m.k === 'look' && m.slot === i && m.pid === owner ? { k: 'idle' } : { k: 'look', card: x, pid: owner, slot: i }));
    else setMode({ k: 'idle' });
  };

  // ---- what to light on an ocean ----
  const marks = useMemo(() => new Map(order.map((x) => [x, marksFor(s, story, snap, x, viewer)])), [s, story, snap, order, viewer]);
  const lookOf = (owner: number): { deco: Map<number, SlotDeco>; mode: 'pick' | 'dive' | null; path: number | null } => {
    const deco = new Map<number, SlotDeco>(), p = s.players[owner];
    if (owner === viewer) {
      if (pr) {
        const joins = (i: number, fry: boolean) => (fry && p.ocean[i].fry === 2 && !p.ocean[i].school ? <><Ico n="school" size={15} /> school!</> : undefined);
        for (const o of pr.options) {
          if (o.slot !== undefined) deco.set(o.slot, { cls: 'lit', tag: joins(o.slot, pr.kind === 'fry' || pr.kind === 'hatch') });
          else if (o.move && !moveFrom) deco.set(o.move.from, { cls: 'lit' });
          else if (o.move && o.move.from === moveFrom!.slot && o.move.what === moveFrom!.what) deco.set(o.move.to, { cls: 'lit', tag: joins(o.move.to, o.move.what === 'fry') });
        }
        if (moveFrom) deco.set(moveFrom.slot, { cls: 'target', tag: `${moveFrom.what} moving` });
        if (pr.kind !== 'recover' && pr.kind !== 'cycle') return { deco, mode: 'pick', path: null };
      }
      if (mode.k === 'dive') return { deco, mode: 'dive', path: mode.col };
      if (mode.k === 'card' || mode.k === 'pay') {
        const can = idle && canAfford(p, mode.card);
        for (const i of legalSlots(p, mode.card)) {
          const eats = top(p.ocean[i]), gain = goalGain(s, owner, mode.card, i);
          deco.set(i, { cls: can ? 'lit' : 'maybe', tag: eats || gain > 0 ? <>{eats && <><Ico n="eat" size={14} /> eats</>}{gain > 0 && <><Ico n="flag" size={14} />+{gain}</>}</> : undefined });
        }
        if (mode.k === 'pay') {
          for (const i of mode.pay.eggs) deco.set(i, { cls: 'spend', tag: <><Ico n="egg" size={14} /> pays</> });
          for (const i of mode.pay.fry) deco.set(i, { cls: 'spend', tag: <><Ico n="fry" size={14} /> pays</> });
          deco.set(mode.slot, { cls: 'target', ghost: mode.card, tag: 'Tap to release' });
        }
        return { deco, mode: 'pick', path: null };
      }
    }
    const turns = story.turns.filter((x) => x.pid === owner), dove = turns.length ? turns[turns.length - 1].head : null;
    for (const [i, ks] of marks.get(owner) ?? []) {
      const word = ks.has('ate') ? `new, ate ${p.ocean[i].fish.length - 1}` : ks.has('new') ? 'new' : null;
      deco.set(i, { cls: `fresh ${word ? 'arrived' : ''}`, tag: <>{word}{(['egg', 'hatch', 'fry', 'school'] as const).filter((k) => ks.has(k)).map((k) => <Ico key={k} n={k === 'hatch' ? 'fry' : k} size={14} />)}</> });
    }
    if (mode.k === 'look' && mode.pid === owner && mode.slot !== undefined) deco.set(mode.slot, { ...deco.get(mode.slot), cls: `${deco.get(mode.slot)?.cls ?? ''} looking` });
    return { deco, mode: null, path: owner !== viewer && dove?.t === 'dive' ? dove.col : null };
  };

  const goalLead = g ? Math.max(...s.players.map((p) => goalPoints(p, g))) : 0;
  const status = over ? 'Game over' : d === viewer && t.solo ? 'Your turn' : `${s.players[d].name}’s turn`;

  return (
    <div className="fp" data-tide={s.tide} data-many={n > 3 || undefined} style={{ ['--n' as string]: n }}>
      <p className="sr-only" role="status" aria-live="polite">{status}</p>
      <nav className="fp-rail" aria-label="Players">
        <button type="button" className={`fp-goal ${panel === 'compare' ? 'on' : ''}`} aria-pressed={panel === 'compare'} onClick={() => { touch(); setPanel(panel === 'compare' ? null : 'compare'); }} aria-label={`Tide ${s.tide} of ${TIDES}. Compare everyone and see the goal`}>
          <GoalMedal id={g ?? 'final'} size={38} /><span>Tide {s.tide}/{TIDES}</span>
        </button>
        {order.map((x, k) => {
          const p = s.players[x], v = g ? goalPoints(p, g) : 0, turn = !over && x === d;
          return (
            <button key={x} type="button" className={`fp-seat ${k === at ? 'on' : ''} ${turn ? 'turn' : ''}`} data-seat={x} style={{ ['--pc' as string]: p.color }} aria-pressed={k === at}
              onClick={() => { touch(); setPanel(null); go(k); }}
              aria-label={`${who(x)}: ${score(s, x).total} points, ${p.divers} divers left, ${p.hand.length} cards${g ? `, ${v} on the goal${v === goalLead && v > 0 ? ', leading it' : ''}` : ''}${turn ? ', deciding now' : ''}${p.forfeited ? ', forfeited' : ''}`}>
              <span className="fp-seat-name"><i />{who(x)}</span>
              <span className="fp-seat-pts"><b>{score(s, x).total}</b>{g && <span className={`fp-flag ${v === goalLead && v > 0 ? 'lead' : ''}`}><Ico n="flag" size={12} />{v}</span>}</span>
              <span className="fp-seat-has">{n > 3 ? <span><Ico n="diver" size={13} />{p.divers}</span> : <span className="fp-pips" aria-hidden="true">{Array.from({ length: DIVERS }, (_, j) => <i key={j} className={j < p.divers ? 'on' : ''} />)}</span>}<span><Ico n="card" size={13} />{p.hand.length}</span></span>
            </button>
          );
        })}
        <button type="button" className="fp-menu-btn" onClick={() => { touch(); setPanel('menu'); }} aria-label="Menu, log and rules"><Ico n="menu" size={22} /></button>
      </nav>

      <Ring n={n} at={at} onAt={go} onTouch={touch} render={(k) => {
        const x = order[k], p = s.players[x], look = lookOf(x), mine = x === viewer;
        const acting = mine && (pr || mode.k !== 'idle') || (mode.k === 'look' && mode.pid === x);
        return (
          <section className="fp-pane" aria-label={mine && t.solo ? 'Your ocean' : `${p.name}’s ocean`} data-play={(following && k === at) || undefined}>
            <div className="fp-past">{mine ? <Since s={s} story={story} snap={snap} order={order} who={who} status={status} seen={(q) => seen.includes(`|${storyKey(q)}|`)} go={(q) => { touch(); go(q); }} undo={t.undo} viewer={viewer} /> : <Told s={s} story={story} snap={snap} pid={x} viewer={viewer} />}</div>
            <Sea p={p} name={p.name} deco={look.deco} mode={look.mode} path={look.path} onSlot={(i) => tapSlot(x, i)} />
            {acting ? <div className="fp-act">{panelFor(x)}</div> : (
              <>
                <Beds p={p} whose={mine && t.solo ? 'you' : p.name} onDive={mine && idle ? (col) => setMode({ k: 'dive', col }) : undefined} />
                <div className="fp-dock">
                  <button type="button" className="fp-hand-btn" onClick={() => { touch(); setPanel('hand'); }} aria-label={`Open ${mine && t.solo ? 'your' : `${p.name}’s`} hand, ${p.hand.length} cards`}><Ico n="up" size={16} /><b>{p.hand.length}</b><span>card{p.hand.length === 1 ? '' : 's'}</span></button>
                  <div className="fp-minis" data-scrolls>
                    {readyFirst(p).map(({ id }) => <MiniCard key={id} p={p} id={id} onTap={() => (mine ? pickCard(id) : setMode({ k: 'look', card: id, pid: x }))} />)}
                    {!p.hand.length && <p>No cards in hand.</p>}
                  </div>
                  {mine && over && t.results ? <button type="button" className="fp-btn gold" onClick={t.results}>Scores</button>
                    : !mine && viewer !== null && <button type="button" className="fp-btn back" onClick={() => { stop(true); }}>{following ? 'Skip' : myTurn ? 'My turn' : 'My ocean'}</button>}
                </div>
              </>
            )}
          </section>
        );
      }} />

      {!t.undo && <div className="fp-next" data-away={at !== 0 || undefined}>{t.next}</div>}
      {t.error && <div className="fp-error" role="alert"><span>{t.error}</span><button type="button" className="fp-x" onClick={t.clearError} aria-label="Dismiss"><Ico n="x" size={18} /></button></div>}
      {panel === 'compare' && <Compare s={s} order={order} viewer={viewer} who={who} look={(x) => { setPanel(null); go(order.indexOf(x)); }} close={() => setPanel(null)} />}
      {panel === 'hand' && <HandSheet p={s.players[pid]} title={home && t.solo ? 'Your hand' : `${s.players[pid].name}’s hand`} canRelease={home && idle} release={pickCard} inspect={t.inspect} pile={() => setPanel('pile')} onClose={() => setPanel(null)} />}
      {panel === 'pile' && <Sheet title={home && t.solo ? 'Your discard pile' : `${s.players[pid].name}’s discard pile`} onClose={() => setPanel('hand')}><div className="fp-pile">{[...s.players[pid].discard].reverse().map((c, i) => <button key={`${c}-${i}`} type="button" className="fp-pile-card" onClick={() => t.inspect(c)}><span style={homeWater(c)}><FishArt id={c} size="mini" /></span>{FISH[c].name}</button>)}</div></Sheet>}
      {panel === 'log' && <Sheet title="Game log" onClose={() => setPanel(null)}><ol className="fp-log">{[...s.log].reverse().slice(0, 120).map((e, i) => <li key={s.log.length - i} className={e.pid === null ? 'sys' : ''} style={e.pid !== null ? { ['--pc' as string]: s.players[e.pid].color } : undefined}>{e.text}</li>)}</ol></Sheet>}
      {panel === 'menu' && (
        <Sheet title="Fathom" onClose={() => setPanel(null)}>
          <div className="fp-menu" onClick={(e) => { if ((e.target as HTMLElement).closest('button')) setPanel((x) => (x === 'menu' ? null : x)); }}>
            {t.undo && <button type="button" className="fp-btn" disabled={!t.undo.can} onClick={t.undo.go}>Undo last step</button>}
            <button type="button" className="fp-btn" onClick={() => setTimeout(() => setPanel('log'))}>Game log</button>
            {t.menu}
            <label className="fp-check">Show each player’s move as it happens<input type="checkbox" checked={follow} onChange={(e) => { setFollow(e.target.checked); try { localStorage.setItem(FOLLOW, e.target.checked ? 'on' : 'off'); } catch { /* fine */ } }} /></label>
          </div>
        </Sheet>
      )}
    </div>
  );

  // ---------------------------------------------------------------- the panel under the ocean while something is in hand
  function panelFor(owner: number): React.ReactNode {
    const p = s.players[owner];
    const back = (label = 'Back') => <button type="button" className="fp-btn" onClick={() => setMode((m) => (m.k === 'pay' ? { k: 'card', card: m.card } : { k: 'idle' }))}>{label}</button>;
    if (owner === viewer && pr) {
      const then = s.queue.length + (pr.left > 0 ? 1 : 0), kinds = moveFrom ? new Set(pr.options.filter((o) => o.move?.from === moveFrom.slot).map((o) => o.move!.what)) : null;
      const cards = pr.kind === 'recover' || pr.kind === 'cycle';
      return (
        <>
          <div className="fp-info"><span className="fp-info-ico"><Ico n={PROMPT_ICO[pr.kind]} size={44} /></span><div><h3>{pr.title}</h3><span>{pr.src}</span><span className="hint">{cards ? (pr.kind === 'cycle' ? 'Tap the card to swap.' : 'Tap the card to take back.') : pr.kind === 'move' ? (moveFrom ? 'Now tap where it goes.' : 'Tap a lit fry or school.') : 'Tap a lit place.'}{then > 0 ? ` ${then} more after this.` : ''}</span></div></div>
          <div className="fp-row">
            <button type="button" className="fp-btn" onClick={() => answer(null)}>Skip</button>
            {cards && <div className="fp-minis" data-scrolls>{pr.options.map((o, i) => <MiniCard key={`${o.card}-${i}`} p={p} id={o.card!} className="ok" note={pr.kind === 'cycle' ? 'Swap this' : 'Take back'} onTap={() => answer(i)} />)}</div>}
            {kinds && kinds.size > 1 && (['fry', 'school'] as const).map((w) => <button key={w} type="button" className={`fp-btn ${moveFrom!.what === w ? 'gold' : ''}`} aria-pressed={moveFrom!.what === w} onClick={() => setMoveFrom({ slot: moveFrom!.slot, what: w })}><Ico n={w} size={18} /> Move {w}</button>)}
          </div>
        </>
      );
    }
    if (mode.k === 'dive') {
      const plan = planDive(p, mode.col);
      return (
        <>
          <div className="fp-info"><span className="fp-info-ico"><Diver color={p.color} size={60} /></span><div><h3>Dive {SITE_NAMES[mode.col]}</h3><span className="fp-sum">{GAIN_ORDER.filter((k) => plan.total[k]).map((k) => <span key={k} className="fp-gain"><Ico n={k} size={18} />{gainWords(k, plan.total[k]!)}</span>)}{!GAIN_ORDER.some((k) => plan.total[k]) && 'Nothing to collect there yet.'}</span><span className="hint">{p.divers - 1} diver{p.divers === 2 ? '' : 's'} left after this.</span></div></div>
          <div className="fp-row">{back()}<button type="button" className="fp-btn gold wide" disabled={!idle} onClick={() => { act({ t: 'dive', col: mode.col }); setMode({ k: 'idle' }); }}>Dive {SITE_NAMES[mode.col]}</button></div>
        </>
      );
    }
    if (mode.k === 'pay') {
      const c = FISH[mode.card].cost, o = releaseOutcome(s, owner, mode.card, mode.slot, mode.pay), dd = FISH[mode.card];
      return (
        <>
          <div className="fp-info"><span className="fp-info-art" style={homeWater(mode.card)}><FishArt id={mode.card} size="mini" /></span><div><h3>{dd.name}</h3>
            <span className="fp-sum"><b>{signed(o.points)} point{Math.abs(o.points) === 1 ? '' : 's'}</b>{g && o.goalAfter !== o.goalBefore && <span className="fp-gain"><Ico n="flag" size={16} />goal {o.goalBefore} to {o.goalAfter}</span>}{o.eats && <span className="fp-gain"><Ico n="eat" size={16} />{fishName(o.eats)}</span>}</span>
            <span className="hint">{placeName(mode.slot)}. {dd.play?.length ? `Then: ${dd.play.map(effectText).join(', ').replace(/^./, (x) => x.toLowerCase())}.` : c.cards || c.eggs || c.fry ? 'Tap to change what pays.' : 'Free.'}</span></div></div>
          <div className="fp-row">{back()}
            <div className="fp-minis tight" data-scrolls>
              {(c.cards ?? 0) > 0 && p.hand.filter((x) => x !== mode.card).sort((a, b) => Number(mode.pay.cards.includes(b)) - Number(mode.pay.cards.includes(a))).map((x) => <MiniCard key={x} p={p} id={x} className={mode.pay.cards.includes(x) ? 'pays' : 'kept'} note={mode.pay.cards.includes(x) ? 'Pays' : 'Keep'} onTap={() => setMode({ ...mode, pay: { ...mode.pay, cards: swap(mode.pay.cards, x, c.cards!) } })} />)}
              {(c.eggs ?? 0) > 0 && <Sources kind="egg" from={p.ocean.flatMap((x, i) => (x.egg ? [i] : []))} used={mode.pay.eggs} toggle={(i) => setMode({ ...mode, pay: { ...mode.pay, eggs: swap(mode.pay.eggs, i, c.eggs!) } })} />}
              {(c.fry ?? 0) > 0 && <Sources kind="fry" from={p.ocean.flatMap((x, i) => Array.from({ length: Math.min(x.fry, c.fry!) }, () => i))} used={mode.pay.fry} toggle={(i, on) => setMode({ ...mode, pay: { ...mode.pay, fry: on ? mode.pay.fry.filter((_, j) => j !== mode.pay.fry.indexOf(i)) : [...mode.pay.fry, i].slice(-c.fry!) } })} />}
            </div>
            <button type="button" className="fp-btn gold" disabled={!payOk || !idle} onClick={confirm}>Release</button></div>
        </>
      );
    }
    const id = mode.k === 'card' || mode.k === 'look' ? mode.card : null;
    if (!id) return null;
    const dd = fishDef(id), slot = mode.k === 'look' ? mode.slot : undefined, sl = slot !== undefined ? p.ocean[slot] : null, under = sl ? sl.fish.slice(0, -1).reverse() : [];
    const own = mode.k === 'card', ok = own && canAfford(p, id);
    return (
      <>
        <div className="fp-info"><span className="fp-info-art" style={homeWater(id)}><FishArt id={id} size="mini" />{id !== BAIT && <b>{dd.pts}</b>}<small>size {dd.len}</small></span>
          <div><h3>{id === BAIT ? 'Bait shoal' : dd.name}{!sl && <CostRow d={dd} />}</h3>
            {id === BAIT ? <span>Worth nothing itself. Any fish can eat it for a point.</span> : <><span>{livesIn(dd)}{dd.tags.length ? `. ${tagLine(dd)}` : ''}</span><Abilities d={dd} /></>}
            {sl && dd.end && <span className="hint">Scoring {endAbility(p, slot!)} so far.</span>}
            {under.length > 0 && <span className="hint">Ate {under.map(fishName).join(', ')}.</span>}
            {own && <span className="hint">{ok ? (idle ? 'Tap a lit place.' : 'Lit places are where it can live.') : `${whyNot(p, id)}.`}</span>}
          </div></div>
        <div className="fp-row">{back(own ? 'Put back' : 'Close')}
          {own ? <div className="fp-minis tight" data-scrolls>{readyFirst(p).filter((x) => x.id !== id).map((x) => <MiniCard key={x.id} p={p} id={x.id} onTap={() => pickCard(x.id)} />)}</div>
            : id !== BAIT && <button type="button" className="fp-btn wide" onClick={() => t.inspect(id)}>How this fish works</button>}
        </div>
      </>
    );
  }
}

/** Eggs or fry that can pay, by the place they'd leave. */
function Sources({ kind, from, used, toggle }: { kind: 'egg' | 'fry'; from: number[]; used: number[]; toggle: (slot: number, on: boolean) => void }) {
  const left = [...used];
  return <>{from.map((i, k) => { const j = left.indexOf(i), on = j >= 0; if (on) left.splice(j, 1); return <button key={`${kind}-${k}`} type="button" className={`fp-source ${on ? 'pays' : ''}`} aria-pressed={on} onClick={() => toggle(i, on)}><Ico n={kind} size={22} /><span>{placeName(i)}</span><small>{on ? 'Pays' : 'Keep'}</small></button>; })}</>;
}

// ---------------------------------------------------------------- the past: a line above the water
function Since({ s, story, snap, order, who, status, seen, go, undo, viewer }: { s: FState; story: Story; snap: Snapshot | null; order: number[]; who: (pid: number) => string; status: string; seen: (pid: number) => boolean; go: (k: number) => void; undo?: { can: boolean; go: () => void }; viewer: number | null }) {
  const gifts = sumGains([story.gifts]);
  return (
    <div className="fp-since">
      <span className="fp-since-label">Since your turn</span>
      <span className={`fp-now ${status === 'Your turn' || (viewer !== null && status.startsWith(s.players[viewer].name)) ? 'go' : ''}`}>{status}{Object.keys(gifts).length > 0 && <small><GainRow gains={gifts} size={13} /></small>}</span>
      {order.slice(1).map((pid, k) => {
        const ts = story.turns.filter((x) => x.pid === pid), h = ts[ts.length - 1]?.head;
        if (!h) return <span key={pid} className="fp-moved none">{s.log.length < 3 || s.phase === 'over' ? '' : 'no move yet'}</span>;
        const delta = snap ? tablePoints(s, pid) - snap.points[pid] : null;
        return (
          <button key={pid} type="button" className="fp-moved" onClick={() => go(k + 1)} aria-label={`${who(pid)} ${h.t === 'release' ? `released ${fishName(h.card)}` : `dove ${SITE_NAMES[h.col]}`}${delta !== null ? `, ${signed(delta)} points` : ''}. See it`}>
            {h.t === 'release' ? <FishArt id={h.card} size="mini" /> : <span className="fp-moved-dive"><Diver color={s.players[pid].color} size={24} /><small>{SITE_NAMES[h.col].replace('Open ', '')}</small></span>}
            {delta !== null && <b>{signed(delta)}</b>}{!seen(pid) && <i className="fp-dot" />}
          </button>
        );
      })}
      <span>{undo && <button type="button" className="fp-undo" disabled={!undo.can} onClick={undo.go} aria-label="Undo last step"><Ico n="undo" size={20} /></button>}</span>
    </div>
  );
}

function Told({ s, story, snap, pid, viewer }: { s: FState; story: Story; snap: Snapshot | null; pid: number; viewer: number | null }) {
  const ts = story.turns.filter((x) => x.pid === pid), h = ts[ts.length - 1]?.head, g = goalNow(s), p = s.players[pid];
  const delta = snap && ts.length ? tablePoints(s, pid) - snap.points[pid] : null;
  const a = g ? goalPoints(p, g) : 0, b = g && viewer !== null ? goalPoints(s.players[viewer], g) : 0;
  return (
    <div className="fp-told">
      <div>
        <p className="fp-told-what">{!h ? (decider(s) === pid && s.phase !== 'over' ? `${p.name} is deciding` : 'No move since your turn') : <>{ts.length > 1 ? `${ts.length} moves, last ` : ''}{h.t === 'release' ? <>{ts.length > 1 ? 'released' : 'Released'} <b>{fishName(h.card)}</b>{h.ate && <>, ate {fishName(h.ate)}</>}</> : <>{ts.length > 1 ? 'dove' : 'Dove'} <b>{SITE_NAMES[h.col]}</b></>} <GainRow gains={sumGains(ts)} size={15} /></>}</p>
        <p className="fp-told-so">{viewer !== null ? <>{g && <><Ico n="flag" size={13} /> {a === b ? `goal level at ${a}` : `goal ${a}, you ${b}`}, </>}{standing(s, pid, viewer)}</> : g ? `${a} on the goal` : `${score(s, pid).total} points`}</p>
      </div>
      {delta !== null && <span className="fp-told-pts">{signed(delta)}</span>}
    </div>
  );
}
