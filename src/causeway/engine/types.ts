// Causeway: rival companies lay track across Texas and carry its mail.
// State, actions, events and the numbers of the game. The map itself is in map.ts.
import type { BasePlayer, BaseState, Level } from '../../kit/engine';

export type { Level };

// ---------------------------------------------------------------- the map's words

/** the country a link crosses, which is also the suit of the cards that build it */
export type Terrain = 'prairie' | 'pines' | 'desert' | 'hills' | 'coast';
export const TERRAINS: Terrain[] = ['prairie', 'pines', 'desert', 'hills', 'coast'];
export const TERRAIN_NAMES: Record<Terrain | 'open' | 'crew', string> = {
  prairie: 'Prairie', pines: 'Pines', desert: 'Desert', hills: 'Hills', coast: 'Coast', open: 'Open country', crew: 'Crew',
};
/** how a link is drawn: a trestle crosses a river or a bay, a ferry runs along the Gulf */
export type Kind = 'rail' | 'trestle' | 'ferry';
export type Point = [number, number];

export type TownId = string;
export type LinkId = string;
export type RegionId = 'panhandle' | 'west' | 'hill' | 'north' | 'piney' | 'gulf' | 'south';

/** `x`, `y` and `angle` (degrees) are where its name could be lettered on the map */
export interface Region { id: RegionId; name: string; x: number; y: number; angle: number }

export interface Town {
  id: TownId;
  name: string;
  x: number;
  y: number;
  region: RegionId;
  /** where its name reads best: offset from the town to the near edge (or middle) of the text, and how the text sits */
  label: { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' };
}

export interface Link {
  id: LinkId;
  a: TownId;
  b: TownId;
  /** `open` country takes any one suit */
  terrain: Terrain | 'open';
  kind: Kind;
  /** 1-5 sections: cards to play (before the weather) and pieces to lay */
  length: number;
  /** 1, or 2 where two companies may build side by side */
  slots: 1 | 2;
  /** the two control points of the cubic curve that runs from town `a` to town `b` */
  path: [Point, Point];
}

// ---------------------------------------------------------------- cards

export type Suit = Terrain | 'crew';
export const SUITS: Suit[] = [...TERRAINS, 'crew'];
export const PER_SUIT = 12;
export const CREW = 10;
/** a works card's id: suit and which copy, like `pines-5` or `crew-2` (copies are all alike) */
export type Work = string;

/** a mailbag or a charter: two towns to join */
export interface Post { id: string; a: TownId; b: TownId; points: number }
export type Bag = Post;
export type Charter = Post;

// ---------------------------------------------------------------- the numbers

export const PIECES = 32;
export const START_HAND = [4, 6, 7, 8];
export const HAND_LIMIT = 14;
export const WAGONS = 3;
/** cards on each wagon at the start, and straight after one is taken */
export const WAGON_START = 2;
export const WAGON_LOAD = 1;
export const WAGON_MAX = 4;
export const DECK_DRAW = 3;
export const TOLL = 2;
export const MAIL_OPEN = 4;
export const DEALT = 4;
export const KEEP_FIRST = 2;
export const PROSPECT = 3;
export const KEEP_LATER = 1;
/** the game winds up when someone finishes a turn with this many pieces or fewer */
export const LAST_PIECES = 3;
/** by length; index 0 unused */
export const LINK_POINTS = [0, 1, 3, 5, 8, 12];
/** by how many regions one joined-up part of a network touches */
export const REGION_POINTS = [0, 0, 0, 3, 6, 10, 15, 21];
export const LINE_POINTS = 8;

// ---------------------------------------------------------------- state

export type Part = 'links' | 'mail' | 'tolls' | 'charters' | 'regions' | 'line';
export const PARTS: Part[] = ['links', 'mail', 'tolls', 'charters', 'regions', 'line'];

export interface COptions {
  /** each day one terrain costs a card less and another a card more */
  weather: boolean;
}

export interface Day { fair: Terrain; foul: Terrain }

export interface CPlayer extends BasePlayer {
  /** works card ids in the order they came; `?` each when hidden */
  hand: Work[];
  pieces: number;
  /** `kept` is false only while its owner is still choosing; ids are `?` when hidden */
  charters: { id: string; kept: boolean }[];
  /** ids of mailbags delivered, in order */
  bags: string[];
  points: Record<Part, number>;
}

/** Something the decider must settle before play goes on. */
export type Choice =
  /** keep at least `min` of `ids` (`?` each when hidden); `opening` for the ones dealt at the start */
  | { kind: 'charters'; pid: number; ids: string[]; min: number; opening: boolean }
  /** put back `n` cards to get down to the hand limit */
  | { kind: 'discard'; pid: number; n: number };

export interface CState extends BaseState {
  options: COptions;
  players: CPlayer[];
  /** works cards, top last */
  deck: Work[];
  discard: Work[];
  /** what's loaded on each of the three wagons */
  wagons: Work[][];
  /** which wagons somebody has taken from this round */
  taken: boolean[];
  weather: null | (Day & { next: Day });
  /** for every link, who built each slot; null while it's open */
  built: Record<LinkId, (number | null)[]>;
  /** face-up mailbags */
  mail: Bag[];
  /** ids, top last */
  bagDeck: string[];
  charterDeck: string[];
  active: number;
  first: number;
  /** turns still to be taken once someone is down to their last pieces; null before that */
  lastLap: number | null;
  choice: Choice | null;
  /** cards turned or drawn from any deck so far, so undo knows when something new was seen */
  drawn: number;
  /** what the last action did, in order */
  events: CEvent[];
}

// ---------------------------------------------------------------- actions

export type Source = 0 | 1 | 2 | 'deck';

export type CAction =
  | { t: 'gather'; from: Source }
  | { t: 'build'; link: LinkId; slot: number; cards: Work[] }
  | { t: 'prospect' }
  | { t: 'keep'; ids: string[] }
  | { t: 'discard'; cards: Work[] };

// ---------------------------------------------------------------- events

/** One link of a delivery, in travelling order. `owner` isn't the sender on the link that used running rights. */
export interface RouteStep { link: LinkId; slot: number; owner: number; from: TownId; to: TownId }

/** What just happened, in order. Ids are `?` for anyone who may not see them. */
export type CEvent =
  /** cards into a hand, from a wagon or (hidden from rivals) the deck */
  | { t: 'gather'; pid: number; from: Source; cards: Work[] }
  /** cards onto a wagon: `emptied` straight after it was taken, `waiting` at the end of a round nobody took it */
  | { t: 'load'; wagon: number; cards: Work[]; why: 'emptied' | 'waiting' }
  /** the discards became a new deck of `n` cards */
  | { t: 'reshuffle'; n: number }
  /** a link laid with `cards`; `pieces` left afterwards */
  | { t: 'build'; pid: number; link: LinkId; slot: number; cards: Work[]; points: number; pieces: number }
  /** a mailbag delivered along `route`, which runs from the bag's `a` to its `b`; `place` is where it lay */
  | { t: 'mail'; pid: number; bag: string; place: number; route: RouteStep[]; points: number; toll: { pid: number; link: LinkId; points: number } | null }
  /** a mailbag place filled again */
  | { t: 'bag'; place: number; bag: string }
  /** charters drawn to choose from */
  | { t: 'charters'; pid: number; ids: string[] }
  | { t: 'kept'; pid: number; ids: string[]; returned: number }
  | { t: 'discard'; pid: number; cards: Work[] }
  /** a new day begins, with its weather if that's in play */
  | { t: 'day'; round: number; weather: CState['weather'] }
  /** `pid` is down to `pieces`: everyone has one more turn, `turns` in all */
  | { t: 'lastLap'; pid: number; pieces: number; turns: number }
  | { t: 'forfeit'; pid: number }
  /** final scoring, part by part, seat by seat */
  | { t: 'charter'; pid: number; id: string; done: boolean; points: number; route: RouteStep[] }
  | { t: 'regions'; pid: number; regions: RegionId[]; points: number }
  /** the longest continuous line: its links in order, its length in sections; `points` only for the leaders */
  | { t: 'line'; pid: number; links: LinkId[]; sections: number; points: number }
  | { t: 'over'; order: number[] };
