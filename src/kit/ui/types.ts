import type { ComponentType } from 'react';
import type { BaseAction, BaseState, GameEngine } from '../engine';
import type { KitGameId } from '../labels';

/** What a game's table gets. It draws the state and calls `act`; everything else is the shell's. */
export interface TableProps<S extends BaseState, A extends BaseAction> {
  s: S;
  /** the state before the last move (null at first, after undo, or when moves were missed), to animate from */
  prev: S | null;
  /** the seat this screen belongs to right now, whose secrets may show; null when only watching */
  viewer: number | null;
  /** the viewer must decide, and nothing is being sent: show controls */
  myTurn: boolean;
  /** online: a move is on its way to the server */
  sending: boolean;
  online: boolean;
  /** ms between CPU moves; keep animations of a CPU's move shorter than this */
  pace: number;
  act: (a: A) => void;
}

export interface OptionsProps<O> { value: O; onChange: (o: O) => void; disabled?: boolean }

export interface GameUi<S extends BaseState, A extends BaseAction, O extends object> {
  id: KitGameId;
  engine: GameEngine<S, A, O>;
  tagline: string;
  /** names offered to CPU seats, at least 4 */
  cpuNames: string[];
  /** players hold secrets: several humans on one device get a "pass the device" screen between turns */
  secrets: boolean;
  Table: ComponentType<TableProps<S, A>>;
  /** the illustrated rules, shown in a sheet */
  Rules: ComponentType;
  /** wide picture (16:9) at the top of the menu and the lobby */
  MenuArt: ComponentType;
  /** game options on the menu and in the lobby; leave out if there are none */
  Options?: ComponentType<OptionsProps<O>>;
  /** column headings for the `parts` in standings, in display order */
  parts: { key: string; label: string }[];
  /** one line for the top bar when a human must decide, e.g. "Choose a kiln" */
  prompt: (s: S) => string;
}
