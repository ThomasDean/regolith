// Development only (open a game at #online-sim): the real referee in the browser with an
// in-memory store, so online play can be tried without Supabase. Two human seats share this
// tab; switch between them with the bar at the top.
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { BaseAction, BaseState } from '../engine';
import { KIT_GAMES } from '../games';
import type { KitRequest, KitRoom } from '../protocol';
import { makeReferee, type SavePatch, type Store } from '../referee';
import { PLAYER_COLORS } from '../../ui/format';
import { GameScreen } from './GameScreen';
import { useOnlineLink } from './Online';
import type { GameUi } from './types';

const ROOM = '00000000-0000-4000-8000-0000000f517e';

class MemStore<S, A> implements Store<S, A> {
  room: KitRoom;
  state: S | null = null;
  listeners = new Set<() => void>();
  constructor(room: KitRoom) { this.room = room; }
  async load() { return structuredClone({ room: this.room, state: this.state }); }
  async save(_id: string, version: number, p: SavePatch<S, A>) {
    if (version !== this.room.version) return null;
    this.room = { ...this.room, version: version + 1, status: p.status, phase: p.phase, round: p.round, decider: p.decider, waiting: p.waiting, seats: p.seats ?? this.room.seats };
    this.state = structuredClone(p.state);
    setTimeout(() => this.listeners.forEach((f) => f()), 30);
    return this.room.version;
  }
}

export function OnlineSim<S extends BaseState, A extends BaseAction, O extends object>({ ui }: { ui: GameUi<S, A, O> }) {
  const [as, setAs] = useState('u0');
  const store = useMemo(() => new MemStore<S, A>({
    id: ROOM, code: 'SIM567', host: 'u0', status: 'lobby', members: ['u0', 'u1'], settings: {}, version: 0, phase: null, round: null, decider: null, waiting: [], updated_at: new Date().toISOString(),
    seats: [
      { kind: 'human', name: 'Tom', color: PLAYER_COLORS[0], user: 'u0' },
      { kind: 'human', name: 'Ana', color: PLAYER_COLORS[1], user: 'u1' },
      { kind: 'normal', name: ui.cpuNames[0], color: PLAYER_COLORS[2], user: null },
    ],
  }), [ui]);
  const referee = useMemo(() => makeReferee(ui.engine, KIT_GAMES[ui.id].roundLabel), [ui]);
  const [row, setRow] = useState(store.room);
  useEffect(() => {
    const f = () => setRow(store.room);
    store.listeners.add(f);
    referee.handle({ op: 'start', room: ROOM }, 'u0', store);
    return () => { store.listeners.delete(f); };
  }, [store, referee]);
  if (row.status === 'lobby') return <p className="kg-note kg-wait">Starting…</p>;
  return (
    <>
      <div className="kg-sim" role="toolbar" aria-label="Simulated players">
        {['u0', 'u1'].map((u, i) => <button key={u} type="button" aria-pressed={as === u} onClick={() => setAs(u)}>{store.room.seats[i].name}</button>)}
      </div>
      {['u0', 'u1'].map((u) => <div key={u} hidden={as !== u} data-seat={u}><Seat ui={ui} row={row} uid={u} call={(r) => referee.handle(r, u, store)} /></div>)}
    </>
  );
}

function Seat<S extends BaseState, A extends BaseAction, O extends object>({ ui, row, uid, call }: { ui: GameUi<S, A, O>; row: KitRoom; uid: string; call: (r: KitRequest<A>) => ReturnType<ReturnType<typeof makeReferee<S, A, O>>['handle']> }) {
  const stable = useCallback(call, [uid]); // eslint-disable-line react-hooks/exhaustive-deps
  const { link, err } = useOnlineLink<S, A>(row, uid, stable);
  return link ? <GameScreen ui={ui} id={row.id} initial={link.view} online={link} /> : <p className="kg-note kg-wait">{err ?? 'Waiting…'}</p>;
}
