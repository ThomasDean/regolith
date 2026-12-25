// Hedgerow: state, actions, events and constants. Plain JSON throughout (see src/kit/engine.ts).
import type { BasePlayer, BaseState } from '../../kit/engine';

// ---------------------------------------------------------------- words of the game

export type Layer = 'crown' | 'thicket' | 'bank';
export type Hour = 'dawn' | 'day' | 'dusk';
export type Forage = 'berry' | 'seed' | 'grub';
export type Kin = 'singer' | 'finch' | 'climber' | 'strider' | 'hunter';

/** top to bottom: a space's index is layer * STATIONS + station */
export const LAYERS: Layer[] = ['crown', 'thicket', 'bank'];
export const HOURS: Hour[] = ['dawn', 'day', 'dusk'];
export const FORAGE: Forage[] = ['berry', 'seed', 'grub'];
export const KINS: Kin[] = ['singer', 'finch', 'climber', 'strider', 'hunter'];

export const STATIONS = 5;
export const SPACES = 15;
export const LANE = 4;
export const START_HAND = 5;
/** Forage to begin with: everyone but the first player gets a little more, which evens out going first. */
export const START_FORAGE: Record<'first' | 'others', Record<Forage, number>> = { first: { berry: 1, seed: 1, grub: 1 }, others: { berry: 2, seed: 1, grub: 1 } };
export const HAND_LIMIT = 8;
/** turns each player takes in spring, summer, autumn and winter */
export const TURNS = [6, 6, 5, 4];
/** points for 1st, 2nd and 3rd in the tally that ends spring, summer and autumn */
export const TALLY_POINTS = [[5, 3, 1], [6, 3, 1], [7, 4, 2]];
export const LINK_POINTS = 2;
/** forage each bird eats at year's end, less 1 for each of its links */
export const WINTER_MEAL = 2;
/** leftover forage: one point per this many */
export const FORAGE_PER_POINT = 3;

export const layerOf = (space: number): Layer => LAYERS[Math.floor(space / STATIONS)];
export const stationOf = (space: number) => space % STATIONS;
export const spaceAt = (layer: Layer, station: number) => LAYERS.indexOf(layer) * STATIONS + station;

/** An amount of forage: missing kinds are none. */
export type Purse = Partial<Record<Forage, number>>;
export type Cost = Partial<Record<Forage | 'any', number>>;

// ---------------------------------------------------------------- cards

/** One thing an ability does. `of` lists the forage you may choose from. */
export type Effect =
  | { k: 'gain'; of: Forage[]; n: number }
  | { k: 'draw'; n: number }
  /** put forage from the common stock on this bird: 1 point each, and it can eat it in winter */
  | { k: 'store'; n: number }
  /** gain one for each bird of a kin beside this one */
  | { k: 'near'; kin: Kin; of: Forage[] }
  /** gain one for each link this bird has */
  | { k: 'perLink'; of: Forage[] }
  /** may give one forage for two of a kind */
  | { k: 'swap'; to: Forage }
  /** sing the song of a bird beside this one, as if it were this one's */
  | { k: 'copy' }
  /** everyone gains one; you gain one more */
  | { k: 'all'; what: Forage | 'card' };

/** Points at the end of the game, for the whole hedge as it stands. */
export type EndRule =
  /** each other bird of a kin */
  | { k: 'kin'; kin: Kin; pts: number }
  /** each other bird of an hour */
  | { k: 'hour'; hour: Hour; pts: number }
  /** each bird in a layer (this one too, if it's there) */
  | { k: 'layer'; layer: Layer; pts: number }
  /** each bird beside this one */
  | { k: 'beside'; pts: number }
  /** each different kin */
  | { k: 'kins'; pts: number }
  /** each bird with both its links */
  | { k: 'both'; pts: number }
  /** one point for every `per` links */
  | { k: 'links'; per: number };

export type Ability =
  /** its song: happens when its hour is called */
  | { on: 'wake'; do: Effect }
  | { on: 'arrive'; do: Effect }
  | { on: 'end'; rule: EndRule };

export interface Bird {
  id: string;
  name: string;
  kin: Kin;
  hour: Hour;
  layers: Layer[];
  cost: Cost;
  points: number;
  /** what it feeds on (for a hunter, what draws its prey): a link if its station's plant grows it */
  food: Forage;
  /** the kin it likes beside it: a link if one is there */
  company: Kin | null;
  ability: Ability;
  /** one true sentence, at most 90 characters */
  note: string;
}

export interface Plant { id: string; name: string; grows: Forage; note: string }

// ---------------------------------------------------------------- state

export interface HOptions {
  /** no bird goes hungry in winter */
  gentle: boolean;
}

export interface Tenant {
  id: string;
  /** forage stored on it */
  stored: number;
  /** went hungry in winter and flew south: worth half its printed points */
  away?: boolean;
}

export interface HPlayer extends BasePlayer {
  hand: string[];
  forage: Record<Forage, number>;
  /** 15 spaces, index = layer * 5 + station */
  hedge: (Tenant | null)[];
  /** the plant at the foot of each station */
  plants: string[];
  /** points from each season's tally so far */
  tallyPoints: number[];
}

/** Why something was gained: the hour's gift, a song, an arrival, a rival's shared ability, or answering a rival's call. */
export type Why = 'gift' | 'wake' | 'arrive' | 'shared' | 'answer';

/** Steps still to do in this turn, in order. Everything here is for the active player. */
export type Task =
  | { k: 'gain'; of: Forage[]; n: number; why: Why; space: number | null }
  | { k: 'draw'; n: number; why: Why; space: number | null }
  /** store 1 on each of up to n birds, none of them twice */
  | { k: 'store'; n: number; done: number[] }
  | { k: 'sing'; space: number; again: boolean }
  | { k: 'arrive'; space: number }
  /** rivals answer the call */
  | { k: 'reply'; hour: Hour }
  | { k: 'trim' }
  | { k: 'end' };

/** One answer. The detail fields say what it does. */
export interface ChoiceOption {
  label: string;
  /** gain: all the forage you'd get */
  gain?: Purse;
  /** swap: the forage you'd give */
  give?: Forage;
  /** draw: this lane slot, or 'deck' */
  draw?: number | 'deck';
  /** the bird concerned: in the lane, or in your hedge */
  card?: string;
  /** store: the bird to store on. copy: the neighbour to copy. */
  space?: number;
}

export interface Choice {
  kind: 'gain' | 'draw' | 'store' | 'swap' | 'copy';
  /** always the active player */
  pid: number;
  /** one line, e.g. "Choose 3 forage" */
  prompt: string;
  options: ChoiceOption[];
  /** may be skipped with `choice: null` */
  optional: boolean;
  why: Why;
  /** the bird asking, or null for the hour itself */
  space: number | null;
  /** gain: how many, and from which kinds. `options` lists every mix. */
  pick?: { of: Forage[]; n: number };
  /** swap: what you'd get */
  gets?: Purse;
}

export interface HState extends BaseState {
  game: 'hedgerow';
  players: HPlayer[];
  options: HOptions;
  /** the next card is the last one */
  deck: string[];
  discard: string[];
  /** face up; always 4 unless the cards run out */
  lane: string[];
  /** the last hour anyone called: it lights the scene */
  lastHour: Hour | null;
  /** the tallies that end spring, summer and autumn */
  tallies: string[];
  /** turns each player has left this season, counting one in progress */
  turnsLeft: number;
  active: number;
  /** who started this season */
  first: number;
  queue: Task[];
  choice: Choice | null;
  /** what this turn has brought the active player so far (a swap can make a kind negative) */
  haul: { forage: Purse; cards: number; stored: number };
  events: HEvent[];
}

// ---------------------------------------------------------------- actions

export type HAction =
  /** a bird from hand into an empty space; `pay` is exactly what is spent (see autoPay) */
  | { t: 'lure'; card: string; space: number; pay: Purse }
  | { t: 'call'; hour: Hour }
  /** an index into `choice.options`, or null to skip an optional one */
  | { t: 'answer'; choice: number | null }
  /** only when `mustDiscard(s)` is above 0 */
  | { t: 'discard'; card: string };

// ---------------------------------------------------------------- events

/** `food`: from its station's plant. `company`: from the bird in space `from`. */
export interface Link { space: number; why: 'food' | 'company'; from: number | 'plant' }

export interface TallyRow { pid: number; value: number; /** 1-based; 0 when it scored nothing */ place: number; points: number }

/**
 * What the last action did, in the order it happened. A turn with choices spreads over several
 * actions: a song starts in one list and the gain its answer brought is in the next, so every gain
 * names its own `space` and can be animated by itself. `space` null means it came from the hour.
 */
export type HEvent =
  /** a season begins (round 1 to 4) */
  | { e: 'season'; round: number; first: number }
  /** `points`: what the score went up by at once (printed points, links, end rules) */
  | { e: 'lure'; pid: number; card: string; space: number; pay: Purse; points: number }
  /** a new link, for the bird lured or a neighbour that likes it (nothing in the game breaks one) */
  | { e: 'link'; pid: number; space: number; why: 'food' | 'company'; from: number | 'plant' }
  /** `songs`: the spaces that will sing, in order, one entry for each time */
  | { e: 'call'; pid: number; hour: Hour; was: Hour | null; songs: number[] }
  | { e: 'sing'; pid: number; space: number; card: string; /** the second time, for having both links */ again: boolean }
  /** the bird at `space` sings the song of the one at `from` */
  | { e: 'copy'; pid: number; space: number; from: number }
  /** with why 'answer', `space` is the rival's own bird that answered; with 'shared', the active player's */
  | { e: 'gain'; pid: number; got: Purse; why: Why; space: number | null }
  /** forage given up for a swap; the gain follows */
  | { e: 'give'; pid: number; gave: Purse; space: number }
  /** card is '?' to rivals when it came from the deck; `from` a number is a lane slot */
  | { e: 'draw'; pid: number; card: string; from: number | 'deck'; why: Why; space: number | null }
  /** onto the bird at `space`, by its own ability or (why 'gift') by dusk */
  | { e: 'store'; pid: number; space: number; n: number; why: Why }
  /** a new card in one lane slot */
  | { e: 'refill'; slot: number; card: string }
  /** a new season: the old lane goes and a new one is dealt */
  | { e: 'sweep'; gone: string[]; lane: string[] }
  | { e: 'shuffle'; cards: number }
  | { e: 'discard'; pid: number; card: string }
  /** rows best first */
  | { e: 'tally'; round: number; tally: string; rows: TallyRow[] }
  /** year's end, bird by bird: it stays, having eaten this much from its own store and your supply (0 and 0: its links were enough) */
  | { e: 'feed'; pid: number; space: number; card: string; store: number; supply: number }
  /** not enough to eat: it flies south */
  | { e: 'away'; pid: number; space: number; card: string; lost: number }
  | { e: 'forfeit'; pid: number }
  /** `pid` is now to move */
  | { e: 'turn'; pid: number }
  | { e: 'end' };
