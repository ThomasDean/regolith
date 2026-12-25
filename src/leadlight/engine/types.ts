// Leadlight's state, actions, events and numbers. Types and constants only: geometry is in
// panes.ts (re-exported by window.ts), rules in game.ts.
import type { BasePlayer, BaseState } from '../../kit/engine';

// ---------------------------------------------------------------- glass

export const COLOURS = ['amber', 'rose', 'cobalt', 'moss', 'violet'] as const;
export type Colour = (typeof COLOURS)[number];
/** a shard: one of the five colours, or clear (which pays for any colour) */
export type Glass = Colour | 'clear';
export const GLASS: readonly Glass[] = [...COLOURS, 'clear'];
export type Counts = Record<Glass, number>;

/** The symbol etched on each piece, so colour is never the only signal. */
export const SYMBOL: Record<Glass, 'sun' | 'petal' | 'wave' | 'leaf' | 'star' | 'diamond'> = {
  amber: 'sun', rose: 'petal', cobalt: 'wave', moss: 'leaf', violet: 'star', clear: 'diamond',
};
export const GLASS_NAME: Record<Glass, string> = {
  amber: 'amber', rose: 'rose', cobalt: 'cobalt', moss: 'moss', violet: 'violet', clear: 'clear',
};

// ---------------------------------------------------------------- numbers

export const FIRINGS = 5;
/** Kilns lit for this many players: 4, 5 or 6. `s.kilns.length` in a game. Fewer players share fewer, fuller kilns. */
export const kilnsFor = (players: number): number => players + 2;
/** shards dealt to the kilns each firing, per player */
export const SHARDS_EACH = 5;
export const PER_COLOUR = 26;
export const CLEARS = 10;
/** every shard in the game, wherever it is */
export const ALL_SHARDS = PER_COLOUR * COLOURS.length + CLEARS;
/** the most the offcuts bin holds */
export const BIN_SIZE = 6;
/** shards each firing adds to the bin from the bag, up to its size */
export const binFill = (players: number): number => players + 1;
/** shards a player may keep from one firing to the next */
export const KEEP = 4;
export const EMBER = 4;
export const PRISM = 3;
/** panes beyond this many score one more point each */
export const FINISH_FROM = 12;
/** a field: a player's largest group of touching panes in a colour, if it has this many; it scores a point a pane */
export const FIELD_FROM = 3;
/** fields in this many colours score a bonus */
export const FIELD_COLOURS = 4;
export const FIELD_BONUS = 6;

// ---------------------------------------------------------------- state

/** Where points come from. `cracks` is zero or less; the rest are zero or more. */
export const PARTS = ['panes', 'embers', 'prisms', 'fields', 'commissions', 'finish', 'cracks'] as const;
export type Part = (typeof PARTS)[number];

/** What a joint becomes when its third pane is glazed. */
export type JointKind = 'ember' | 'prism' | 'dull';

export interface LOptions { commissions: boolean }

export interface LPlayer extends BasePlayer {
  /** shards on the player's rack: open to everyone */
  glass: Counts;
  /** 19 panes by id (see PANES): the colour glazed there, or null */
  window: (Colour | null)[];
  /** out for this firing */
  passed: boolean;
  /** running score by part, always up to date: `fields` and `finish` grow as panes are glazed, so the total is what the player would finish with now */
  points: Record<Part, number>;
}

/** A commission on the table. `doneBy` is in the order players met it: the first scored more. */
export interface LCommission { id: string; doneBy: number[] }

/**
 * A decision inside a turn. `offcut`: take a shard from the bin, `left` still to take.
 * `keep`: say which `left` shards to keep; the rest crack.
 */
export interface LChoice { kind: 'offcut' | 'keep'; pid: number; left: number }

export interface LState extends BaseState {
  game: 'leadlight';
  options: LOptions;
  players: LPlayer[];
  /** 4, 5 or 6 kilns (see kilnsFor); an empty one stays empty until the next firing */
  kilns: Glass[][];
  /** What's still in the bag, by kind. Open knowledge (anyone could count it); what comes out next is chance. */
  bag: Counts;
  /** glass paid for panes or cracked, which refills the bag */
  spent: Counts;
  /** the offcuts bin: up to 6 shards, oldest first */
  bin: Glass[];
  commissions: LCommission[];
  /** whose turn it is (see also `choice`; `decider(s)` combines the two) */
  active: number;
  /** who went first this firing */
  first: number;
  /** who emptied the last kiln this firing, and so goes first in the next; null until it happens */
  emptied: number | null;
  choice: LChoice | null;
  events: LEvent[];
}

// ---------------------------------------------------------------- actions

export type LAction =
  /** take all of `colour` (and any clear) from a kiln; `colour` is 'clear' only when nothing else is there */
  | { t: 'draw'; kiln: number; colour: Glass }
  /** glaze `pane` in `colour`, paying `clear` of its weight in clear shards and the rest in the colour */
  | { t: 'glaze'; pane: number; colour: Colour; clear: number }
  | { t: 'pass' }
  /** answers an `offcut` choice */
  | { t: 'offcut'; glass: Glass }
  /** answers a `keep` choice: exactly the shards to keep */
  | { t: 'keep'; glass: Glass[] };

// ---------------------------------------------------------------- events

/**
 * What the last applied action did, in the order it happened. Usual shapes:
 *   draw:  draw, then offcut if it emptied the kiln
 *   glaze: glaze, joint*, field?, fourFields?, commission*, finished?, offcut*
 *   pass:  pass, crack? (or a `keep` choice opens, and `crack` comes with its answer)
 * An `offcut` here is an automatic one; when there's something to choose, a choice opens and the
 * `offcut` comes with its answer. Any of these can be followed by other players' automatic `pass`
 * and `crack`, then by the next firing's `firing`, or by `end`. A new game starts with one `firing`.
 */
export type LEvent =
  /** Shards from a kiln to the player's rack. `glass` is every shard taken: all of `colour`, then any clear. `left`: shards still in the kiln (0: it goes dark). */
  | { k: 'draw'; pid: number; kiln: number; colour: Glass; glass: Glass[]; left: number }
  /** A pane is laid. `paid`: shards from the rack to spent glass. `points` is its weight, `finish` 1 if it was beyond the 12th. */
  | { k: 'glaze'; pid: number; pane: number; colour: Colour; paid: Glass[]; points: number; finish: number }
  /** The pane just laid completed this joint (an index into JOINTS). */
  | { k: 'joint'; pid: number; joint: number; pane: number; kind: JointKind; points: number }
  /** The pane just laid started or grew the player's field in this colour. `panes`: the whole field now. `points`: what it added. */
  | { k: 'field'; pid: number; colour: Colour; panes: number[]; points: number }
  /** The player now has fields in four colours: the bonus. `colours`: which. */
  | { k: 'fourFields'; pid: number; colours: Colour[]; points: number }
  /** A commission met. `slot`: its place in `s.commissions`. */
  | { k: 'commission'; pid: number; slot: number; id: string; first: boolean; points: number }
  /** A shard from the bin to the rack, for emptying a kiln or for a dull joint. `at`: its place in the bin just before. `auto`: there was nothing to choose. */
  | { k: 'offcut'; pid: number; glass: Glass; at: number; auto: boolean }
  /** All 19 panes are glazed: the game ends with this firing. */
  | { k: 'finished'; pid: number }
  /** Out for this firing. `auto`: nothing left to do, so the game did it for them. */
  | { k: 'pass'; pid: number; auto: boolean }
  /** Shards beyond the four kept, from the rack to spent glass. `points` is zero or less. */
  | { k: 'crack'; pid: number; glass: Glass[]; points: number }
  /** The kilns are filled for firing `round`. `kilns`: as dealt. `bin`: shards added at the end of the offcuts bin. `refilled`: spent glass went back in the bag for it. */
  | { k: 'firing'; round: number; first: number; kilns: Glass[][]; bin: Glass[]; refilled: boolean }
  /** Game over. `order`: player ids, best first. */
  | { k: 'end'; order: number[] };
