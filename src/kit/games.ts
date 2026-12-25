// The kit games, as far as the hub needs to know them: saves in this browser, rooms on the
// server, and what a round is called. No rules or screens here, so the hub's bundle stays small.
import { localStore, type LocalStore } from '../shell/localSaves';
import type { BaseState } from './engine';
import { kitClient, type KitClient } from './client';
import { KIT_LABELS, type KitGameId } from './labels';

export type { KitGameId };

export interface KitGame {
  id: KitGameId;
  roundLabel: (round: number) => string;
  saves: LocalStore<BaseState>;
  rooms: KitClient;
}

const game = (id: KitGameId): KitGame => {
  const roundLabel = KIT_LABELS[id];
  return {
    id,
    roundLabel,
    saves: localStore<BaseState>(`${id}-save`, (s) => ({
      over: s.phase === 'over', title: s.phase === 'over' ? 'Finished' : roundLabel(s.round), players: s.players.map((p) => p.name).join(', '),
    })),
    rooms: kitClient(id),
  };
};

export const KIT_GAMES: Record<KitGameId, KitGame> = { leadlight: game('leadlight'), hedgerow: game('hedgerow'), causeway: game('causeway') };
export const KIT_LIST: KitGame[] = Object.values(KIT_GAMES);
export const isKitGame = (id: string): id is KitGameId => id in KIT_GAMES;
