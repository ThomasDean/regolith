// The one interface shared code uses to talk to a game. Hotseat play, CPU pacing, undo, saves,
// the online referee and the tests all go through it, so a new game only adds its own rules
// (an engine) and its own table (a UI definition, see ui/types.ts). Pure data, no DOM.

export type Level = 'easy' | 'normal' | 'hard';
export const LEVELS: Level[] = ['easy', 'normal', 'hard'];

export interface SeatSpec { name: string; color: string; cpu: Level | null }

export interface BasePlayer {
  id: number;
  name: string;
  color: string;
  cpu: Level | null;
  forfeited?: boolean;
}

export interface LogEntry { round: number; pid: number | null; text: string }

/** What every game's state has in common. The rest is the game's own. Plain JSON, always. */
export interface BaseState {
  game: string;
  v: number;
  /** the seeded generator's state: the only source of chance in the engine */
  rng: number;
  phase: 'play' | 'over';
  /** 1-based round, season, day… shown by the hub through `roundLabel` */
  round: number;
  /** goes up by one with every applied action */
  turn: number;
  players: BasePlayer[];
  log: LogEntry[];
  endedBy?: 'forfeit';
}

export interface BaseAction { t: string }

export interface Standing { pid: number; total: number; parts: Record<string, number> }

export interface GameEngine<S extends BaseState, A extends BaseAction, O extends object> {
  id: string;
  name: string;
  minSeats: number;
  maxSeats: number;
  create(seats: SeatSpec[], options: O, seed: number): S;
  /** Applies a move in place. Throws an Error with a message fit for the player if it isn't legal. */
  applyMut(s: S, a: A): void;
  /** Whose decision the game is waiting on. Exactly one seat at a time. */
  decider(s: S): number;
  /** Every legal action for the decider (never empty while the game is on). */
  legal(s: S): A[];
  /** A move for the decider. Uses only what that seat could know. Must finish within ~150 ms on `hard`. */
  cpu(s: S, level: Level): A;
  /** The seat gives up: it ranks last and a Normal CPU plays it out (see forfeitSeat below). */
  forfeitMut(s: S, pid: number): void;
  /** The game as this seat may see it (-1: someone watching). Hides decks, the seed and rivals' secrets. */
  view(s: S, seat: number): S;
  /** Untrusted options from a lobby or an old save, made valid. */
  cleanOptions(raw: unknown): O;
  /** Best first; forfeited seats last. */
  standings(s: S): Standing[];
  /** Whether going from `a` to `b` showed anyone something new (a drawn card…), so it can't be undone. */
  reveals(a: S, b: S): boolean;
}

/** Marks a hidden card or token in a view. */
export const HIDDEN = '?';

// ---------------------------------------------------------------- chance

/** mulberry32 over a state's `rng` field: the same seed always plays the same game. */
export function random(s: { rng: number }): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randInt = (s: { rng: number }, n: number) => Math.floor(random(s) * n);
export function shuffle<T>(s: { rng: number }, xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = randInt(s, i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function newSeed(): number {
  try { return crypto.getRandomValues(new Uint32Array(1))[0]; } catch { return Math.floor(Math.random() * 2 ** 32); }
}
/** A typed seed: a number as it is, anything else hashed. */
export const seedFrom = (text: string): number => {
  const t = text.trim();
  return /^\d+$/.test(t) ? Number(t) >>> 0 : [...t].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;
};

// ---------------------------------------------------------------- shared steps

export function log(s: BaseState, pid: number | null, text: string) {
  s.log.push({ round: s.round, pid, text });
  if (s.log.length > 160) s.log.splice(0, s.log.length - 160);
}

/**
 * The part of a forfeit every game shares. Returns true when the game must end now: one player
 * left, or no human left. The engine then finishes the game (`phase = 'over'`).
 */
export function forfeitSeat(s: BaseState, pid: number): boolean {
  const p = s.players[pid];
  if (!p) throw new Error('No such player');
  if (s.phase === 'over') throw new Error('The game is already over');
  if (p.forfeited) throw new Error(`${p.name} already forfeited`);
  p.forfeited = true;
  p.cpu = 'normal';
  log(s, pid, `${p.name} forfeits; a CPU plays the seat out.`);
  const left = s.players.filter((x) => !x.forfeited);
  if (left.length <= 1 || !left.some((x) => !x.cpu)) { s.endedBy = 'forfeit'; return true; }
  return false;
}

export function apply<S extends BaseState, A extends BaseAction, O extends object>(e: GameEngine<S, A, O>, s: S, a: A): S {
  const n = structuredClone(s);
  e.applyMut(n, a);
  return n;
}
