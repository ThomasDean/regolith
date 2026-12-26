// The Supabase Edge Function for any kit game: its engine behind the shared referee, with rooms
// in the game's own schema. Each game's entry (leadlight-edge.ts…) is one line around this.
import { makeReferee, type SavePatch, type Store } from '../src/kit/referee';
import type { BaseAction, BaseState, GameEngine } from '../src/kit/engine';
import type { KitRequest } from '../src/kit/protocol';
import { notify, rpc, serve, VAPID } from './common';

export function serveGame<S extends BaseState, A extends BaseAction, O extends object>(engine: GameEngine<S, A, O>, roundLabel: (r: number) => string) {
  const { handle } = makeReferee(engine, roundLabel);
  const store: Store<S, A> = {
    ...(VAPID ? { notify } : {}),
    load: (room) => rpc('srv_load', { p_room: room }, engine.id),
    save: (room, version, p: SavePatch<S, A>) => rpc('srv_save', {
      p_room: room, p_version: version, p_state: p.state, p_actions: p.actions, p_status: p.status,
      p_phase: p.phase, p_round: p.round, p_decider: p.decider, p_waiting: p.waiting, p_seats: p.seats,
    }, engine.id),
  };
  serve((body, uid) => handle(body as KitRequest<A>, uid, store));
}
