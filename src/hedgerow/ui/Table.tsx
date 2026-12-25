// The table: one hedge in front of you, everyone else a tap away. This file holds what you're looking
// at and what a tap means; the pieces live in Hedge, Dock, Panels and Sheets.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { TableProps } from '../../kit/ui/types';
import { buzz } from '../../kit/ui/motion';
import { autoPay, mustDiscard, plainName, previewLure, SEASON_NAMES, spacesFor, TALLIES, whyNot, type HAction, type HEvent, type Hour, type HState, type Purse } from '../engine';
import { AwayIcon, Bird, CardBack, ForageIcon, HourIcon, seasonOf, StoredIcon, TallyBadge } from './art';
import { Chip, css, Note } from './Bits';
import { Dock, SeasonStrip } from './Dock';
import { freshLinks, hungry, latest, layout, ordinal, panelRoom, payments, sinceYou, singers, suggestGain, suggestGive, suggestStore } from './facts';
import { Frost } from './Frost';
import { Stage, type Picks, type Seats } from './Hedge';
import { ChoicePanel, DiscardPanel, EndPanel, HourPanel, LurePanel, PlantPanel, RecapPanel, RivalPanel, type Draft } from './Panels';
import { Sheets, type SheetView } from './Sheets';
import { useMotion } from './useMotion';

/** What's being thought about. Nothing here has happened yet. */
type Mode =
  | { k: 'hour'; hour: Hour }
  | { k: 'lure'; card: string; at: number | null; pay: Purse | null; wrong: string | null }
  | { k: 'plant'; station: number }
  | { k: 'recap' }
  | null;

/** A starting answer for a choice, for the player to change or accept. */
function draftFor(s: HState): Draft {
  const c = s.choice, none: Draft = { at: null, mix: {} };
  if (!c) return none;
  const p = s.players[c.pid];
  if (c.pick) return { at: null, mix: suggestGain(p, c.pick.of, c.pick.n) };
  if (c.kind === 'store') return { ...none, at: suggestStore(p, c.options) };
  if (c.kind === 'swap') return { ...none, at: suggestGive(p, c.gets && (Object.keys(c.gets)[0] as keyof Purse), c.options) };
  return none;
}

type Tally = Extract<HEvent, { e: 'tally' }>;

export function Table({ s, prev, viewer, myTurn, sending, pace, act }: TableProps<HState, HAction>) {
  const root = useRef<HTMLDivElement>(null), dock = useRef<HTMLDivElement>(null), over = s.phase === 'over';
  const me = viewer === null ? null : s.players[viewer], n = s.players.length, people = s.players.filter((p) => !p.cpu).length;
  const missed = useMemo(() => (viewer === null || over ? [] : sinceYou(s, viewer).filter((m) => m.pid !== viewer)), [s, viewer, over]);
  const news = missed.some((m) => m.kind !== 'note') && s.log.some((x) => x.pid === viewer);

  const [mode, setMode] = useState<Mode>(() => (news ? { k: 'recap' } : null));
  const [sheet, setSheet] = useState<SheetView | null>(null);
  const [draft, setDraft] = useState<Draft>(() => draftFor(s));
  const [look, setLook] = useState<{ pid: number; from: number }>({ pid: viewer ?? s.active, from: 0 });
  const [banner, setBanner] = useState<{ turn: number; tally: Tally } | null>(null);
  const [bin, setBin] = useState<string[]>([]);

  // ---------------------------------------------------------------- when the state or the holder changes
  const [was, setWas] = useState({ s, viewer });
  if (was.s !== s || was.viewer !== viewer) {
    setWas({ s, viewer });
    setDraft(draftFor(s));
    if (was.viewer !== viewer) {
      // someone else is holding the device: nothing of the last player's stays up
      setSheet(null); setBin([]); setLook({ pid: viewer ?? s.active, from: 0 });
      setMode(news && people > 1 ? { k: 'recap' } : null);
    } else {
      const acted = was.s.turn !== s.turn;
      if (acted && was.s.active === viewer) { setMode(null); setSheet(null); }
      else if (acted && !prev && news && s.turn > was.s.turn + 2) { setMode({ k: 'recap' }); setSheet(null); }
      else if (mode?.k === 'recap' && !news) setMode(null);
      if (s.choice && s.choice.pid === viewer && look.pid !== viewer) setLook({ pid: viewer!, from: 0 });
      if (s.turn < was.s.turn) setBin([]);
    }
    const tally = prev ? s.events.find((e): e is Tally => e.e === 'tally') : undefined;
    if (tally) setBanner({ turn: s.turn, tally });
  }
  useLayoutEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 3600);
    return () => clearTimeout(t);
  }, [banner]);

  const discards = myTurn ? mustDiscard(s) : 0;
  // several cards let go at once are still one move each
  const sent = useRef(-1);
  useLayoutEffect(() => {
    if (!bin.length || !discards || sent.current === s.turn) return;
    sent.current = s.turn;
    const card = bin.find((id) => me?.hand.includes(id));
    if (card) act({ t: 'discard', card });
  }, [bin, discards, s.turn, me, act]);

  // ---------------------------------------------------------------- what's on the stage
  const shown = s.players[look.pid] ?? s.players[0], mine = !!me && shown.id === me.id, season = seasonOf(s.round);
  useMotion(root, s, prev, viewer, shown.id, pace);
  const goTo = (pid: number) => setLook((o) => (o.pid === pid ? o : { pid, from: Math.sign(((pid - o.pid + n + Math.floor(n / 2)) % n) - Math.floor(n / 2)) || 1 }));
  const open = (pid: number) => { goTo(pid); if (pid !== viewer) setMode(null); };
  const home = () => { if (viewer !== null) goTo(viewer); };

  const choosing = myTurn && mine && s.choice?.pid === viewer ? s.choice : null;
  const wait = myTurn ? (s.choice || discards ? 'Finish this first' : null) : over ? 'The year is over' : sending ? 'Sending your last move…' : `It’s ${s.players[s.active].name}’s turn. You can look ahead.`;
  const lure = mode?.k === 'lure' && me && mine && !choosing && me.hand.includes(mode.card) ? mode : null;
  const made = useMemo(() => (lure && me ? new Map(spacesFor(me, lure.card).map((i) => [i, previewLure(s, me.id, lure.card, i)])) : null), [s, me, lure?.card]); // eslint-disable-line react-hooks/exhaustive-deps
  const seats: Seats | null = lure && made ? { card: lure.card, at: lure.at, made } : null;
  const picks: Picks | null = choosing && (choosing.kind === 'store' || choosing.kind === 'copy') ? { kind: choosing.kind, spaces: new Set(choosing.options.map((o) => o.space!)), at: draft.at === null ? null : choosing.options[draft.at]?.space ?? null } : null;
  const songs = mode?.k === 'hour' && me && mine && !choosing ? new Map(singers(me, mode.hour).map((x) => [x.space, x.times])) : undefined;
  const starving = useMemo(() => new Set(s.round >= 3 ? hungry(s, shown) : []), [s, shown]);
  const fresh = useMemo(() => (prev ? freshLinks(s.events, shown.id) : new Set<string>()), [s, prev, shown.id]);

  // ---------------------------------------------------------------- what a tap means
  const beginLure = (card: string) => { setSheet(null); home(); setMode({ k: 'lure', card, at: null, pay: me && autoPay(me, card), wrong: null }); };
  const tapSpace = (space: number) => {
    if (picks) {
      const at = choosing!.options.findIndex((o) => o.space === space);
      if (at >= 0) { buzz(8); setDraft({ ...draft, at }); return; }
    } else if (lure && me) {
      const wrong = made?.has(space) ? null : whyNot(me, lure.card, space);
      if (!wrong || !shown.hedge[space]) { if (!wrong) buzz(8); setMode({ ...lure, at: wrong ? null : space, wrong }); return; }
    }
    if (shown.hedge[space]) setSheet({ k: 'bird', pid: shown.id, space });
  };
  const call = (hour: Hour) => { buzz(); setMode(null); act({ t: 'call', hour }); };
  const read = (card: string) => setSheet({ k: 'read', card, from: 'table' });

  // ---------------------------------------------------------------- the panel over the dock
  // it rises from the foot; the row with your forage rides on top of it, and the hedge moves up clear of both
  const [panel, setPanel] = useState<HTMLElement | null>(null), [rise, setRise] = useState({ row: 0, cover: 0, max: 0 });
  useLayoutEffect(() => {
    const d = dock.current;
    const measure = () => {
      const free = d ? d.offsetHeight - (d.querySelector<HTMLElement>('.hg-row')?.offsetHeight ?? 0) : 0;
      const row = panel && d ? Math.max(0, panel.offsetHeight - free) : 0, cover = d && d.offsetLeft > 40 ? 0 : row;
      const stage = root.current?.querySelector('.hg-stage'), max = stage && d && d.offsetLeft <= 40 ? panelRoom(layout(stage.clientWidth, stage.clientHeight), free) : 0;
      setRise((o) => (o.row === row && o.cover === cover && o.max === max ? o : { row, cover, max }));
    };
    measure();
    if (!panel || !d) return;
    const ro = new ResizeObserver(measure);
    ro.observe(panel); ro.observe(d);
    return () => ro.disconnect();
  }, [panel]);

  const showing = over ? <EndPanel key="over" p={shown} you={mine} onBack={me && !mine ? home : undefined} panelRef={setPanel} />
    : !mine ? <RivalPanel key="rival" s={s} p={shown} back={me ? (myTurn ? 'Your turn: back to your hedge' : 'Back to your hedge') : null} onBack={home} panelRef={setPanel} />
    : choosing ? <ChoicePanel key={`choice${s.turn}`} s={s} c={choosing} draft={draft} onDraft={setDraft} onAnswer={(choice) => { buzz(); act({ t: 'answer', choice }); }} onRead={read} panelRef={setPanel} />
    : discards ? (bin.length ? null : <DiscardPanel key="discard" n={discards} onOpen={() => setSheet({ k: 'hand' })} panelRef={setPanel} />)
    : lure && me ? (
      <LurePanel key="lure" p={me} card={lure.card} at={lure.at} made={lure.at === null ? null : made?.get(lure.at) ?? null} pays={payments(me, lure.card)} pay={lure.pay} wrong={lure.wrong} wait={wait}
        onPay={(pay) => setMode({ ...lure, pay })} onClose={() => setMode(null)} onRead={() => setSheet({ k: 'read', card: lure.card, from: 'hand' })} panelRef={setPanel}
        onLure={() => { if (lure.at !== null && lure.pay) { buzz(); act({ t: 'lure', card: lure.card, space: lure.at, pay: lure.pay }); } }} />
    )
    : mode?.k === 'hour' && me ? <HourPanel key={mode.hour} s={s} p={me} hour={mode.hour} wait={wait} onClose={() => setMode(null)} onCall={() => call(mode.hour)} panelRef={setPanel} />
    : mode?.k === 'plant' ? <PlantPanel key={`plant${mode.station}`} p={shown} station={mode.station} onClose={() => setMode(null)} panelRef={setPanel} />
    : mode?.k === 'recap' && news ? <RecapPanel key="recap" s={s} moves={missed} onClose={() => setMode(null)} onRead={read} panelRef={setPanel} />
    : null;

  const flown = shown.hedge.filter((t) => t?.away);
  const last = latest(s, viewer), shows = banner && (over ? null : banner.tally);
  const rows = shows?.rows ?? [];
  return (
    <div className="hg" ref={root} data-season={season} data-hour={s.lastHour ?? 'day'} data-over={over || undefined} onPointerDownCapture={banner ? () => setBanner(null) : undefined}>
      <nav className="hg-chips" aria-label="Players" data-n={n}>
        {s.players.map((p) => <Chip key={p.id} p={p} you={p.id === viewer} active={!over && s.active === p.id} open={p.id === shown.id} onOpen={() => open(p.id)} />)}
      </nav>
      <SeasonStrip s={s} me={me} onOpen={() => setSheet({ k: 'season' })} />

      <Stage p={shown} hour={s.lastHour} season={season} slide={look.from} fresh={fresh} hungry={starving} songs={songs} seats={seats} picks={picks} asking={choosing?.space ?? null} cover={rise.cover}
        onSpace={tapSpace} onPlant={seats || picks || songs ? undefined : (station) => setMode({ k: 'plant', station })}
        onSwipe={(by) => { if (!lure && !choosing) open((shown.id + by + n) % n); }}
        top={over ? <p className="hg-says" role="status">{flown.length ? <><AwayIcon size={20} /><span>{flown.length === 1 ? `${mine ? 'Your' : `${shown.name}’s`} ${plainName(flown[0]!.id)}` : `${flown.length} of ${mine ? 'your' : `${shown.name}’s`} birds`} flew south hungry</span></> : <span>{mine ? 'All your birds' : `All ${shown.name}’s birds`} stayed the winter</span>}</p>
          : !mine ? <p className="hg-says" data-rival style={css({ '--pc': shown.color })}><i className="dot" aria-hidden="true" /><b>{shown.name}’s hedge</b></p>
          : news && myTurn && !choosing && !panel ? (
            <button type="button" className="hg-says" data-news onClick={() => setMode({ k: 'recap' })} style={css({ '--pc': s.players[missed.findLast((m) => m.pid !== null)?.pid ?? 0].color })}>
              <span><b>Since your turn</b>{missed.filter((m) => m.kind !== 'note').slice(-4).map((m, i) => (m.card ? <span key={i} className="face"><Bird id={m.card} size="small" alt="" /></span> : <HourIcon key={i} hour={m.hour!} size={20} />))}<em>See all</em></span>
            </button>
          ) : last && <p className="hg-says" role="status" style={css({ '--pc': s.players[last.pid!].color })}><i className="dot" aria-hidden="true" />{last.card ? <span className="face"><Bird id={last.card} size="small" alt="" /></span> : last.hour && <HourIcon hour={last.hour} size={20} />}<span>{last.text}</span></p>}
        over={<>
          {over && !s.endedBy && <Frost />}
          <div className="hg-fx" aria-hidden="true" />
          {shows && (
            <div className="hg-tally" role="status" key={banner.turn}>
              <TallyBadge id={shows.tally} size={64} label="" />
              <h3>{SEASON_NAMES[shows.round - 1]}’s tally</h3><p>{TALLIES[shows.tally].text}</p>
              <ol>{rows.map((r) => <li key={r.pid} style={css({ '--pc': s.players[r.pid].color })} data-you={r.pid === viewer || undefined}><i className="dot" aria-hidden="true" /><span>{r.pid === viewer ? 'You' : s.players[r.pid].name}</span><small>{r.place ? `${ordinal(r.place)}, ${r.value}` : 'none'}</small><b>+{r.points}</b></li>)}</ol>
              {s.round > shows.round && <p className="next">{SEASON_NAMES[s.round - 1]} begins{s.tallies[s.round - 1] ? `: ${TALLIES[s.tallies[s.round - 1]].text.toLowerCase()} scores next` : s.options.gentle ? '' : ': feed your birds by its end'}</p>}
            </div>
          )}
        </>} />

      <div className="hg-dock" ref={dock} data-panel={panel ? '' : undefined} style={css({ '--rise': `${-rise.row}px`, ...(rise.max ? { '--room': `${rise.max}px` } : {}) })}>
        {me && <Dock s={s} me={me} live={myTurn && !s.choice} onHour={(hour) => { home(); setMode({ k: 'hour', hour }); }} onHand={(at) => setSheet({ k: 'hand', at })} onLane={() => setSheet({ k: 'lane' })} />}
        {!me && <p className="hg-watch">{s.players[s.active].name} is playing.</p>}
        {showing}
      </div>

      {sheet && <Sheets s={s} me={me} myTurn={myTurn} discards={sheet.k === 'hand' ? discards : 0} view={sheet} onView={setSheet} onLure={beginLure} onDiscard={(cards) => { setSheet(null); setBin(cards); }} />}

      <div hidden>
        {(['berry', 'seed', 'grub'] as const).map((f) => <span key={f} data-sign={f}><ForageIcon kind={f} /></span>)}
        <span data-sign="stored"><StoredIcon /></span><span data-sign="note"><Note /></span><span data-sign="back"><CardBack /></span>
      </div>
    </div>
  );
}

