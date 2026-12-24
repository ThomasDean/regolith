import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Action, GameState, Level, Payment, Premove, Prompt } from '../engine/types';
import { maxTemp } from '../engine/board';
import { Analytics } from './Analytics';
import { applyAction } from '../engine/game';
import { CARDS } from '../engine/cards';
import { inPlay } from '../engine/helpers';
import { cpuAction } from '../engine/ai/cpu';
import { premovesOf, runPremoves, setPremoves } from '../engine/premoves';
import { ensureCustom } from '../engine/custom';
import {
  activeCards, autoPay, buyCost, canPlayCard, canSP, cardActionAvailable, cardCost, checkPayment, greeneryCost, maxSpend, payLimitsForCard, score, spCost, spList, SP_NAME,
} from '../engine/queries';
import { ColoniesPanel, TurmoilPanel } from './Expansions';
import { Board } from './Board';
import { Card } from './Card';
import { CardGlyph, Coin, FxLine, TempGlyph, TileGlyph } from './Symbols';
import { SP_LINES } from './cardFx';
import { CardPicture, Crest, Pic, Token } from './Art';
import { Brand } from './Brand';
import { Dialog } from './Dialog';
import { HowToPlay } from './HowToPlay';
import { Gauges } from './Gauges';
import { MeBar, Players } from './Players';
import { Sheet } from './Sheet';
import { loadTableauView, Tableau, type TableauView } from './Tableau';
import { MAPanel } from './MA';
import { StartPicker } from './StartPicker';
import { LogPanel, useLog } from './LogPanel';
import { buildReplay, loadSeen, replayStart, saveSeen, type Replay } from './replay';
import { fmtTemp, RES_LABEL, resLabel } from './format';
import {
  actionLine, canConvertHeat, canConvertPlants, cardActionMove, cardQueued, deciderOf, passQueued, projectMove, queuePlace, SP_ART, SP_EFFECT, statusOf,
  toggleCardQueued, togglePassQueued, turnJustCame, whyNot, type Queue,
} from './turn';
import { PayControl } from './PayControl';
import { PhoneHead, PhoneTable } from './phone/PhoneTable';
import { usePhone } from './phone/usePhone';
import { isMe, SharedDevice, useWho } from './who';
import { cloudEnabled, currentCloudId, putSave, useSession } from '../cloud';
import { BannerView, CardShowcase, Confetti, diffEvents, FxContext, loadFxSetting, saveFxSetting, Toasts, type Banner, type Showcase, type Toast } from './Fx';
import type { SeatRow } from '../online/protocol';
import { regolithSaves } from './saves';
import { NextGameButton } from '../shell/NextGame';
import { ForfeitDialog, forfeitText } from '../shell/Forfeit';
import { forfeit as forfeitLocal, ranking, turnOrder } from '../engine/game';

/** What an online game gives the board: the server's view for your seat and a way to move. */
export interface OnlineLink {
  room: string;
  code: string;
  /** your seat, or -1 when watching */
  seat: number;
  host: boolean;
  version: number;
  view: GameState;
  seats: SeatRow[];
  /** seats the game is waiting on; queued: picks already in for later in turn order */
  waiting: number[];
  queued: number[];
  send: (a: Action) => Promise<void>;
  /** ask the server for the next CPU step at this version */
  advance: (version: number) => void;
  setSeat: (seat: number, kind: 'human' | Level) => Promise<void>;
  /** give up your seat for good */
  forfeit: () => Promise<void>;
  /** queue moves for your next turn */
  premove: (list: Premove[]) => Promise<void>;
}

interface Entry { s: GameState; actor: number | null }
interface Draft { base: GameState; version?: number; steps: { a: Action; s: GameState; /** made by the same tap as the step before */ linked?: boolean }[]; committing?: boolean }

export function Game({ initial, onExit, online, saveId }: { initial: GameState; onExit: () => void; online?: OnlineLink; saveId?: string }) {
  // on one device, the game so far; online, the server's latest view is the game
  const [hist, setHist] = useState<Entry[]>([{ s: initial, actor: null }]);
  /**
   * The game as the server (or this device's save) has it. Online it is read straight from the
   * server's view, never copied in afterwards: a copy lags one step behind, so confirming your turn
   * would show the old table for a moment and announce "Your turn" again.
   */
  const live = online?.view ?? hist[hist.length - 1].s;
  // the game's custom cards must be in the catalogue before anything shows them
  ensureCustom(live);
  // your turn is played as a draft first: every step can be undone until you confirm the turn,
  // except steps that reveal cards (draws), which are confirmed on their own and lock it in
  const [draft, setDraft] = useState<Draft | null>(null);
  const [risky, setRisky] = useState<Action | null>(null);
  /** what the table shows and the controls act on: your draft, or the game */
  const s = draft?.steps[draft.steps.length - 1]?.s ?? live;
  const humans = s.players.filter((p) => !p.cpu).map((p) => p.id);
  const [localViewer, setViewer] = useState<number | null>(humans.length === 1 ? humans[0] : null);
  const viewer = online ? (online.seat >= 0 ? online.seat : null) : localViewer;
  /** several people passing this device round: everyone goes by name, nobody is "you" */
  const shared = !online && humans.length > 1;
  const [error, setError] = useState<string | null>(null);
  const [cpuSpeed, setCpuSpeed] = useState(450);
  const [viewCards, setViewCards] = useState<number | null>(null);
  const [openCard, setOpenCard] = useState<string | null>(null);
  const [panel, setPanel] = useState<null | 'projects' | 'sell' | 'confirmPass'>(null);
  const [tabView, setTabView] = useState<TableauView>(loadTableauView);
  // catch-up replay: while it runs, the table shows rebuilt earlier frames and nobody can act
  const [replay, setReplay] = useState<{ r: Replay; i: number; playing: boolean } | null>(null);
  const view = replay ? replay.r.frames[replay.i] : s;
  const decider = deciderOf(s);
  const dp = s.players[decider];
  const over = s.phase === 'over';
  const myTurn = !over && !dp.cpu && viewer === decider && !replay;

  const lastOp = useRef<'act' | 'undo' | null>(null);
  const [sending, setSending] = useState(false);
  const localAct = useCallback((a: Action) => {
    lastOp.current = 'act';
    setHist((h) => {
      const cur = h[h.length - 1].s;
      try {
        const next = applyAction(cur, a);
        runPremoves(next);
        setError(null);
        return [...h.slice(-80), { s: next, actor: deciderOf(cur) }];
      } catch (e) {
        setError((e as Error).message);
        return h;
      }
    });
  }, []);
  const sendRef = useRef(online?.send);
  sendRef.current = online?.send;
  const onlineAct = useCallback((a: Action) => {
    setSending(true);
    setError(null);
    sendRef.current!(a).catch((e) => setError((e as Error).message)).finally(() => setSending(false));
  }, []);
  const rawAct = online ? onlineAct : localAct;

  // ---- drafting your turn ----
  const draftable = (cur: GameState) => viewer !== null && !replay && (cur.phase === 'action' || cur.phase === 'finalGreenery')
    && deciderOf(cur) === viewer && cur.active === viewer && !cur.players[viewer].cpu;
  const pushDraft = (a: Action, next: GameState, linked = false) => {
    lastOp.current = 'act';
    setError(null);
    setDraft((d) => ({ base: d?.base ?? live, version: d ? d.version : online?.version, steps: [...(d?.steps ?? []), { a, s: next, linked }] }));
  };
  /** Sends the draft (plus one more action) to the game for good. */
  const commit = async (extra?: Action) => {
    const steps = draft?.steps ?? [];
    const actions = [...steps.map((x) => x.a), ...(extra ? [extra] : [])];
    if (!actions.length) { setDraft(null); return; }
    if (!online) {
      const top = steps[steps.length - 1]?.s ?? live;
      let fin: GameState | null = null;
      if (extra) {
        try { fin = applyAction(top, extra); } catch (e) { setError((e as Error).message); return; }
      }
      const actor = deciderOf(draft?.base ?? live);
      if (fin) lastOp.current = 'act';
      setHist((h) => [...h, ...steps.map((x) => ({ s: x.s, actor })), ...(fin ? [{ s: fin, actor }] : [])].slice(-80));
      setDraft(null);
      return;
    }
    setDraft((d) => (d ? { ...d, committing: true } : { base: live, steps: [], committing: true }));
    setSending(true);
    setError(null);
    try {
      for (const a of actions) await sendRef.current!(a);
    } catch (e) {
      setError(`${(e as Error).message} Your turn was reloaded from the server.`);
      if (steps.length) lastOp.current = 'undo'; // back to where the turn began: nothing happened, so nothing to play out
    } finally {
      setSending(false);
      setDraft(null);
    }
  };
  const act = (a: Action) => {
    if (!draftable(s)) { rawAct(a); return; }
    let next: GameState | null = null;
    try { next = applyAction(s, a); } catch (e) {
      // online the deck is hidden from you, so a step that draws can't be tried here
      if (!online) { setError((e as Error).message); return; }
    }
    if (!next || next.reveal !== s.reveal) { setRisky(a); return; }
    pushDraft(a, next);
  };
  /** A move and the answer to the question it raises, as one tap (building on a chosen colony). */
  const actThen = (a: Action, then: (next: GameState) => Action | null) => {
    let next: GameState | null = null;
    if (draftable(s)) try { next = applyAction(s, a); } catch { /* act() reports it */ }
    if (!next || next.reveal !== s.reveal) { act(a); return; }
    pushDraft(a, next);
    const b = then(next);
    if (!b) return;
    let end: GameState | null = null;
    try { end = applyAction(next, b); } catch { /* online the deck is hidden: the question stays open */ }
    if (end && end.reveal === next.reveal) pushDraft(b, end, true);
  };
  const undoStep = () => {
    lastOp.current = 'undo';
    setDraft((d) => {
      const n = d ? d.steps.length - (d.steps[d.steps.length - 1]?.linked ? 2 : 1) : 0;
      return d && n > 0 ? { ...d, steps: d.steps.slice(0, n) } : null;
    });
  };
  // the game moved on without you (a seat change, a forfeit): drop a draft built on the old one
  const liveVersion = online?.version;
  useEffect(() => {
    if (!draft || draft.committing) return;
    if (online ? draft.version !== liveVersion : draft.base !== live) setDraft(null);
  }, [live, liveVersion, draft, online]);
  const drafting = !!draft && draft.steps.length > 0 && !draft.committing;

  // ---- premoves: moves queued for your next turn ----
  const [, bumpQueue] = useState(0);
  const setQueue = (list: Premove[]) => {
    if (viewer === null) return;
    if (online) { online.premove(list).catch((e) => setError((e as Error).message)); return; }
    // queued moves only matter once your turn comes (the strip shows while you wait), so they're
    // kept on the current state in place: a new state would restart the CPU's pending move
    try { setPremoves(live, viewer, list); } catch (e) { setError((e as Error).message); }
    bumpQueue((x) => x + 1);
  };
  const turnReady = drafting && (deciderOf(s) !== viewer || s.phase !== draft!.base.phase || s.generation !== draft!.base.generation);

  useEffect(() => { if (!online && saveId) regolithSaves.save(saveId, live); }, [live, online, saveId]);

  // cloud sync: a couple of seconds after the last change (right away when the game ends)
  const session = useSession();
  const cloudId = useMemo(() => (cloudEnabled ? saveId ?? currentCloudId() : ''), [saveId]);
  const [cloud, setCloud] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  useEffect(() => {
    if (!cloudEnabled || !session || online) return;
    const t = setTimeout(() => {
      setCloud('saving');
      putSave(cloudId, live).then(() => setCloud('saved'), () => setCloud('error'));
    }, live.phase === 'over' ? 0 : 2500);
    return () => clearTimeout(t);
  }, [live, session, cloudId, online]);

  // ---- effects: turn each state change into showcases, tile drops, toasts and banners ----
  const [fxOn, setFxOn] = useState(loadFxSetting);
  const [show, setShow] = useState<Showcase | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [fresh, setFresh] = useState<string[]>([]);
  const [pulse, setPulse] = useState<{ kind: 'temp' | 'oxy' | 'ocean'; key: number } | null>(null);
  const prevS = useRef(view);
  const fxKey = useRef(0);
  const holdRef = useRef(0);
  const pushToast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = ++fxKey.current;
    setToasts((x) => [...x.slice(-2), { ...t, id }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), t.tone === 'trophy' ? 3600 : 2600);
  }, []);
  useEffect(() => {
    const a = prevS.current;
    const s = view;
    prevS.current = s;
    // online, a view we didn't step to ourselves is news from the server: play it out like a move
    const op = lastOp.current ?? (online && s === live ? 'act' : null);
    lastOp.current = null;
    holdRef.current = 0;
    if (a === s || op !== 'act') return;
    const ev = diffEvents(a, s);
    const name = (pid: number) => (isMe(s, pid, viewer, shared) ? 'You' : s.players[pid].name);
    const tiles = ev.flatMap((e) => (e.k === 'tile' ? [e.space] : []));
    if (tiles.length) {
      setFresh(tiles);
      setTimeout(() => setFresh((f) => (f === tiles ? [] : f)), 1700);
    }
    const params = ev.filter((e) => e.k === 'param');
    if (params.length) setPulse({ kind: (params[params.length - 1] as { which: 'temp' | 'oxy' | 'ocean' }).which, key: ++fxKey.current });
    const cards = ev.filter((e) => e.k === 'card');
    // corporations are founded while you choose your own: announce those quietly
    if (cards.length && a.phase === 'setup') {
      for (const e of cards as { pid: number; card: string }[]) if (e.pid !== viewer) pushToast({ pid: e.pid, tone: 'info', text: `${s.players[e.pid].name} founded ${CARDS[e.card].name}` });
    } else if (cards.length && fxOn) {
      const c = cards[cards.length - 1] as { pid: number; card: string };
      const mine = c.pid === viewer && !s.players[c.pid].cpu;
      setShow({ key: ++fxKey.current, pid: c.pid, card: c.card, mine });
      if (!mine && cpuSpeed > 120) holdRef.current = 1300;
    }
    let bannered = false;
    for (const e of ev) {
      if (e.k === 'milestone') pushToast({ pid: e.pid, tone: 'trophy', text: `${name(e.pid)} claimed the ${e.name} milestone` });
      if (e.k === 'award') pushToast({ pid: e.pid, tone: 'trophy', text: `${name(e.pid)} funded the ${e.name} award` });
      if (e.k === 'pass' && e.pid !== viewer) pushToast({ pid: e.pid, tone: 'pass', text: `${s.players[e.pid].name} passed for this generation` });
      if (e.k === 'action' && e.pid !== viewer && !ev.some((x) => x.k === 'pass' || x.k === 'tile' || x.k === 'param')) pushToast({ pid: e.pid, tone: 'info', text: e.text });
      if (e.k === 'generation' && fxOn) {
        const mine = viewer !== null ? e.production.find((x) => x.pid === viewer) : undefined;
        const first = isMe(s, s.firstPlayer, viewer, shared) ? 'You go first' : `${s.players[s.firstPlayer].name} goes first`;
        setBanner({ key: ++fxKey.current, tone: 'gen', title: `Generation ${e.gen}`, sub: `${mine ? `You collected ${mine.mc} M€` : 'Production paid out'} · ${first}` });
        bannered = true;
        if (cpuSpeed > 120) holdRef.current = Math.max(holdRef.current, 1500);
      }
      if (e.k === 'terraformed' && fxOn) {
        setBanner({ key: ++fxKey.current, tone: 'terraformed', title: 'Mars is terraformed', sub: 'Plant your last greeneries before scoring' });
        bannered = true;
      }
    }
    // your turn: not on a shared device, where the hand-over already says who's next
    if (fxOn && !bannered && !shared && turnJustCame(a, s, viewer)) {
      setBanner({ key: ++fxKey.current, tone: 'turn', title: 'Your turn' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);
  const toggleFx = () => setFxOn((v) => { saveFxSetting(!v); if (v) setShow(null); return !v; });
  const endShow = useCallback(() => setShow(null), []);
  const endBanner = useCallback(() => setBanner(null), []);

  // CPU moves (held a little after a showcase or banner so you can see it)
  // Online, the server plays CPU seats one step at a time when asked: the host's screen asks,
  // paced like local play; everyone else asks only if the host seems to be away.
  const advanceRef = useRef(online?.advance);
  advanceRef.current = online?.advance;
  const onlineVersion = online?.version;
  const onlineHost = online?.host;
  const replaying = !!replay;
  const liveDp = live.players[deciderOf(live)];
  const holding = replaying || !!draft;
  useEffect(() => {
    const s = live, dp = liveDp, over = live.phase === 'over';
    if (over || !dp.cpu || holding) return;
    const base = s.prompt ? Math.min(250, cpuSpeed) : cpuSpeed;
    if (onlineVersion !== undefined) {
      const v = onlineVersion;
      const t = setTimeout(() => advanceRef.current!(v), base + holdRef.current + (onlineHost ? 0 : 6000));
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => rawAct(cpuAction(s, dp.cpu!)), base + holdRef.current);
    return () => clearTimeout(t);
  }, [live, liveDp, rawAct, cpuSpeed, onlineVersion, onlineHost, holding]);

  // with several humans, hide hands between them
  const needsHandoff = !online && !over && !dp.cpu && viewer !== decider && !replay && !draft;
  useEffect(() => {
    if (needsHandoff && humans.length === 1) setViewer(decider);
  }, [needsHandoff, humans.length, decider]);


  // online, corporation and research picks are made at the same time, not in turn order
  const meP = viewer !== null ? s.players[viewer] : null;
  const picking = !replay && (online
    ? !!meP && !s.prompt && !online.queued.includes(meP.id) && ((s.phase === 'setup' && !!meP.setup) || (s.phase === 'research' && !!meP.research))
    : myTurn);
  const canAct = myTurn && !sending;
  const pr = canAct ? s.prompt : null;
  const [seatsOpen, setSeatsOpen] = useState(false);
  const choosingStart = picking && !sending && s.phase === 'setup';
  const spacePrompt = pr?.kind === 'space' ? pr : null;
  const me = viewer !== null ? s.players[viewer] : null;

  // forfeit: online, your own seat; at one device, any human still playing
  const [forfeiting, setForfeiting] = useState(false);
  const [help, setHelp] = useState(false);
  const phone = usePhone();
  const hasExpansions = Object.values(s.options.expansions ?? {}).some(Boolean);
  const forfeitable = over ? [] : online
    ? (me && !me.forfeited && online.seats[me.id]?.kind === 'human' ? [{ id: me.id, name: me.name }] : [])
    : s.players.filter((p) => !p.cpu && !p.forfeited).map((p) => ({ id: p.id, name: p.name }));
  const doForfeit = async (pid: number) => {
    if (online) { await online.forfeit(); return; }
    lastOp.current = 'act';
    setHist((h) => [...h.slice(-80), { s: forfeitLocal(h[h.length - 1].s, pid), actor: null }]);
  };
  // online, your turn is done once the game stops waiting on you: offer the next game
  const turnDone = !!online && !over && online.seat >= 0 && !!me && !me.forfeited && !online.waiting.includes(online.seat) && !sending;
  const gameKey = online ? `regolith:room:${online.room}` : saveId ? `regolith:local:${saveId}` : null;

  // what this device last showed: moves made while you were away can be replayed to catch up
  const latestN = s.log[s.log.length - 1]?.n ?? -1;
  const latestRef = useRef(latestN);
  latestRef.current = latestN;
  /** log entries (by running number) made while this game wasn't on screen */
  const [missed, setMissed] = useState<{ after: number; upTo: number } | null>(() => {
    const seen = gameKey ? loadSeen(gameKey) : null;
    return seen !== null && seen < latestN ? { after: seen, upTo: latestN } : null;
  });
  useEffect(() => { if (gameKey && document.visibilityState !== 'hidden') saveSeen(gameKey, latestN); }, [gameKey, latestN]);
  useEffect(() => {
    let hiddenAt: number | null = null;
    const onVis = () => {
      if (document.visibilityState === 'hidden') hiddenAt = latestRef.current;
      else if (hiddenAt !== null) {
        const after = hiddenAt;
        hiddenAt = null;
        if (latestRef.current > after) setMissed((m) => ({ after: m ? Math.min(m.after, after) : after, upTo: latestRef.current }));
        if (gameKey) saveSeen(gameKey, latestRef.current);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [gameKey]);
  const missedFrom = missed ? s.log.findIndex((l) => (l.n ?? -1) > missed.after) : -1;
  const catchUp = missedFrom < 0 ? 0 : s.log.slice(missedFrom).filter((l) => (l.n ?? -1) <= missed!.upTo && l.pid !== null && l.pid !== viewer).length;
  const startReplay = () => {
    const from = catchUp > 0 ? Math.max(missedFrom, s.log.length - 40) : replayStart(s, viewer);
    if (from >= s.log.length) return;
    setMissed(null);
    setShow(null); setBanner(null);
    setReplay({ r: buildReplay(s, from), i: 0, playing: true });
  };
  /** back to the table as it stands, without playing the rest of the moves out again */
  const stopReplay = useCallback(() => { lastOp.current = 'undo'; setReplay(null); }, []);
  useEffect(() => {
    if (!replay || !replay.playing) return;
    const last = replay.r.frames.length - 1;
    const next = s.log[replay.r.from + replay.i];
    const pace = cpuSpeed >= 900 ? 1.3 : cpuSpeed <= 120 ? 0.6 : 1;
    const busy = next?.fx?.p?.some((e) => e.played?.length || e.corp) ? 1900 : next?.fx?.tiles ? 1300 : 900;
    const delay = replay.i >= last ? 900 : (replay.i === 0 ? 600 : 0) + (fxOn ? busy : 700) * pace;
    const t = setTimeout(() => {
      if (replay.i >= last) { stopReplay(); return; }
      lastOp.current = 'act';
      setReplay({ ...replay, i: replay.i + 1 });
    }, delay);
    return () => clearTimeout(t);
  }, [replay, s.log, cpuSpeed, fxOn, stopReplay]);
  const stepReplay = () => {
    if (!replay) return;
    if (replay.i >= replay.r.frames.length - 1) { stopReplay(); return; }
    lastOp.current = 'act';
    setReplay({ ...replay, i: replay.i + 1, playing: false });
  };
  const replayEntry = replay && replay.i > 0 ? s.log[replay.r.from + replay.i - 1] : null;

  const canPlay = canAct && s.phase === 'action' && !s.prompt && !s.pendingAction;
  const queue: Queue | undefined = me && !myTurn && !draft && !me.passed && !me.cpu && !replay ? { list: premovesOf(live, me.id), set: setQueue } : undefined;
  const waitingNote = online && me && !over && !picking && !myTurn && !replay && (s.phase === 'setup' || s.phase === 'research')
    ? `Your ${s.phase === 'setup' ? 'corporation' : 'research'} is in. It applies when your turn comes round.` : null;
  const idle = online ? 'You are watching this game.' : 'Hands stay hidden until a player takes the device.';
  const log = useLog(view, viewer);
  const status = statusOf(s, viewer, online, turnReady, shared);

  // settings and game controls: in the top bar on a desktop, in the menu on a phone
  const settings = (
    <>
      {session && cloud !== 'idle' && (
        <span className={`cloud-status ${cloud}`} role="status">
          {cloud === 'saving' ? 'Saving…' : cloud === 'saved' ? 'Saved to cloud' : 'Cloud save failed; saved on this device'}
        </span>
      )}
      <label className="fx-toggle" title="Card showcases, tile animations and banners">
        <input type="checkbox" checked={fxOn} onChange={toggleFx} /> Effects
      </label>
      <label className="speed">CPU speed
        <select value={cpuSpeed} onChange={(e) => setCpuSpeed(Number(e.target.value))}>
          <option value={900}>Slow</option>
          <option value={450}>Normal</option>
          <option value={120}>Fast</option>
        </select>
      </label>
      {online && (
        <>
          <span className="room-code" title="Friends join with this code">Game <b>{online.code}</b></span>
          {online.host && !over && <button type="button" className="btn ghost" onClick={() => setSeatsOpen(true)}>Seats</button>}
        </>
      )}
    </>
  );
  const controls = (
    <>
      <button type="button" className="btn ghost" onClick={replay ? stopReplay : startReplay} disabled={!replay && (!s.log.length || !!draft)}
        title="Watch the latest moves again on the board">{replay ? 'Stop replay' : 'Replay'}</button>
      {hasExpansions && <button type="button" className="btn ghost" onClick={() => setHelp(true)} title="How to play this game's expansions">How to play</button>}
      {forfeitable.length > 0 && <button type="button" className="btn ghost" onClick={() => setForfeiting(true)}>Forfeit</button>}
    </>
  );
  const nextGame = <NextGameButton current={gameKey} turnDone={turnDone} />;
  const head = {
    gen: s.generation, status, unread: log.unread, openLog: () => log.setOpen(true), next: nextGame,
    menu: <>{settings}{controls}<button type="button" className="btn ghost" onClick={onExit}>Leave the table</button></>,
  };

  return (
    <SharedDevice.Provider value={shared}>
    <FxContext.Provider value={fxOn}>
    <div className="game" data-fx={fxOn ? 'on' : 'off'}>
      {phone ? (choosingStart ? (
        <>
          <PhoneHead {...head} />
          {error && <div className="error" role="alert">{error}<button type="button" className="icon-btn" onClick={() => setError(null)} aria-label="Dismiss">×</button></div>}
          <StartPicker s={s} pid={online ? viewer! : decider} act={act} onHelp={hasExpansions ? () => setHelp(true) : undefined} />
        </>
      ) : (
        <PhoneTable s={s} view={view} viewer={viewer} canPlay={canPlay} canAct={canAct} act={act} actThen={actThen} spacePrompt={spacePrompt} queue={queue}
          draft={drafting ? { steps: draft!.steps.length, ready: turnReady, undo: undoStep, confirm: () => commit() } : null}
          idle={idle} note={waitingNote} error={error} clearError={() => setError(null)}
          catchUp={catchUp > 0 && !replay ? { n: catchUp, replay: startReplay, dismiss: () => setMissed(null) } : null}
          fresh={fresh} pulse={fxOn ? pulse : null} sell={() => setPanel('sell')} replaying={!!replay} head={head} />
      )) : (
        <>
        <header className="topbar">
          <Brand />
          <div className="gen">Generation <b>{s.generation}</b></div>
          <TurnOrder s={view} viewer={viewer} />
          <div className="status" role="status" aria-live="polite" style={{ ['--pc' as string]: status.color }}><span className="swatch" />{status.text}</div>
          <div className="topbar-tools">
            {settings}
            <button type="button" className="btn ghost" onClick={undoStep} disabled={!drafting} title="Undo your last step this turn (not after cards are drawn)">Undo</button>
            {controls}
            {nextGame}
            <button type="button" className="btn ghost" onClick={onExit}>Menu</button>
          </div>
        </header>

        {me && <MeBar s={view} pid={me.id} />}

        {error && <div className="error" role="alert">{error}<button type="button" className="icon-btn" onClick={() => setError(null)} aria-label="Dismiss">×</button></div>}

        {choosingStart ? <StartPicker s={s} pid={online ? viewer! : decider} act={act} onHelp={hasExpansions ? () => setHelp(true) : undefined} /> : (
        <main className="table">
          <div className="map-col">
            <Gauges s={view} />
            <div className="map-area">
              {spacePrompt && <div className="place-banner" role="status">{spacePrompt.title}: choose a highlighted space.</div>}
              <Board s={view} options={spacePrompt?.options} onPick={(id) => act({ t: 'answer', space: id })} fresh={fresh} pulse={fxOn ? pulse : null} />
            </div>
            <MAPanel s={view} viewer={viewer} canAct={canPlay} act={act} />
          </div>

          <aside className="side">
            <Players s={view} viewer={viewer} onView={setViewCards} queued={online?.queued} />
            <ColoniesPanel s={view} viewer={viewer} canAct={canPlay} act={act} />
            <TurmoilPanel s={view} viewer={viewer} canAct={canPlay} act={act} />
          </aside>

          <section className="desk">
            {me && !over && s.phase === 'action' && (
              <ActionBar s={s} pid={me.id} myTurn={canPlay} act={act} panel={panel} setPanel={setPanel}
                queue={queue} />
            )}
            {me && s.phase === 'finalGreenery' && canAct && !s.prompt && (
              <div className="final-bar">
                <p>Mars is terraformed. Turn your remaining plants into greeneries before scoring.</p>
                <button type="button" className="btn" disabled={!canConvertPlants(s, me.id)} onClick={() => act({ t: 'plants' })}>
                  Convert {greeneryCost(s, me.id)} plants to a greenery ({me.res.plants} plants)
                </button>
                <button type="button" className="btn ghost" onClick={() => act({ t: 'pass' })}>Finish</button>
              </div>
            )}
            {me && (
              <Hand s={s} pid={me.id} onOpen={setOpenCard} canAct={canPlay} />
            )}
            {me && <Tableau s={view} pid={me.id} view={tabView} setView={setTabView} title="Your cards in play" />}
            {!me && !over && <p className="muted pad">{idle}</p>}
            {waitingNote && <p className="muted pad waiting-note" role="status">{waitingNote}</p>}
          </section>
        </main>
        )}
        </>
      )}

      {needsHandoff && humans.length > 1 && (
        <Dialog title={`Pass the device to ${dp.name}`}>
          <p>{dp.name} has a decision to make. Other players, look away while they play.</p>
          <button type="button" className="btn big" onClick={() => setViewer(decider)}>I'm {dp.name}, show my hand</button>
        </Dialog>
      )}
      {picking && !sending && s.phase === 'research' && !s.prompt && <ResearchDialog s={s} pid={online ? viewer! : decider} act={act} onHelp={hasExpansions ? () => setHelp(true) : undefined} />}
      {canAct && s.phase === 'prelude' && !s.prompt && !s.pendingAction && <PreludeDialog s={s} pid={decider} act={act} />}
      {seatsOpen && online && <SeatsDialog s={s} online={online} onClose={() => setSeatsOpen(false)} />}
      {pr && pr.kind !== 'space' && <PromptDialog s={s} pr={pr} act={act} docked={phone} />}
      {openCard && me && <CardDialog s={s} pid={me.id} id={openCard} canAct={canPlay} onClose={() => setOpenCard(null)} act={(a) => { setOpenCard(null); act(a); }} />}
      {viewCards !== null && <TableauDialog s={view} pid={viewCards} viewer={viewer} onClose={() => setViewCards(null)} />}
      {panel === 'sell' && me && <SellDialog s={s} pid={me.id} onClose={() => setPanel(null)} act={(a) => { setPanel(null); act(a); }} />}
      {forfeiting && (
        <ForfeitDialog seats={forfeitable} initial={viewer ?? decider} onClose={() => setForfeiting(false)} onConfirm={doForfeit}
          consequence={(id) => forfeitText(s.players, id, !!online || forfeitable.length === 1)} />
      )}
      {help && <HowToPlay onClose={() => setHelp(false)} inGame={s.options.expansions} />}
      {over && <GameOver s={s} onExit={onExit} />}
      {over && fxOn && <Confetti colors={s.players.map((p) => p.color)} />}
      {show && <CardShowcase key={show.key} show={show} s={view} onDone={endShow} fast={cpuSpeed <= 120} />}
      {banner && <BannerView key={banner.key} b={banner} onDone={endBanner} />}
      <Toasts items={toasts} s={view} />
      {drafting && !phone && (
        <div className={`turn-bar ${turnReady ? 'ready' : ''}`} role="status" aria-live="polite">
          <span className="turn-text">
            {turnReady
              ? <><b>End your turn?</b> Nothing is sent until you confirm.</>
              : <>{draft!.steps.length} step{draft!.steps.length === 1 ? '' : 's'} this turn, not confirmed yet.</>}
          </span>
          <span className="turn-tools">
            <button type="button" className="btn ghost" onClick={undoStep}>Undo</button>
            <button type="button" className={`btn ${turnReady ? '' : 'ghost'}`} onClick={() => commit()}>{turnReady ? 'Confirm turn' : 'Confirm so far'}</button>
          </span>
        </div>
      )}
      {risky && (
        <Dialog title="This can’t be undone" onClose={() => setRisky(null)}
          footer={<>
            <button type="button" className="btn ghost" onClick={() => setRisky(null)}>Cancel</button>
            <button type="button" className="btn" onClick={() => { const a = risky; setRisky(null); commit(a); }}>Go ahead</button>
          </>}>
          <p>This step reveals new cards, so it can’t be taken back.{drafting ? ' The rest of your turn so far is confirmed with it.' : ''}</p>
        </Dialog>
      )}
      {replay && (
        <div className="replay-bar" role="status" aria-live="polite">
          <span className="replay-count">Replay {replay.i}/{replay.r.frames.length - 1}</span>
          <span className="replay-text" style={replayEntry?.pid != null ? { ['--pc' as string]: s.players[replayEntry.pid].color } : undefined}>
            {replayEntry ? (replayEntry.text || `${s.players[replayEntry.pid ?? 0]?.name ?? ''}: effect resolved`) : 'Starting…'}
          </span>
          <span className="replay-tools">
            <button type="button" className="btn small ghost" onClick={() => setReplay({ ...replay, playing: !replay.playing })}>{replay.playing ? 'Pause' : 'Play'}</button>
            <button type="button" className="btn small ghost" onClick={stepReplay}>Next</button>
            <button type="button" className="btn small" onClick={stopReplay}>Done</button>
          </span>
        </div>
      )}
      <LogPanel s={view} viewer={viewer} log={log} dock={!phone} onReplay={replay ? undefined : startReplay} catchUp={replay ? 0 : catchUp} onDismissCatchUp={() => setMissed(null)} />
    </div>
    </FxContext.Provider>
    </SharedDevice.Provider>
  );
}

// ---------------- turn order ----------------
/** Who plays in what order this generation: the first player is marked, the one deciding is lit. */
function TurnOrder({ s, viewer }: { s: GameState; viewer: number | null }) {
  const { me: mine } = useWho(s, viewer);
  if (s.phase === 'setup' || s.phase === 'over') return null;
  const d = deciderOf(s);
  return (
    <ol className="turn-order" aria-label="Turn order this generation">
      {turnOrder(s).map((pid, i) => {
        const p = s.players[pid];
        const me = mine(pid);
        return (
          <li key={pid} className={`${pid === d ? 'now' : ''} ${p.passed && s.phase === 'action' ? 'passed' : ''}`} style={{ ['--pc' as string]: p.color }}
            title={`${i === 0 ? 'Goes first this generation. ' : ''}${p.name}${p.passed && s.phase === 'action' ? ' (passed)' : ''}`}>
            {i === 0 && <span className="first-mark" aria-label="first player">1st</span>}
            <span className="swatch" aria-hidden="true" />{me ? 'You' : p.name}
          </li>
        );
      })}
    </ol>
  );
}

// ---------------- hand ----------------
function Hand({ s, pid, onOpen, canAct }: { s: GameState; pid: number; onOpen: (id: string) => void; canAct: boolean }) {
  const p = s.players[pid];
  const [sort, setSort] = useState<'playable' | 'cost'>('playable');
  const cards = [...p.hand].sort((a, b) => (sort === 'cost' ? cardCost(s, pid, a) - cardCost(s, pid, b) : Number(canPlayCard(s, pid, b)) - Number(canPlayCard(s, pid, a))));
  return (
    <section className="hand" aria-label="Your hand">
      <div className="hand-head">
        <h3>Your hand <span className="muted">({p.hand.length})</span></h3>
        <label className="sort">Sort
          <select value={sort} onChange={(e) => setSort(e.target.value as 'playable' | 'cost')}>
            <option value="playable">Playable first</option>
            <option value="cost">Cost</option>
          </select>
        </label>
      </div>
      {cards.length === 0 && <p className="muted">No cards in hand. Buy some in the research phase or use standard projects.</p>}
      <div className="hand-cards">
        {cards.map((id, i) => (
          <Card key={id} id={id} s={s} pid={pid} index={i} dim={canAct && !canPlayCard(s, pid, id)} onClick={() => onOpen(id)} />
        ))}
      </div>
    </section>
  );
}

function CardDialog({ s, pid, id, canAct, onClose, act }: { s: GameState; pid: number; id: string; canAct: boolean; onClose: () => void; act: (a: Action) => void }) {
  const cost = cardCost(s, pid, id);
  const lim = payLimitsForCard(s, pid, id);
  const [pay, setPay] = useState<Payment>(() => autoPay(s, pid, cost, lim) ?? {});
  const reason = whyNot(s, pid, id);
  const ok = !reason && checkPayment(s, pid, cost, pay, lim) !== null;
  return (
    <Dialog title={CARDS[id].name} onClose={onClose}
      footer={canAct ? (
        <>
          {reason && <span className="warn">{reason}</span>}
          <button type="button" className="btn" disabled={!ok} onClick={() => act({ t: 'play', card: id, pay })}>Play for {cost} M€</button>
        </>
      ) : <span className="muted">You can play cards on your turn.</span>}>
      <div className="card-big"><Card id={id} s={s} pid={pid} /></div>
      {canAct && !reason && <PayControl s={s} pid={pid} cost={cost} lim={lim} pay={pay} setPay={setPay} />}
    </Dialog>
  );
}

// ---------------- action bar ----------------
function ActionBar({ s, pid, myTurn, act, panel, setPanel, queue }: { s: GameState; pid: number; myTurn: boolean; act: (a: Action) => void; panel: string | null; setPanel: (p: null | 'projects' | 'sell' | 'confirmPass') => void; queue?: Queue }) {
  const p = s.players[pid];
  const actions = activeCards(s, pid).filter((c) => c.action);
  const queued = (id: string) => cardQueued(queue, id);
  const passing = passQueued(queue);
  return (
    <section className="actionbar" aria-label="Actions">
      {queue && (
        <div className="premoves" aria-label="Moves queued for your turn">
          <h3>While you wait <span className="muted">queued moves are made for you when your turn comes, in this order</span></h3>
          <div className="chips">
            {actions.map((c) => {
              const used = p.usedActions.includes(c.id);
              return (
                <button key={c.id} type="button" className={`btn small ghost pm-chip ${queued(c.id) ? 'on' : ''}`} aria-pressed={queued(c.id)} disabled={used && !queued(c.id)}
                  title={used ? 'Already used this generation' : c.action!.text} onClick={() => toggleCardQueued(queue, c.id)}>
                  {queued(c.id) ? `${queuePlace(queue, c.id)}. ` : '+ '}{c.name}
                </button>
              );
            })}
            <label className={`pm-pass ${passing ? 'on' : ''}`}>
              <input type="checkbox" checked={passing} onChange={() => togglePassQueued(queue)} /> Pass when my turn comes{passing && queue.list.length > 1 ? ' (after the actions)' : ''}
            </label>
          </div>
          {queue.list.length > 0 && <p className="muted small-print">Skipped if no longer possible. A step that needs a choice stops there for you. Cleared at the end of the generation.</p>}
        </div>
      )}
      <div className="ab-group ab-convert">
        <h3>Convert</h3>
        <button type="button" className="btn small sp-btn" disabled={!myTurn || !canConvertPlants(s, pid)} onClick={() => act({ t: 'plants' })}
          aria-label={`${greeneryCost(s, pid)} plants to greenery`} title={`${greeneryCost(s, pid)} plants → greenery`}>
          <Token r="plants" size={34} /><b>{greeneryCost(s, pid)}</b><span className="fx-arrow" aria-hidden="true">➜</span><TileGlyph tile="greenery" size={26} />
        </button>
        <button type="button" className="btn small sp-btn" disabled={!myTurn || !canConvertHeat(s, pid)} onClick={() => act({ t: 'heat' })}
          aria-label={`8 heat to raise temperature to ${fmtTemp(Math.min(maxTemp(s), s.temperature + 2))}`} title={`8 heat → ${fmtTemp(Math.min(maxTemp(s), s.temperature + 2))}`}>
          <Token r="heat" size={34} /><b>8</b><span className="fx-arrow" aria-hidden="true">➜</span><TempGlyph size={26} /><span className="chip-sub">{fmtTemp(Math.min(maxTemp(s), s.temperature + 2))}</span>
        </button>
        {s.turmoil?.ruling === 'reds' && <span className="chip-note warn">Reds rule: 3 M€ per TR you raise</span>}
      </div>
      <div className="ab-group">
        <h3>Standard projects</h3>
        <div className="chips">
          {spList(s).map((id) => (
            <button key={id} type="button" className="btn small sp-btn" disabled={!myTurn || !canSP(s, pid, id)} title={SP_EFFECT[id]} onClick={() => act(projectMove(s, pid, id))}
              aria-label={`${SP_NAME[id]}, ${spCost(s, pid, id)} M€: ${SP_EFFECT[id]}`}>
              <Pic path={SP_ART[id]} className="sp-scene" />
              <span className="sp-name">{SP_NAME[id]}</span>
              <span className="sp-fx" aria-hidden="true">
                <Coin n={spCost(s, pid, id)} size={20} />
                {SP_LINES[id] && <><span className="fx-arrow">➜</span><FxLine l={SP_LINES[id]} /></>}
              </span>
            </button>
          ))}
          <button type="button" className="btn small sp-btn" disabled={!myTurn || !p.hand.length} title={SP_EFFECT.sell} onClick={() => setPanel('sell')}>
            <Pic path={SP_ART.sell} className="sp-scene" />
            <span className="sp-name">Sell patents</span>
            <span className="sp-fx" aria-hidden="true"><CardGlyph size={18} /><span className="fx-arrow">➜</span><Coin n={1} size={20} /></span>
          </button>
        </div>
      </div>
      {actions.length > 0 && (
        <div className="ab-group">
          <h3>Card actions</h3>
          <div className="chips">
            {actions.map((c) => {
              const avail = cardActionAvailable(s, pid, c.id);
              const used = p.usedActions.includes(c.id);
              return (
                <button key={c.id} type="button" className="btn small act-btn" disabled={!myTurn || !avail} title={c.action!.text}
                  onClick={() => act(cardActionMove(s, pid, c.id))}>
                  <span className="act-pic" aria-hidden="true"><CardPicture card={c} /></span>
                  <span className="act-body">{c.name}{used ? ' (used)' : ''}{c.resource && <span className="chip-res" title={`${p.cardRes[c.id] ?? 0} ${resLabel(c.resource, p.cardRes[c.id] ?? 0)} on this card`}>{p.cardRes[c.id] ?? 0} {resLabel(c.resource, p.cardRes[c.id] ?? 0)}</span>}<span className="chip-sub">{actionLine(c.id) ? <FxLine l={actionLine(c.id)!} /> : c.action!.text}</span></span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className="ab-turn">
        {s.actionsThisTurn >= 1 && <button type="button" className="btn ghost" disabled={!myTurn} onClick={() => act({ t: 'endTurn' })}>End turn</button>}
        <button type="button" className="btn" disabled={!myTurn} onClick={() => act({ t: 'pass' })} title="Pass for the rest of this generation (you can undo it before confirming)">Pass</button>
      </div>
    </section>
  );
}

function SellDialog({ s, pid, onClose, act }: { s: GameState; pid: number; onClose: () => void; act: (a: Action) => void }) {
  const [sel, setSel] = useState<string[]>([]);
  const toggle = (id: string) => setSel((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  return (
    <Dialog title="Sell patents" onClose={onClose} wide
      footer={<button type="button" className="btn" disabled={!sel.length} onClick={() => act({ t: 'sp', id: 'sell', cards: sel })}>Sell {sel.length} for {sel.length} M€</button>}>
      <p>Discard any cards from your hand for 1 M€ each.</p>
      <div className="pick-grid">
        {s.players[pid].hand.map((id) => <Card key={id} id={id} s={s} pid={pid} selected={sel.includes(id)} onClick={() => toggle(id)} />)}
      </div>
    </Dialog>
  );
}

// ---------------- setup & research ----------------
function ResearchDialog({ s, pid, act, onHelp }: { s: GameState; pid: number; act: (a: Action) => void; onHelp?: () => void }) {
  const p = s.players[pid];
  const [keep, setKeep] = useState<string[]>([]);
  const toggle = (id: string) => setKeep((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const price = buyCost(s, pid);
  const cost = keep.length * price;
  return (
    <Sheet title={`Research for generation ${s.generation}`}
      summary={<span className={cost > p.res.mc ? 'warn' : 'muted'}>{keep.length} chosen · {cost} M€ of your {p.res.mc} M€</span>}
      actions={<button type="button" className="btn" disabled={cost > p.res.mc} onClick={() => act({ t: 'research', keep })}>{keep.length ? `Buy ${keep.length}` : 'Buy none'}</button>}>
      <p className="muted">{p.name}: buy any of these cards for {price} M€ each. The rest are discarded.</p>
      <div className="pick-grid">
        {(p.research ?? []).map((id, i) => <Card key={id} id={id} s={s} pid={pid} index={i} selected={keep.includes(id)} onClick={() => toggle(id)} />)}
      </div>
      <details className="hand-peek"><summary>Your hand ({p.hand.length})</summary>
        <div className="pick-grid">{p.hand.map((id) => <Card key={id} id={id} s={s} pid={pid} compact />)}</div>
      </details>
      {onHelp && <HelpLink onHelp={onHelp} />}
    </Sheet>
  );
}

const HelpLink = ({ onHelp }: { onHelp: () => void }) => (
  <p className="htp-link"><button type="button" className="linkish" onClick={onHelp}>How to play this game’s expansions</button></p>
);

function PreludeDialog({ s, pid, act }: { s: GameState; pid: number; act: (a: Action) => void }) {
  const p = s.players[pid];
  return (
    <Sheet title={`${p.name}: play your preludes`} summary={<span className="muted">Tap one to play it.</span>}>
      <p className="muted">Play them in either order. One that can’t be played in full is swapped for 15 M€.</p>
      <div className="pick-grid">
        {(p.preludes ?? []).map((id, i) => <Card key={id} id={id} s={s} pid={pid} index={i} onClick={() => act({ t: 'prelude', card: id })} />)}
      </div>
      {p.hand.length > 0 && (
        <details className="hand-peek"><summary>Your hand ({p.hand.length})</summary>
          <div className="pick-grid">{p.hand.map((id) => <Card key={id} id={id} s={s} pid={pid} compact />)}</div>
        </details>
      )}
    </Sheet>
  );
}

// ---------------- prompts ----------------
/** A question from the game: a dialog, or on a phone a docked sheet you can fold away to look at the table first. */
function PromptBox({ title, docked, footer, children }: { title: string; docked: boolean; footer?: React.ReactNode; children: React.ReactNode }) {
  return docked ? <Sheet title={title} actions={footer}>{children}</Sheet> : <Dialog title={title} footer={footer}>{children}</Dialog>;
}

function PromptDialog({ s, pr, act, docked }: { s: GameState; pr: Prompt; act: (a: Action) => void; docked: boolean }) {
  const [sel, setSel] = useState<string[]>([]);
  const [amount, setAmount] = useState(pr.kind === 'amount' ? pr.max : 0);
  switch (pr.kind) {
    case 'player':
      return (
        <PromptBox title={pr.title} docked={docked}>
          <div className="choice-list">
            {pr.options.map((id) => {
              const q = s.players[id];
              return (
                <button key={id} type="button" className="btn choice" style={{ ['--pc' as string]: q.color }} onClick={() => act({ t: 'answer', player: id })}>
                  <span className="swatch" />{q.name}{id === pr.pid ? ' (yourself)' : ''}
                  <span className="chip-sub">{RES_LABEL.mc} {q.res.mc}, steel {q.res.steel}, titanium {q.res.titanium}, plants {q.res.plants}; production M€ {q.prod.mc}, plants {q.prod.plants}, energy {q.prod.energy}, heat {q.prod.heat}</span>
                </button>
              );
            })}
            {pr.optional && <button type="button" className="btn ghost" onClick={() => act({ t: 'answer', player: null })}>Skip</button>}
          </div>
        </PromptBox>
      );
    case 'card':
      return (
        <Sheet title={pr.title} summary={<span className="muted">Tap a card to choose it.</span>}
          actions={pr.optional ? <button type="button" className="btn ghost" onClick={() => act({ t: 'answer', card: null })}>Skip</button> : undefined}>
          <div className="pick-grid">
            {pr.options.map((id) => {
              const owner = s.players.find((q) => inPlay(s, q.id, id));
              if (!owner) return <Card key={id} id={id} s={s} pid={pr.pid} onClick={() => act({ t: 'answer', card: id })} />;
              return <Card key={id} id={id} resources={owner.cardRes[id] ?? 0} onClick={() => act({ t: 'answer', card: id })} footer={owner.id !== pr.pid ? <div className="card-owner" style={{ color: owner.color }}>{owner.name}</div> : undefined} />;
            })}
          </div>
        </Sheet>
      );
    case 'choice':
      return (
        <PromptBox title={pr.title} docked={docked}>
          <div className="choice-list">
            {pr.options.map((o, i) => <button key={i} type="button" className="btn choice" disabled={!o.ok} onClick={() => act({ t: 'answer', option: i })}>{o.label}</button>)}
          </div>
        </PromptBox>
      );
    case 'cards': {
      const toggle = (id: string) => setSel((x) => (x.includes(id) ? x.filter((y) => y !== id) : x.length >= pr.max ? [...x.slice(1), id] : [...x, id]));
      const ok = sel.length >= pr.min && sel.length <= pr.max && sel.length * pr.costEach <= s.players[pr.pid].res.mc;
      return (
        <Sheet title={pr.title}
          summary={<span className="muted">{pr.min === pr.max ? `Choose ${pr.max}` : `Choose ${pr.min ? `${pr.min} to ` : 'up to '}${pr.max}`} · {sel.length} chosen{pr.costEach ? ` · ${sel.length * pr.costEach} M€ of your ${s.players[pr.pid].res.mc} M€` : ''}</span>}
          actions={<button type="button" className="btn" disabled={!ok} onClick={() => act({ t: 'answer', cards: sel })}>
            {pr.costEach ? (sel.length ? `Buy for ${sel.length * pr.costEach} M€` : 'Discard it') : pr.item.op.k === 'discardDraw' ? (sel.length ? 'Discard and draw' : 'Keep my hand') : pr.item.op.k === 'discard' ? 'Discard' : `Keep ${sel.length}`}
          </button>}>
          {pr.max === 0 && pr.costEach > 0 && <p className="warn">You can’t afford it, so it will be discarded.</p>}
          <div className="pick-grid">
            {pr.cards.map((id, i) => <Card key={id} id={id} s={s} pid={pr.pid} index={i} selected={sel.includes(id)} onClick={pr.max > 0 ? () => toggle(id) : undefined} />)}
          </div>
        </Sheet>
      );
    }
    case 'amount':
      return (
        <PromptBox title={pr.title} docked={docked} footer={<button type="button" className="btn" onClick={() => act({ t: 'answer', amount })}>Confirm {amount}</button>}>
          <input type="range" min={0} max={pr.max} value={amount} onChange={(e) => setAmount(Number(e.target.value))} aria-label="Amount" className="range" />
          <output className="big-num">{amount}</output>
        </PromptBox>
      );
    default:
      return null;
  }
}

// ---------------- online seats (host) ----------------
const LEVEL_NAME = { easy: 'Easy CPU', normal: 'Normal CPU', hard: 'Hard CPU' } as const;

function SeatsDialog({ s, online, onClose }: { s: GameState; online: OnlineLink; onClose: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const change = async (i: number, kind: 'human' | Level) => {
    setBusy(true); setErr(null);
    try { await online.setSeat(i, kind); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Dialog title="Seats" onClose={onClose}>
      <p className="muted">If a friend has to drop out, a CPU can play their seat. Hand it back whenever they return.</p>
      <ul className="online-seats">
        {online.seats.map((seat, i) => (
          <li key={i} style={{ ['--pc' as string]: s.players[i].color }}>
            <span className="swatch" /><span className="seat-name">{seat.name}</span>
            {i === online.seat ? <span className="muted">You</span> : seat.forfeited || s.players[i].forfeited ? <span className="muted">Forfeited · {s.players[i].cpu ? LEVEL_NAME[s.players[i].cpu!] : 'CPU'}</span> : (
              <select value={s.players[i].cpu ?? 'human'} disabled={busy} onChange={(e) => change(i, e.target.value as 'human' | Level)} aria-label={`Who plays ${seat.name}`}>
                {seat.user && <option value="human">{seat.name} plays</option>}
                <option value="easy">Easy CPU</option>
                <option value="normal">Normal CPU</option>
                <option value="hard">Hard CPU</option>
              </select>
            )}
          </li>
        ))}
      </ul>
      {err && <p className="warn">{err}</p>}
    </Dialog>
  );
}

// ---------------- tableau ----------------
function TableauDialog({ s, pid, viewer, onClose }: { s: GameState; pid: number; viewer: number | null; onClose: () => void }) {
  const p = s.players[pid];
  const [view, setView] = useState<TableauView>(() => (loadTableauView() === 'grid' ? 'grid' : 'stack'));
  return (
    <Dialog title={`${pid === viewer ? 'Your' : `${p.name}’s`} cards in play`} onClose={onClose} wide>
      <Tableau s={s} pid={pid} view={view} setView={setView} title={p.corp ? CARDS[p.corp].name : 'Cards'} />
    </Dialog>
  );
}

// ---------------- game over ----------------
function GameOver({ s, onExit }: { s: GameState; onExit: () => void }) {
  const rows = useMemo(() => ranking(s, (pid) => score(s, pid)).map(({ pid, sc }) => ({ p: s.players[pid], sc })), [s]);
  return (
    <Dialog title={`${rows[0].p.name} wins`} wide footer={<button type="button" className="btn" onClick={onExit}>Back to menu</button>}>
      <div className={`gameover-banner ${s.endedBy === 'forfeit' ? 'early' : ''}`}>
        <div className="gameover-head" style={{ ['--pc' as string]: rows[0].p.color }}>
          {rows[0].p.corp && <Crest card={CARDS[rows[0].p.corp]} className="crest gameover-crown" />}
          <p>{s.endedBy === 'forfeit' ? `The game ended early in generation ${s.generation} after players forfeited.` : `Mars was terraformed in ${s.generation} generations.`} {rows[0].p.name} finishes with {rows[0].sc.total} VP.</p>
        </div>
      </div>
      <table className="scores stack-sm">
        <thead><tr><th>Player</th><th>TR</th><th>Milestones</th><th>Awards</th><th>Greeneries</th><th>Cities</th><th>Cards</th><th>Total</th></tr></thead>
        <tbody>
          {rows.map(({ p, sc }) => (
            <tr key={p.id} style={{ ['--pc' as string]: p.color }}>
              <th scope="row"><span className="swatch" />{p.name}{p.forfeited && <span className="forfeit-tag"> · forfeited</span>}<small>{p.corp ? CARDS[p.corp].name : ''}</small></th>
              <td data-label="TR">{sc.tr}</td><td data-label="Milestones">{sc.milestones}</td><td data-label="Awards">{sc.awards}</td><td data-label="Greeneries">{sc.greeneries}</td><td data-label="Cities">{sc.cities}</td><td data-label="Cards">{sc.cards}</td><td data-label="Total" className="total"><b>{sc.total}</b></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">Ties go to the player with the most M€ left.{rows.some((r) => r.p.forfeited) ? ' Forfeited players rank last.' : ''}</p>
      <Analytics s={s} />
    </Dialog>
  );
}

export { maxSpend };
