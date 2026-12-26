// Browser side of online play for kit games: lobby calls go to the game's own schema, moves to
// its `<game>-play` Edge Function. Knows nothing about any game's rules, so the hub can use it.
import { sb } from '../cloud';
import { must, roomsClient } from '../shell/rooms';
import type { BaseAction, BaseState } from './engine';
import type { KitReply, KitRequest, KitRoom, SeatKind } from './protocol';

export interface SeatDraft { kind: SeatKind; name: string; color: string; user?: string | null }

export function kitClient(id: string) {
  const rooms = roomsClient<KitRoom>(id, `${id}-play`);
  const db = () => sb().schema(id);
  return {
    ...rooms,
    create: (seats: SeatDraft[], settings: object): Promise<{ id: string; code: string }> => must(db().rpc('create_room', { p_seats: seats, p_settings: settings })),
    update: async (room: string, seats: SeatDraft[], settings?: object) => {
      await must(db().rpc('update_room', { p_room: room, p_seats: seats, ...(settings ? { p_settings: settings } : {}) }));
    },
    send: <S extends BaseState, A extends BaseAction>(req: KitRequest<A>) => rooms.play<KitRequest<A>, KitReply<S>>(req),
    joinLink: (code: string) => `${window.location.origin}/${id}?join=${code}`,
  };
}
export type KitClient = ReturnType<typeof kitClient>;
