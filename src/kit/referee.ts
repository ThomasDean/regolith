// The referee for online games, for any game with a kit engine. It owns the full state and is the
// only thing that applies moves to it: it checks the caller holds the seat that must decide, runs
// the engine, plays CPU seats a step at a time when a client asks (so they're paced like hotseat
// play), and hands each seat its own view. Storage is behind an interface: the same code runs in
// each game's Edge Function (server/kit-edge.ts), in the browser simulation and in the tests.
import { HttpError, type Notice } from '../shell/referee';
import { LEVELS, newSeed, type BaseAction, type BaseState, type GameEngine, type Level } from './engine';
import type { KitReply, KitRequest, KitRoom, SeatRow } from './protocol';

export { HttpError, type Notice };

export interface Loaded<S> { room: KitRoom; state: S | null }

export interface SavePatch<S, A> {
  state: S;
  actions: { seat: number; a: A | { t: 'forfeit' } }[];
  status: KitRoom['status'];
  phase: string;
  round: number;
  decider: number | null;
  waiting: number[];
  seats: SeatRow[] | null;
}

export interface Store<S, A> {
  load(room: string): Promise<Loaded<S> | null>;
  /** Saves if the room is still at `version`; returns the new version, or null if it moved on. */
  save(room: string, version: number, patch: SavePatch<S, A>): Promise<number | null>;
  /** Best effort; must never make the move itself fail. */
  notify?(notice: Notice): void | Promise<void>;
}

export const seatOf = (room: KitRoom, uid: string) => room.seats.findIndex((x) => x.user === uid);

export function makeReferee<S extends BaseState, A extends BaseAction, O extends object>(engine: GameEngine<S, A, O>, roundLabel: (round: number) => string) {
  type St = Store<S, A>;
  type Patch = SavePatch<S, A>;
  const waitingOf = (s: S): number[] => (s.phase === 'over' ? [] : [engine.decider(s)]);

  const reply = (room: KitRoom, state: S | null, uid: string): KitReply<S> => {
    const seat = seatOf(room, uid);
    return { room, seat, view: state ? engine.view(state, seat) : null };
  };

  function patchFor(s: S, actions: Patch['actions'], seats: SeatRow[] | null = null): Patch {
    const over = s.phase === 'over';
    return { state: s, actions, seats, status: over ? 'over' : 'playing', phase: s.phase, round: s.round, decider: over ? null : engine.decider(s), waiting: waitingOf(s) };
  }

  /** Who to nudge after a save: a human whose turn it has just become, or everyone at the end. */
  function noticesFor(room: KitRoom, patch: Patch, actor: string): Notice | null {
    const seats = patch.seats ?? room.seats;
    const humans = (idx: number[]) => [...new Set(idx.flatMap((i) => (seats[i]?.kind === 'human' && seats[i].user && !seats[i].forfeited && seats[i].user !== actor ? [seats[i].user!] : [])))];
    const url = `/${engine.id}?room=${room.id}`;
    if (patch.status === 'over' && room.status !== 'over') {
      const users = humans(seats.map((_, i) => i));
      return users.length ? { room: room.id, users, title: `${engine.name}: game over`, body: 'The final scores are in.', tag: room.id, url } : null;
    }
    if (patch.status !== 'playing') return null;
    const handedBack = (patch.seats ?? []).flatMap((x, i) => (x.kind === 'human' && room.seats[i]?.kind !== 'human' ? [i] : []));
    const users = humans(patch.waiting.filter((w) => !room.waiting.includes(w) || handedBack.includes(w)));
    if (!users.length) return null;
    const others = seats.filter((x) => x.user !== users[0]).map((x) => x.name);
    const withWho = users.length === 1 && others.length ? ` · with ${others.length > 2 ? `${others[0]} and ${others.length - 1} others` : others.join(' and ')}` : '';
    return { room: room.id, users, title: `${engine.name}: your turn`, body: `${roundLabel(patch.round)}${withWho}`, tag: room.id, url };
  }

  async function commit(store: St, l: Loaded<S>, patch: Patch, actor: string): Promise<KitRoom | null> {
    const v = await store.save(l.room.id, l.room.version, patch);
    if (v === null) return null;
    if (store.notify) {
      try {
        const n = noticesFor(l.room, patch, actor);
        if (n) Promise.resolve(store.notify(n)).catch((e) => console.error('notify failed', e));
      } catch (e) { console.error('notify failed', e); }
    }
    return { ...l.room, version: v, status: patch.status, phase: patch.phase, round: patch.round, decider: patch.decider, waiting: patch.waiting, seats: patch.seats ?? l.room.seats, updated_at: new Date().toISOString() };
  }

  async function loadRoom(store: St, id: string, uid: string): Promise<Loaded<S>> {
    if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(400, 'Unknown game');
    const got = await store.load(id);
    if (!got || !got.room) throw new HttpError(404, 'That game no longer exists');
    if (!got.room.members.includes(uid) && seatOf(got.room, uid) < 0) throw new HttpError(403, 'You are not in this game');
    return got;
  }

  async function handle(req: KitRequest<A>, uid: string, store: St): Promise<KitReply<S>> {
    if (!req || typeof req !== 'object') throw new HttpError(400, 'Bad request');
    for (let attempt = 0; attempt < 4; attempt++) {
      const out = await step(req, uid, store, await loadRoom(store, req.room, uid));
      if (out) return out;
    }
    throw new HttpError(409, 'The game is busy; try again');
  }

  const playing = (l: Loaded<S>): S => {
    if (!l.state || l.room.status !== 'playing') throw new HttpError(409, 'This game is not being played');
    return structuredClone(l.state);
  };

  async function step(req: KitRequest<A>, uid: string, store: St, l: Loaded<S>): Promise<KitReply<S> | null> {
    const { room } = l;
    const seat = seatOf(room, uid);
    const save = async (s: S, actions: Patch['actions'], seats: SeatRow[] | null = null) => {
      const saved = await commit(store, l, patchFor(s, actions, seats), uid);
      return saved ? reply(saved, s, uid) : null;
    };
    switch (req.op) {
      case 'view':
        return reply(room, l.state, uid);

      case 'start': {
        if (room.host !== uid) throw new HttpError(403, 'Only the host can start the game');
        if (room.status !== 'lobby' || l.state) return reply(room, l.state, uid);
        const open = room.seats.filter((x) => x.kind === 'open').length;
        if (open) throw new HttpError(409, `Waiting for ${open} more player${open === 1 ? '' : 's'} to join`);
        if (room.seats.length > engine.maxSeats) throw new HttpError(409, `${engine.name} is for up to ${engine.maxSeats} players`);
        return save(engine.create(
          room.seats.map((x) => ({ name: x.name, color: x.color, cpu: x.kind === 'human' ? null : (x.kind as Level) })),
          engine.cleanOptions(room.settings), newSeed(),
        ), []);
      }

      case 'act': {
        const s = playing(l);
        if (seat < 0) throw new HttpError(403, 'You are watching this game');
        const a = req.action;
        if (!a || typeof a !== 'object' || typeof (a as { t?: unknown }).t !== 'string') throw new HttpError(400, 'Bad action');
        const me = s.players[seat];
        if (me.forfeited) throw new HttpError(409, 'You forfeited this game');
        if (me.cpu) throw new HttpError(409, 'A CPU is playing your seat');
        if (engine.decider(s) !== seat) throw new HttpError(409, 'It’s not your turn');
        try { engine.applyMut(s, a); } catch (e) { throw new HttpError(422, (e as Error).message); }
        return save(s, [{ seat, a }]);
      }

      case 'advance': {
        // anyone in the room may ask for the next CPU step; stale requests do nothing
        if (!l.state || room.status !== 'playing' || req.version !== room.version) return reply(room, l.state, uid);
        const s = structuredClone(l.state);
        const d = engine.decider(s);
        if (!s.players[d].cpu) return reply(room, l.state, uid);
        const a = engine.cpu(s, s.players[d].cpu!);
        engine.applyMut(s, a);
        return (await save(s, [{ seat: d, a }])) ?? reply(room, l.state, uid);
      }

      case 'seat': {
        if (room.host !== uid) throw new HttpError(403, 'Only the host can change seats');
        const s = playing(l);
        const i = req.seat;
        if (!Number.isInteger(i) || i < 0 || i >= room.seats.length) throw new HttpError(400, 'No such seat');
        if (room.seats[i].user === uid) throw new HttpError(409, 'You can’t hand your own seat to a CPU');
        const kind = req.kind;
        if (kind !== 'human' && !LEVELS.includes(kind)) throw new HttpError(400, 'Unknown seat type');
        if (kind === 'human' && !room.seats[i].user) throw new HttpError(409, 'Nobody has sat there; it stays a CPU');
        if (kind === 'human' && (room.seats[i].forfeited || s.players[i].forfeited)) throw new HttpError(409, 'That player forfeited; the seat stays a CPU');
        s.players[i].cpu = kind === 'human' ? null : kind;
        return save(s, [], room.seats.map((x, j) => (j === i ? { ...x, kind } : x)));
      }

      case 'forfeit': {
        const s = playing(l);
        if (seat < 0) throw new HttpError(403, 'You are watching this game');
        if (room.seats[seat].forfeited || s.players[seat].forfeited) throw new HttpError(409, 'You already forfeited');
        try { engine.forfeitMut(s, seat); } catch (e) { throw new HttpError(422, (e as Error).message); }
        const kind = s.players[seat].cpu ?? 'normal';
        return save(s, [{ seat, a: { t: 'forfeit' } }], room.seats.map((x, j) => (j === seat ? { ...x, kind, forfeited: true } : x)));
      }

      default:
        throw new HttpError(400, 'Unknown request');
    }
  }

  return { handle, noticesFor, patchFor };
}
