// The games on the site. Kept free of game code so the hub stays small; each game's screens
// load only when it's opened (see Root.tsx).
import type { KitGameId } from '../kit/labels';

export type GameId = 'regolith' | 'fathom' | KitGameId;

export interface GameInfo {
  id: GameId;
  name: string;
  path: string;
  /** the line above the blurb: what sort of game it is */
  kind: string;
  blurb: string;
  players: string;
  minutes: string;
  online: boolean;
}

export const GAME_INFO: Record<GameId, GameInfo> = {
  regolith: {
    id: 'regolith', name: 'Regolith', path: '/regolith', kind: 'Plays like Terraforming Mars',
    blurb: 'Raise the temperature, oxygen and oceans of a red planet while building a corporate engine of cards.',
    players: '2–5', minutes: '90–150', online: true,
  },
  fathom: {
    id: 'fathom', name: 'Fathom', path: '/fathom', kind: 'Plays like Finspan',
    blurb: 'Stock your own stretch of ocean with fish, from the sunlit shallows to the midnight deep, then send divers down to set it working.',
    players: '1–5', minutes: '40–70', online: true,
  },
  leadlight: {
    id: 'leadlight', name: 'Leadlight', path: '/leadlight', kind: 'Glass drafting and patterns',
    blurb: 'Draw coloured glass from the kilns, glaze your rose window, and make its joints, fields and patterns shine.',
    players: '2–4', minutes: '25–40', online: true,
  },
  hedgerow: {
    id: 'hedgerow', name: 'Hedgerow', path: '/hedgerow', kind: 'Bird engine building',
    blurb: 'Lure birds into your hedge, call the hours to set them singing, and seat them by good food and good company.',
    players: '2–4', minutes: '40–60', online: true,
  },
  causeway: {
    id: 'causeway', name: 'Causeway', path: '/causeway', kind: 'Rail and ferry routes',
    blurb: 'Lay track across Texas, from the Caprock to the Gulf, and carry the mail before your rivals do.',
    players: '2–4', minutes: '35–55', online: true,
  },
};

export const GAME_LIST: GameInfo[] = Object.values(GAME_INFO);
