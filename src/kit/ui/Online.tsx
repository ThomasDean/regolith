// Online play for any kit game: joining from the menu, the lobby, and the screen that runs a
// game from the server's views.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BaseAction, BaseState, Level } from '../engine';
import { KIT_GAMES } from '../games';
import type { SeatDraft } from '../client';
import type { KitReply, KitRequest, KitRoom, SeatKind } from '../protocol';
import { signInWithGoogle, useSession } from '../../cloud';
import { refreshBadge } from '../../pwa';
import { onlineEnabled, roomWaitsOn, signInGuest } from '../../shell/rooms';
import { cleanName, isYou, NAME_MAX, nameYou, nameYouSeats, rememberName, useNameField } from '../../shell/playerName';
import { InvitePlayers } from '../../shell/InvitePanels';
import { PushToggle } from '../../shell/PushToggle';
import { navigate } from '../../shell/route';
import { PLAYER_COLORS } from '../../ui/format';
import { GameScreen, LEVEL_LABEL } from './GameScreen';
import type { GameUi } from './types';
import type { OnlineLink } from './useTable';

type Ui<S extends BaseState, A extends BaseAction, O extends object> = { ui: GameUi<S, A, O> };
const KIND_LABEL: Record<SeatKind, string> = { human: 'Player', open: 'Open for a friend', ...LEVEL_LABEL };
const urlCode = () => { try { return new URLSearchParams(window.location.search).get('join')?.toUpperCase() ?? ''; } catch { return ''; } };

/** A runner for buttons that call the server: busy while it works, and its error if it fails. */
function useRun() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true); setErr(null);
    try { await f(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return { busy, err, run };
}

export function OnlinePanel<S extends BaseState, A extends BaseAction, O extends object>({ ui }: Ui<S, A, O>) {
  const { rooms, roundLabel } = KIT_GAMES[ui.id];
  const session = useSession();
  const [name, setName] = useNameField();
  const [code, setCode] = useState(urlCode);
  const { busy, err, run } = useRun();
  const [mine, setMine] = useState<KitRoom[]>([]);
  const uid = session?.user.id;
  useEffect(() => { if (uid) rooms.myRooms().then(setMine, () => setMine([])); }, [uid, rooms]);
  if (!onlineEnabled || session === undefined) return null;
  const join = () => run(async () => {
    rememberName(name, session);
    if (!session) await signInGuest();
    navigate(`/${ui.id}?room=${await rooms.joinRoom(code.trim(), name.trim())}`);
  });
  const live = mine.filter((r) => (r.status !== 'over' || Date.now() - new Date(r.updated_at).getTime() < 3 * 864e5) && !r.seats.find((x) => x.user === uid)?.forfeited);
  return (
    <section className="kg-online" aria-labelledby="kg-online-h">
      <h2 id="kg-online-h">Play online</h2>
      {session ? (
        <p className="kg-note">Playing as {session.user.is_anonymous ? 'a guest on this device' : session.user.email}.{session.user.is_anonymous && <> <button type="button" className="kg-link" onClick={() => run(() => signInWithGoogle())}>Sign in with Google</button> to keep your games on every device.</>}</p>
      ) : <p className="kg-note"><button type="button" className="kg-link" disabled={busy} onClick={() => run(() => signInWithGoogle())}>Sign in with Google</button>, or just join as a guest.</p>}
      <form className="kg-join" onSubmit={(e) => { e.preventDefault(); join(); }}>
        <input aria-label="Your name" placeholder="Your name" maxLength={NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} />
        <input aria-label="Game code" className="code" placeholder="CODE" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoCapitalize="characters" autoComplete="off" />
        <button type="submit" className="kg-btn" disabled={busy || code.trim().length !== 6 || !cleanName(name)}>Join</button>
      </form>
      {isYou(name) && <p className="kg-warn">Use a real name instead of “You”, so everyone can tell whose turn it is.</p>}
      {err && <p className="kg-warn" role="alert">{err}</p>}
      {session && <PushToggle />}
      {live.length > 0 && (
        <div className="kg-resume">
          {live.map((r) => (
            <div key={r.id}>
              <span><b>{r.status === 'lobby' ? `Lobby ${r.code}` : r.status === 'over' ? 'Finished' : roundLabel(r.round ?? 1)}{uid && roomWaitsOn(r, uid) ? ' · your move' : ''}</b> {r.seats.map((x) => x.name || 'open seat').join(', ')}</span>
              <button type="button" className="kg-btn small" onClick={() => navigate(`/${ui.id}?room=${r.id}`)}>Open</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** Host from the menu's player list: seat 0 is you, other Human seats are left open for friends. */
export async function host<S extends BaseState, A extends BaseAction, O extends object>(ui: GameUi<S, A, O>, seats: { name: string; kind: 'human' | Level; color: string }[], options: O, signedIn: boolean): Promise<string> {
  if (!signedIn) await signInGuest();
  const drafts: SeatDraft[] = seats.map((x, i) => ({ kind: i === 0 ? 'human' : x.kind === 'human' ? 'open' : x.kind, name: i === 0 || x.kind !== 'human' ? x.name : '', color: x.color }));
  return (await KIT_GAMES[ui.id].rooms.create(drafts, options)).id;
}

export function Room<S extends BaseState, A extends BaseAction, O extends object>({ ui, id }: Ui<S, A, O> & { id: string }) {
  const session = useSession();
  const row = KIT_GAMES[ui.id].rooms.useRoom(id);
  if (row === undefined || session === undefined) return <div className={`kg kg-page ${ui.id}`}><p className="kg-note kg-wait">Connecting…</p></div>;
  if (row === null || !session) {
    return (
      <div className={`kg kg-page ${ui.id}`}><div className="kg-panel">
        <h2>That game is closed</h2>
        <p className="kg-note">The host closed it, or you’re signed in as someone else on this device.</p>
        <button type="button" className="kg-btn" onClick={() => navigate(`/${ui.id}`)}>Back to {ui.engine.name}</button>
      </div></div>
    );
  }
  return row.status === 'lobby' ? <Lobby ui={ui} row={row} uid={session.user.id} /> : <OnlineGame ui={ui} row={row} uid={session.user.id} />;
}

function Lobby<S extends BaseState, A extends BaseAction, O extends object>({ ui, row, uid }: Ui<S, A, O> & { row: KitRoom; uid: string }) {
  const { rooms } = KIT_GAMES[ui.id];
  const mine = row.host === uid;
  const { busy, err, run } = useRun();
  const [copied, setCopied] = useState(false);
  const drafts = (): SeatDraft[] => row.seats.map((x) => ({ kind: x.kind, name: x.name, color: x.color, user: x.user }));
  const setKind = (i: number, kind: SeatKind) => run(() => {
    const seats = drafts();
    const name = seats[i].kind === kind || kind === 'human' ? seats[i].name : kind === 'open' ? '' : ui.cpuNames.find((n) => !seats.some((x) => x.name === n)) ?? `CPU ${i + 1}`;
    seats[i] = { ...seats[i], kind, name, user: kind === 'human' ? seats[i].user : null };
    return rooms.update(row.id, seats);
  });
  const open = row.seats.filter((x) => x.kind === 'open').length;
  const link = rooms.joinLink(row.code);
  const share = async () => {
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: `Join my game of ${ui.engine.name}`, url: link });
      else { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch { /* cancelled */ }
  };
  const options = ui.engine.cleanOptions(row.settings ?? {});
  const Art = ui.MenuArt;
  return (
    <div className={`kg kg-page ${ui.id}`}>
      <div className="kg-hero" aria-hidden="true"><Art /></div>
      <div className="kg-panel">
        <p className="kg-note">Online game of {ui.engine.name}</p>
        <h1 className="kg-code" aria-label={`Game code ${row.code.split('').join(' ')}`}>{row.code}</h1>
        <button type="button" className="kg-btn" onClick={share}>{copied ? 'Link copied' : 'Share invite link'}</button>
        {mine && <InvitePlayers game={ui.id} room={row} />}
        <h2>Seats</h2>
        <ol className="kg-seats">
          {row.seats.map((x, i) => (
            <li key={i} style={{ ['--pc' as string]: x.color || PLAYER_COLORS[i] }}>
              <i className="kg-dot" aria-hidden="true" />
              <span className="name">{x.kind === 'open' ? 'Waiting for a friend…' : x.name}{i === 0 && <small> host</small>}</span>
              {mine && i > 0 ? (
                <>
                  <select value={x.kind} disabled={busy} onChange={(e) => setKind(i, e.target.value as SeatKind)} aria-label={`Seat ${i + 1}`}>
                    {x.user && <option value="human">{x.name}</option>}
                    <option value="open">{KIND_LABEL.open}</option>
                    {(Object.keys(LEVEL_LABEL) as Level[]).map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}
                  </select>
                  <button type="button" className="kg-x" aria-label={`Remove seat ${i + 1}`} disabled={busy || row.seats.length <= ui.engine.minSeats} onClick={() => run(() => rooms.update(row.id, drafts().filter((_, j) => j !== i)))}>×</button>
                </>
              ) : i > 0 && <small>{KIND_LABEL[x.kind]}</small>}
            </li>
          ))}
        </ol>
        {mine && <button type="button" className="kg-btn ghost small" disabled={busy || row.seats.length >= ui.engine.maxSeats} onClick={() => run(() => rooms.update(row.id, [...drafts(), { kind: 'open', name: '', color: PLAYER_COLORS.find((c) => !row.seats.some((x) => x.color === c)) ?? PLAYER_COLORS[row.seats.length] }]))}>Add seat</button>}
        {ui.Options && <ui.Options value={options} disabled={!mine || busy} onChange={(o) => run(() => rooms.update(row.id, drafts(), o))} />}
        <div className="kg-start">
          {mine ? <button type="button" className="kg-btn big" disabled={busy || open > 0} onClick={() => run(() => rooms.send<S, A>({ op: 'start', room: row.id }))}>{open ? `Waiting for ${open} more` : 'Start game'}</button>
            : <p className="kg-note" role="status">Waiting for the host to start. This page updates by itself.</p>}
          <button type="button" className="kg-btn ghost" disabled={busy} onClick={() => run(async () => { await rooms.leaveRoom(row.id); navigate(`/${ui.id}`); })}>{mine ? 'Close game' : 'Leave'}</button>
        </div>
        {err && <p className="kg-warn" role="alert">{err}</p>}
      </div>
    </div>
  );
}

/** Turns "call the referee" into what a game screen needs. The simulation uses it too. */
export function useOnlineLink<S extends BaseState, A extends BaseAction>(row: KitRoom, uid: string, call: (r: KitRequest<A>) => Promise<KitReply<S>>): { link: OnlineLink<S, A> | null; err: string | null } {
  const [reply, setReply] = useState<KitReply<S> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const latest = useRef(-1);
  const room = row.id;
  const take = useCallback((r: KitReply<S>) => { if (r.room.version >= latest.current) { latest.current = r.room.version; setReply(r); setErr(null); } }, []);

  // fetch the view whenever the room moves past the one we have
  const inflight = useRef(false);
  useEffect(() => {
    if (row.version <= latest.current || inflight.current) return;
    inflight.current = true;
    call({ op: 'view', room }).then(take, (e) => setErr((e as Error).message)).finally(() => { inflight.current = false; });
  }, [row.version, room, call, take]);

  const retry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(retry.current), []);
  const acts = useMemo(() => ({
    send: async (action: A) => { take(await call({ op: 'act', room, action })); },
    advance: (version: number) => {
      call({ op: 'advance', room, version }).then(take, () => {
        clearTimeout(retry.current);
        retry.current = setTimeout(() => { if (latest.current === version) call({ op: 'advance', room, version }).then(take, () => {}); }, 3000);
      });
    },
    setSeat: async (seat: number, kind: 'human' | Level) => { take(await call({ op: 'seat', room, seat, kind })); },
    forfeit: async () => { take(await call({ op: 'forfeit', room })); },
  }), [call, room, take]);

  const link = useMemo<OnlineLink<S, A> | null>(() => (reply?.view ? {
    room, code: reply.room.code, seat: reply.seat, host: reply.room.host === uid, version: reply.room.version,
    view: nameYou(reply.view, reply.seat), seats: nameYouSeats(reply.room.seats, reply.seat), waiting: reply.room.waiting, ...acts,
  } : null), [reply, room, uid, acts]);
  return { link, err };
}

function OnlineGame<S extends BaseState, A extends BaseAction, O extends object>({ ui, row, uid }: Ui<S, A, O> & { row: KitRoom; uid: string }) {
  const { link, err } = useOnlineLink<S, A>(row, uid, KIT_GAMES[ui.id].rooms.send);
  const waiting = `${row.status}:${row.waiting.join(',')}`;
  useEffect(() => { refreshBadge(uid); }, [uid, waiting]);
  if (!link) {
    return (
      <div className={`kg kg-page ${ui.id}`}><div className="kg-panel">
        <p className="kg-note">{err ?? 'Loading the game…'}</p>
        {err && <button type="button" className="kg-btn" onClick={() => navigate(`/${ui.id}`)}>Back to {ui.engine.name}</button>}
      </div></div>
    );
  }
  return <GameScreen ui={ui} id={row.id} initial={link.view} online={link} />;
}
