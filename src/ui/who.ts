// What to call each player. "You" is only clear when the screen belongs to one person: when
// several people pass one device round, everyone goes by name.
import { createContext, useContext } from 'react';
import { NEUTRAL, type GameState } from '../engine/types';

/** Set when several people play on this one device. */
export const SharedDevice = createContext(false);

/** Whether a player is the one person this screen belongs to. */
export const isMe = (s: GameState, pid: number, viewer: number | null, shared: boolean) => pid === viewer && !shared && !s.players[pid].cpu;

export function useWho(s: GameState, viewer: number | null) {
  const shared = useContext(SharedDevice);
  const me = (pid: number) => pid !== NEUTRAL && isMe(s, pid, viewer, shared);
  return { me, who: (pid: number) => (pid === NEUTRAL ? 'Neutral' : me(pid) ? 'You' : s.players[pid].name) };
}
