import type { Action, GameState, Prompt } from '../../engine/types';
import type { Queue } from '../turn';

/** Everything the phone table needs from the running game (see Game.tsx). */
export interface TableProps {
  /** the game the controls act on: your draft, or the live game */
  s: GameState;
  /** what is on show: the same, or a replayed moment */
  view: GameState;
  /** the player at this device; null while watching or between players */
  viewer: number | null;
  /** it's your move and nothing is waiting to be answered */
  canPlay: boolean;
  /** it's your move, whatever the phase */
  canAct: boolean;
  act: (a: Action) => void;
  /** makes a move, then answers the question it leads to */
  actThen: (a: Action, then: (next: GameState) => Action | null) => void;
  spacePrompt: Extract<Prompt, { kind: 'space' }> | null;
  queue?: Queue;
  /** your turn so far, if anything in it is still unconfirmed */
  draft: { steps: number; ready: boolean; undo: () => void; confirm: () => void } | null;
  /** what the dock says while nobody at this device is playing */
  idle: string;
  /** a line about something you're waiting for */
  note: string | null;
  error: string | null;
  clearError: () => void;
  catchUp: { n: number; replay: () => void; dismiss: () => void } | null;
  fresh: string[];
  pulse: { kind: 'temp' | 'oxy' | 'ocean'; key: number } | null;
  sell: () => void;
  replaying: boolean;
  head: HeadProps;
}

export interface HeadProps {
  gen: number;
  status: { text: string; short?: string; color: string };
  unread: number;
  openLog: () => void;
  /** jumps to the next game waiting on you */
  next: React.ReactNode;
  /** settings and game controls, shown in the menu */
  menu: React.ReactNode;
}
