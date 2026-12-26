// Shapes shared by the online client and the referee, for every kit game.
import type { BaseAction, BaseState, Level } from './engine';
import type { BaseRoom } from '../shell/rooms';

export type SeatKind = 'human' | 'open' | Level;
export interface SeatRow { kind: SeatKind; name: string; color: string; user: string | null; forfeited?: boolean }

export interface KitRoom extends BaseRoom {
  seats: SeatRow[];
  /** the game's options, as the host set them (the referee cleans them before use) */
  settings?: Record<string, unknown>;
  phase: string | null;
  round: number | null;
  created_at?: string;
}

export type KitRequest<A extends BaseAction> =
  | { op: 'view'; room: string }
  | { op: 'start'; room: string }
  | { op: 'act'; room: string; action: A }
  | { op: 'advance'; room: string; version: number }
  | { op: 'seat'; room: string; seat: number; kind: 'human' | Level }
  | { op: 'forfeit'; room: string };

export interface KitReply<S extends BaseState> {
  room: KitRoom;
  /** your seat, or -1 when you're watching */
  seat: number;
  view: S | null;
}
