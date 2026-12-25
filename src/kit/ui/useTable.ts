// Runs one game on this screen: whose turn it is, CPU pacing, undo, saving and sending moves.
// The same hook drives hotseat games and online ones.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apply, type BaseAction, type BaseState, type GameEngine, type Level } from '../engine';
import type { SeatRow } from '../protocol';

/** What an online game gives the screen: the server's view for your seat and a way to move. */
export interface OnlineLink<S, A> {
  room: string;
  code: string;
  /** your seat, or -1 when watching */
  seat: number;
  host: boolean;
  version: number;
  view: S;
  seats: SeatRow[];
  waiting: number[];
  send: (a: A) => Promise<void>;
  /** ask the server for the next CPU step at this version */
  advance: (version: number) => void;
  setSeat: (seat: number, kind: 'human' | Level) => Promise<void>;
  forfeit: () => Promise<void>;
}

const PACE_KEY = 'kit-pace';
export const PACES = { slow: 1500, normal: 850, fast: 260 } as const;
export type Pace = keyof typeof PACES;
const loadPace = (): Pace => { try { const v = localStorage.getItem(PACE_KEY); return v === 'slow' || v === 'fast' ? v : 'normal'; } catch { return 'normal'; } };

export function useTable<S extends BaseState, A extends BaseAction, O extends object>(
  engine: GameEngine<S, A, O>, initial: S, online: OnlineLink<S, A> | undefined, save: (s: S) => void, secrets: boolean,
) {
  const [hist, setHist] = useState<S[]>([initial]);
  const s = online?.view ?? hist[hist.length - 1];
  const over = s.phase === 'over';
  const d = over ? -1 : engine.decider(s);
  const dp = d >= 0 ? s.players[d] : null;
  const humans = s.players.filter((p) => !p.cpu);

  // the state before this one, for animations: only when it's exactly one step back
  const [pair, setPair] = useState<{ now: S; prev: S | null }>({ now: s, prev: null });
  if (pair.now !== s) setPair({ now: s, prev: s.turn > pair.now.turn && s.turn - pair.now.turn <= 2 ? pair.now : null });
  const prev = pair.now === s ? pair.prev : null;

  // hotseat with secrets: the next human sees a curtain until they say they're holding the device
  const [holder, setHolder] = useState<number | null>(() => (dp && !dp.cpu ? (secrets && humans.length > 1 ? null : d) : humans.length === 1 ? humans[0].id : null));
  const turnOf = dp && !dp.cpu ? d : null;
  if (!online && turnOf !== null && holder !== turnOf && (!secrets || humans.length === 1)) setHolder(turnOf);
  const curtain = !online && secrets && humans.length > 1 && turnOf !== null && holder !== turnOf ? turnOf : null;
  const viewer = online ? (online.seat >= 0 ? online.seat : null) : curtain !== null ? null : holder;

  const saveRef = useRef(save);
  useEffect(() => { saveRef.current = save; });
  useEffect(() => { if (!online) saveRef.current(s); }, [s, online]);

  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const link = useRef(online);
  useEffect(() => { link.current = online; });
  const isOnline = !!online;
  const act = useCallback((a: A) => {
    setError(null);
    if (isOnline) {
      setSending(true);
      link.current!.send(a).catch((e) => setError((e as Error).message)).finally(() => setSending(false));
      return;
    }
    setHist((h) => {
      try { return [...h.slice(-40), apply(engine, h[h.length - 1], a)]; } catch (e) { setError((e as Error).message); return h; }
    });
  }, [engine, isOnline]);

  // CPU turns, paced so you can follow them. Online the server plays them a step at a time when
  // asked: the host's screen asks; everyone else's only if the host seems to be away.
  const [paceName, setPaceName] = useState<Pace>(loadPace);
  const pace = PACES[paceName];
  const setPace = (p: Pace) => { setPaceName(p); try { localStorage.setItem(PACE_KEY, p); } catch { /* fine */ } };
  const version = online?.version;
  const host = online?.host;
  const cpu = dp?.cpu ?? null;
  useEffect(() => {
    if (over || !cpu) return;
    if (version !== undefined) {
      const t = setTimeout(() => link.current?.advance(version), pace + (host ? 0 : 6000));
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => act(engine.cpu(s, cpu)), pace);
    return () => clearTimeout(t);
  }, [s, over, cpu, act, pace, version, host, engine]);

  // undo: your own last steps, as long as nothing new was shown to anyone
  const before = hist[hist.length - 2];
  const canUndo = !online && !over && !!before && !s.endedBy && d === engine.decider(before) && !s.players[d].cpu && !engine.reveals(before, s);
  const undo = () => { if (canUndo) { setHist((h) => h.slice(0, -1)); setError(null); } };

  const forfeit = async (pid: number) => {
    if (online) return online.forfeit();
    setHist((h) => { const n = structuredClone(h[h.length - 1]); engine.forfeitMut(n, pid); return [n]; });
  };

  const me = viewer !== null ? s.players[viewer] : null;
  const myTurn = !over && !!dp && !dp.cpu && viewer === d && !sending && !me?.forfeited;
  const standings = useMemo(() => engine.standings(s), [engine, s]);
  return {
    s, prev, over, d, dp, humans, viewer, me, myTurn, sending, act, error, setError, pace, paceName, setPace, canUndo, undo, forfeit, standings,
    curtain, lift: () => { if (curtain !== null) setHolder(curtain); },
  };
}
