// The table: rivals along the top, your rose window in the middle, the kilns and your rack under
// your thumb. Choosing never commits: a selection lights what it could do, a bar or panel over the
// rack says exactly what it costs and brings, and only its button makes the move.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { TableProps } from '../../kit/ui/types';
import { buzz, useCount, useNoFling } from '../../kit/ui/motion';
import { COMMISSIONS } from '../engine/commissions';
import { coloursAt, decider, kilnsEmpty, lastFiring, listGlass, sayGlass, scoreOf, splitKiln, tally } from '../engine/game';
import { COLOURS, FIRINGS, GLASS, GLASS_NAME, type Colour, type Glass, type LAction, type LState } from '../engine/types';
import { JOINTS_OF, fields, glazeable, isOpen, payFor, preview, whyNot } from '../engine/window';
import { Backdrop, Kiln, OffcutsBin, Seal, Shard, Window as Rose } from './art';
import { CommissionSheet } from './Commissions';
import { bankCost } from './moves';
import { BankPanel, GlazePanel, OffcutPanel, ScorePanel } from './Panels';
import { Rack, type Badge } from './Rack';
import { RecapSheet } from './Recap';
import { Rack as Theirs, Rival } from './Rivals';
import { usePlayback } from './usePlayback';
import { missedCount, missedLine, plural, sinceLastTurn, tell, upper } from './words';

type Sel =
  | { k: 'draw'; kiln: number; colour: Glass }
  | { k: 'colour'; colour: Colour }
  | { k: 'pane'; pane: number; colour: Colour | null; clear: number | null }
  | { k: 'offcut'; at: number; glass: Glass }
  | { k: 'bank' }
  | { k: 'score' }
  | null;

/** Keeps a selection only while it still makes sense: the table moves on while you think. */
function still(sel: Sel, s: LState, me: number): Sel {
  switch (sel?.k) {
    case 'draw': return !s.choice && sel.kiln < s.kilns.length && coloursAt(s, sel.kiln).includes(sel.colour) ? sel : null;
    case 'colour': return s.choice ? null : sel;
    case 'pane': return !s.choice && isOpen(s.players[me].window, sel.pane) ? sel : null;
    case 'offcut': return s.choice?.kind === 'offcut' && s.bin[sel.at] === sel.glass ? sel : null;
    case 'bank': return !s.choice && kilnsEmpty(s) && !s.players[me].passed ? sel : null;
    default: return sel;
  }
}

/** A score that counts up. Keyed by player, so looking round the table doesn't count from one to another. */
function Count({ n }: { n: number }) { return <b>{useCount(n)}</b>; }

export function Table({ s, prev, viewer, myTurn, sending, online, pace, act }: TableProps<LState, LAction>) {
  const root = useRef<HTMLDivElement>(null), stage = useRef<HTMLElement>(null);
  useNoFling(stage);
  const over = s.phase === 'over', d = over ? -1 : decider(s);
  const home = viewer ?? 0;
  const seat = useRef(home);
  const { v, show, playing, ready, finish } = usePlayback({ s, prev, pace, seat, root });

  // people sharing a device: whoever just moved sees their glass land before the table turns to the next
  const actor = s.events.find((e) => 'pid' in e) as { pid: number } | undefined;
  const me = playing && !online && actor && actor.pid !== home && !s.players[actor.pid].cpu ? actor.pid : home;
  useLayoutEffect(() => { seat.current = me; });

  const [picked, setPicked] = useState<Sel>(null);
  const [look, setLook] = useState<number | null>(null);
  const [sheet, setSheet] = useState<{ k: 'commissions'; slot: number } | { k: 'recap' } | null>(null);
  const [note, setNote] = useState<{ text: string; n: number } | null>(null);
  // at the start of a turn, and coming back cold: say what changed until you do something
  const [news, setNews] = useState(true);
  const [at, setAt] = useState({ home, s });
  if (at.home !== home) { setAt({ home, s }); setPicked(null); setLook(null); setNote(null); setNews(true); } else if (at.s !== s) {
    setAt({ home, s });
    if (s.turn > at.s.turn && (!prev || (d === home && at.s.phase === 'play' && decider(at.s) !== home))) setNews(true);
  }
  const sel = still(picked, s, me);
  const say = useCallback((text: string) => setNote((x) => ({ text, n: (x?.n ?? 0) + 1 })), []);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(null), 4200); return () => clearTimeout(t); }, [note]);

  const choose = (next: Sel) => { setNote(null); setNews(false); setPicked(next); };
  const commit = (a: LAction) => { buzz(); choose(null); setLook(null); act(a); };

  // banking and choosing what to keep are one decision here, sent as the two moves the rules want
  const keep = useRef<Glass[] | null>(null);
  const keeping = s.choice?.kind === 'keep' && s.choice.pid === me;
  useEffect(() => {
    const glass = keep.current;
    if (!glass || !myTurn) return;
    keep.current = null;
    if (keeping) act({ t: 'keep', glass });
  }, [s, myTurn, keeping, act]);
  const bank = (glass: Glass[] | null) => {
    if (keeping) { if (glass) commit({ t: 'keep', glass }); return; }
    keep.current = glass;
    commit({ t: 'pass' });
  };

  // ---------------------------------------------------------------- what's lit

  const you = s.players[me], shown = look ?? me, p = v.players[shown], rack = v.players[me].glass;
  const active = myTurn && me === home;
  const waiting = sending ? 'Sending…' : over ? 'Game over' : d === me ? 'One moment' : `${s.players[d].name}’s turn`;
  const canPay = useMemo(() => (sel?.k === 'colour' ? glazeable(you.window, you.glass).filter((x) => x.colour === sel.colour).map((x) => x.pane) : null), [sel, you]);
  const trying = sel?.k === 'pane' && sel.colour ? { pane: sel.pane, colour: sel.colour } : null;
  const missed = useMemo(() => (viewer === null || over ? null : sinceLastTurn(s, viewer)), [s, viewer, over]);
  const glows = useMemo(() => (sel?.k === 'score' || over ? fields(p.window).map((f) => f.panes) : show.glow?.pid === shown ? [show.glow.panes] : []), [sel, over, p.window, show.glow, shown]);
  const fresh = (pid: number) => missed?.players.find((x) => x.pid === pid)?.panes ?? [];

  const badges: Partial<Record<Glass, Badge>> = {};
  if (sel?.k === 'draw') { const t = tally(splitKiln(s, sel.kiln, sel.colour).take); for (const g of GLASS) if (t[g]) badges[g] = { text: `+${t[g]}`, tone: 'gain' }; }
  if (sel?.k === 'offcut') badges[sel.glass] = { text: '+1', tone: 'gain' };
  if (sel?.k === 'pane') {
    for (const c of COLOURS) {
      const x = preview(s, me, sel.pane, c);
      badges[c] = x.ok ? { text: plural(x.points.total, 'pt'), tone: 'points' } : { text: `${x.short} short`, tone: 'short' };
    }
  }

  // ---------------------------------------------------------------- taps

  /** something must be settled before anything else: says so */
  const owed = () => {
    if (!s.choice || d !== me) return false;
    say(s.choice.kind === 'offcut' ? 'First take a shard from the offcuts.' : 'First choose what to keep.');
    return true;
  };
  const pickGlass = (kiln: number, colour: Glass) => {
    setLook(null);
    if (owed()) return;
    if (!coloursAt(s, kiln).includes(colour)) { choose(null); say('Clear glass comes with whichever colour you take from this kiln. Pick a colour.'); return; }
    choose(sel?.k === 'draw' && sel.kiln === kiln && sel.colour === colour ? null : { k: 'draw', kiln, colour });
  };
  const tapColour = (g: Glass) => {
    setLook(null);
    if (over) return;
    if (owed()) return;
    if (g === 'clear') { say('Clear stands in for any colour, but every pane needs at least one shard of its own colour.'); return; }
    if (sel?.k === 'pane') { choose({ k: 'pane', pane: sel.pane, colour: g, clear: null }); return; }
    if (sel?.k === 'colour' && sel.colour === g) { choose(null); return; }
    choose({ k: 'colour', colour: g });
    if (!you.glass[g]) say(`You have no ${GLASS_NAME[g]} glass yet. Draw some from a kiln.`);
  };
  const tapPane = (pane: number) => {
    if (over) return;
    if (owed()) return;
    const colour = sel?.k === 'colour' || sel?.k === 'pane' ? sel.colour : null;
    if (!isOpen(you.window, pane)) { say(`${whyNot(you.window, you.glass, pane, colour ?? 'amber')!}.`); return; }
    if (sel?.k === 'pane' && sel.pane === pane) { choose(null); return; }
    // with one colour that fits there's nothing to ask
    const fits = COLOURS.filter((c) => payFor(you.glass, pane, c));
    choose({ k: 'pane', pane, colour: colour ?? (fits.length === 1 ? fits[0] : null), clear: null });
  };

  // swipe the window to go round the table
  const order = s.players.map((_, i) => (me + i) % s.players.length);
  const swipe = useRef<{ x: number; y: number } | null>(null), swiped = useRef(false);
  const turnTo = (step: number) => { const pid = order[(order.indexOf(shown) + step + order.length) % order.length]; choose(null); setLook(pid === me ? null : pid); };
  const swipes = {
    onPointerDown: (e: PointerEvent) => { swipe.current = { x: e.clientX, y: e.clientY }; swiped.current = false; },
    onPointerUp: (e: PointerEvent) => {
      const from = swipe.current;
      swipe.current = null;
      if (!from) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (Math.abs(dx) > 48 && Math.abs(dx) > 1.6 * Math.abs(dy)) { swiped.current = true; turnTo(dx < 0 ? 1 : -1); }
    },
    onPointerCancel: () => { swipe.current = null; },
    onClickCapture: (e: { stopPropagation: () => void }) => { if (swiped.current) { swiped.current = false; e.stopPropagation(); } },
  };

  // ---------------------------------------------------------------- the pieces

  const empty = kilnsEmpty(s), firstPane = !you.window.some(Boolean);
  const laid = show.laid[shown];
  const bin = <button type="button" className="lt-bin" data-bin onClick={() => say(s.bin.length ? `The offcuts: ${sayGlass(s.bin)}. Empty a kiln, or finish a dull joint, and you take one.` : lastFiring(s) ? 'The offcuts bin is empty, and stays that way: this is the last firing.' : 'The offcuts bin is empty. The next firing adds some.')}><OffcutsBin glass={v.bin} label="Offcuts bin" /><span>Offcuts</span></button>;
  const offcuts = active && s.choice?.kind === 'offcut' && ready;
  const keepNow = active && keeping && ready;
  const colourWord = sel?.k === 'colour' ? GLASS_NAME[sel.colour] : '';

  const panel = look !== null ? (sel?.k === 'score' ? <ScorePanel p={s.players[look]} you={false} onClose={() => choose(null)} /> : null)
    : offcuts ? <OffcutPanel s={s} canAct={active} picked={sel?.k === 'offcut' ? sel.at : null} why={s.events.some((e) => e.k === 'draw') ? 'you emptied the kiln' : 'for a dull joint'} onPick={(n, glass) => choose({ k: 'offcut', at: n, glass })} onTake={(glass) => commit({ t: 'offcut', glass })} />
    : keepNow ? <BankPanel key={s.turn} s={s} me={me} canAct={active} sure onBank={bank} />
    : sel?.k === 'pane' ? <GlazePanel s={s} me={me} pane={sel.pane} colour={sel.colour} clear={sel.clear} setClear={(clear) => choose({ ...sel, clear })} canAct={active} waiting={waiting} onClose={() => choose(null)} onColour={(colour) => choose({ ...sel, colour, clear: null })} onGlaze={(colour, clear) => commit({ t: 'glaze', pane: sel.pane, colour, clear })} />
    : sel?.k === 'bank' ? <BankPanel key={s.turn} s={s} me={me} canAct={active} sure={false} onClose={() => choose(null)} onBank={bank} />
    : sel?.k === 'score' ? <ScorePanel p={you} you={viewer !== null} onClose={() => choose(null)} />
    : null;

  const says = note && <div className="lt-note" role="alert" key={note.n}>{note.text}</div>;
  let strip;
  if (look !== null) {
    const them = v.players[look];
    strip = (
      <>
        <div className="lt-peek" role="img" aria-label={`${them.name} holds ${sayGlass(listGlass(them.glass))}`}><small>{them.name}’s glass</small><Theirs p={them} /></div>
        <button type="button" className="kg-btn small" onClick={() => { choose(null); setLook(null); }}>{viewer === null ? 'Go back' : 'Your window'}</button>
      </>
    );
  } else if (sel?.k === 'draw') {
    const { take, leave } = splitKiln(s, sel.kiln, sel.colour), kinds = new Set(s.bin).size;
    strip = (
      <>
        <span className="lt-take" aria-hidden="true">{take.map((g, i) => <Shard key={i} glass={g} size={28} />)}</span>
        <p><strong>{upper(sayGlass(take))}</strong><small>{leave.length ? `Leaves ${sayGlass(leave)}` : !s.bin.length ? 'Empties the kiln' : kinds === 1 ? `Empties the kiln: also take 1 ${GLASS_NAME[s.bin[0]]} offcut` : 'Empties the kiln: then pick an offcut'}</small></p>
        <button type="button" className="kg-x" aria-label="Cancel" onClick={() => choose(null)}>×</button>
        <button type="button" className="kg-btn" disabled={!active} onClick={() => commit({ t: 'draw', kiln: sel.kiln, colour: sel.colour })}>{active ? 'Draw' : waiting}</button>
      </>
    );
  } else if (sel?.k === 'colour') {
    strip = (
      <>
        <p>{canPay!.length ? <><strong>{upper(colourWord)}: {plural(canPay!.length, 'pane')} lit.</strong> Tap one to see what it brings.</> : <><strong>No pane to glaze in {colourWord} yet.</strong> {you.glass[sel.colour] ? 'The ones you can reach take more shards.' : 'Draw some from a kiln.'}</>}</p>
        <button type="button" className="kg-x" aria-label="Cancel" onClick={() => choose(null)}>×</button>
      </>
    );
  } else {
    const story = tell(s, viewer), back = news && active && !!missed && !empty && (!prev || missedCount(missed) > 1);
    const cost = active && empty ? bankCost(s, me) : null;
    strip = (
      <>
        <p role="status">{back ? <><strong>{missed!.opening ? 'So far:' : 'Since your last turn:'}</strong> {missedLine(s, missed!)}.</>
          : active && empty && !s.choice ? <><strong>The kilns are out.</strong> {glazeable(you.window, you.glass).length ? 'Glaze a pane, or bank your fires.' : 'Bank your fires.'}</>
          : active && firstPane && !s.choice ? <><strong>{COLOURS.some((c) => you.glass[c]) ? 'Tap glass in a kiln, or a colour on your rack.' : 'Tap some glass in a kiln to draw it.'}</strong></>
          : over ? 'The feast day is here. Tap a window to look at it, or a score to see where it came from.'
          : story}</p>
        {cost && !s.choice && <button type="button" className="kg-btn lt-bank" onClick={() => choose({ k: 'bank' })}>Bank{cost.crack ? <small>{cost.crack} crack</small> : null}</button>}
        {missed && <button type="button" className="kg-btn ghost small" onClick={() => { setNews(false); setSheet({ k: 'recap' }); }}>Recap</button>}
      </>
    );
  }

  const n = s.kilns.length;
  return (
    <div className="lt" ref={root} data-kilns={n} onPointerDownCapture={finish}>
      <Backdrop />
      <div className="lt-rivals" data-n={s.players.length - 1}>
        {order.slice(1).map((pid) => (
          <Rival key={pid} p={v.players[pid]} active={d === pid} looking={look === pid} fresh={fresh(pid)} first={s.first === pid} over={over}
            floats={show.floats.filter((f) => f.pid === pid && shown !== pid)} onLook={() => { choose(null); setLook(look === pid ? null : pid); }} />
        ))}
      </div>

      <section ref={stage} className="lt-stage" data-theirs={look !== null || undefined} style={{ ['--pc' as string]: p.color } as CSSProperties} {...swipes} aria-label={look === null ? 'Your window' : `${p.name}’s window`}>
        <div className="lt-hero" data-pid={shown} key={shown}>
          <Rose
            panes={p.window} fresh={laid ? [laid.pane] : undefined} ignite={laid?.joints} fields={glows}
            selectable={look === null && canPay ? canPay : undefined} preview={look === null ? trying : null}
            outline={look !== null ? fresh(shown) : sel?.k === 'pane' && !trying ? [sel.pane] : undefined}
            highlight={look === null && sel?.k === 'pane' && !trying ? JOINTS_OF[sel.pane] : undefined}
            onPane={look === null && !over ? tapPane : undefined} label={look === null ? 'Your rose window' : `${p.name}’s rose window`} />
          <div className="lt-floats" aria-hidden="true">{show.floats.filter((f) => f.pid === shown).map((f) => <span key={f.id} className="lt-float" data-tone={f.tone} style={{ left: `${f.x}%`, top: `${f.y}%` }}>{f.text}</span>)}</div>
        </div>
        {v.commissions.length > 0 && (
          <div className="lt-seals">
            {v.commissions.map((c, i) => {
              const def = COMMISSIONS[c.id], met = c.doneBy.includes(shown), far = Math.min(def.need, def.progress(p.window));
              return (
                <button key={c.id} type="button" data-seal={i} onClick={() => setSheet({ k: 'commissions', slot: i })} aria-label={`Commission: ${def.name}, ${met ? 'met' : `${far} of ${def.need}`}`}>
                  <Seal id={c.id} size={46} lit={met} />
                  <span className="lt-far" data-met={met || undefined}>{met ? `+${def.points[c.doneBy[0] === shown ? 0 : 1]}` : `${far}/${def.need}`}</span>
                  {c.doneBy.some((x) => x !== shown) && <span className="lt-by" aria-hidden="true">{c.doneBy.filter((x) => x !== shown).map((x) => <i key={x} style={{ ['--pc' as string]: s.players[x].color }} />)}</span>}
                </button>
              );
            })}
          </div>
        )}
        <button type="button" className="lt-score" aria-expanded={sel?.k === 'score'} onClick={() => choose(sel?.k === 'score' ? null : { k: 'score' })} aria-label={`${look === null && viewer !== null ? 'Your' : `${p.name}’s`} score: ${scoreOf(p)}. See where it comes from`}>
          <span><i aria-hidden="true" />{look === null && viewer !== null && s.players.filter((x) => !x.cpu).length < 2 ? 'You' : p.name}</span><Count key={shown} n={scoreOf(p)} />
        </button>
        {n > 5 && bin}
        {show.firing && <div className="lt-banner" aria-hidden="true" key={show.firing}><span>{show.firing === FIRINGS ? 'The last firing' : `Firing ${show.firing}`}</span></div>}
        {panel && says}
      </section>

      <div className="lt-bench">
        <div className="lt-kilns" role="group" aria-label="Kilns">
          {v.kilns.map((k, i) => (
            <div key={i} data-kiln={i} data-filling={show.firing ? '' : undefined} onClick={() => { if (!s.kilns[i].length && !over) say(`Kiln ${i + 1} is empty${lastFiring(s) ? '.' : ' until the next firing.'}`); }}>
              <Kiln glass={k} label={`Kiln ${i + 1}`} picked={sel?.k === 'draw' && sel.kiln === i ? sel.colour : null} onPick={(g) => pickGlass(i, g)}
                pickLabel={(g, count, clear) => (g === 'clear' && k.some((x) => x !== 'clear') ? `Clear, ${count}: comes with any colour here` : `Kiln ${i + 1}: ${count} ${GLASS_NAME[g]}${clear && g !== 'clear' ? ` and ${clear} clear` : ''}`)} />
            </div>
          ))}
          {n <= 5 && bin}
        </div>
        <div className="lt-strip" data-mine={active || undefined}>{strip}</div>
        {panel}
        {!panel && says}
      </div>

      <Rack glass={rack} name={`${you.name}’s`} on={sel?.k === 'colour' || sel?.k === 'pane' ? sel.colour : null} badges={badges} onPick={tapColour}
        dim={sel?.k === 'pane' ? (g) => g !== 'clear' && !payFor(you.glass, sel.pane, g as Colour) : undefined} />

      {sheet?.k === 'commissions' && <CommissionSheet s={s} me={me} tapped={sheet.slot} onClose={() => setSheet(null)} />}
      {sheet?.k === 'recap' && missed && <RecapSheet s={s} missed={missed} onClose={() => setSheet(null)} />}
    </div>
  );
}

