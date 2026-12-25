// What the phone table says about a game, worked out from its state: the moves made since your last
// turn, exactly what a dive would pay right now, and what releasing a fish would do to your score.
// Plain functions, no React, so tests can hold them to the engine.
import { FISH, fishDef, SITE_NAMES } from '../../engine/cards';
import { BOTTOM_BONUS, canAfford, eggTargets, goalPoints, GOALS, legalSlots, MID_BONUS, score, top, TOP_BONUS, TWI_BONUS } from '../../engine/game';
import { COLS, ROWS, SLOTS, slotOf, zoneOf, zoneOfRow, type Effect, type FPlayer, type FState, type GoalId, type LogEntry, type Slot, type Zone } from '../../engine/types';

export type Gain = 'card' | 'egg' | 'hatch' | 'fry' | 'move' | 'cycle';
export type Gains = Partial<Record<Gain, number>>;
export const GAIN_ORDER: Gain[] = ['card', 'egg', 'hatch', 'fry', 'move', 'cycle'];
const ZONES: Zone[] = ['sun', 'twi', 'mid'];
const add = (g: Gains, k: Gain, n: number) => { if (n) g[k] = (g[k] ?? 0) + n; };

/** You first, then everyone else in the order they play. */
export function seatOrder(s: FState, viewer: number | null): number[] {
  const n = s.players.length, from = viewer ?? 0;
  return Array.from({ length: n }, (_, k) => (from + k) % n);
}

// ---------------------------------------------------------------- the moves since your last turn

export type Head = { t: 'release'; card: string; slot: number; ate: string | null } | { t: 'dive'; col: number };
export interface Mark { slot: number; k: Gain | 'school' }
export interface Turn { pid: number; head: Head; gains: Gains; marks: Mark[]; zones: Zone[] }

const BY_NAME = new Map(Object.values(FISH).map((f) => [f.name, f.id]));
const AT = '(Kelp|Reef|Open Blue) (\\d)';
const RELEASED = new RegExp(` released (.+?) at ${AT}(?:, eating (.+))?\\.$`);
const DOVE = / dove the (Kelp|Reef|Open Blue) site\.$/;
const slotAt = (site: string, row: string) => slotOf(Number(row) - 1, SITE_NAMES.indexOf(site));

function headOf(text: string): Head | null {
  const r = RELEASED.exec(text);
  if (r && BY_NAME.has(r[1])) return { t: 'release', card: BY_NAME.get(r[1])!, slot: slotAt(r[2], r[3]), ate: r[4] ? (r[4] === 'a bait shoal' ? 'bait' : BY_NAME.get(r[4]) ?? null) : null };
  const d = DOVE.exec(text);
  return d ? { t: 'dive', col: SITE_NAMES.indexOf(d[1]) } : null;
}

/** Reads one line of the log into the gains and marks of whoever it is about. */
function gather(text: string, gains: Gains, marks: Mark[], zones: Zone[]) {
  const zone = /: (Sunlight|Twilight|Midnight) bonus\)/.exec(text);
  if (zone) { const z = ZONES[['Sunlight', 'Twilight', 'Midnight'].indexOf(zone[1])]; if (!zones.includes(z)) zones.push(z); }
  let m: RegExpExecArray | null;
  if ((m = / drew (a|\d+) cards? \(/.exec(text))) add(gains, 'card', m[1] === 'a' ? 1 : Number(m[1]));
  else if ((m = new RegExp(` laid an egg at ${AT} `).exec(text))) { add(gains, 'egg', 1); marks.push({ slot: slotAt(m[1], m[2]), k: 'egg' }); }
  else if ((m = / laid (\d+) eggs? \(/.exec(text))) add(gains, 'egg', Number(m[1]));
  else if ((m = new RegExp(` hatched an egg at ${AT} `).exec(text))) { add(gains, 'hatch', 1); marks.push({ slot: slotAt(m[1], m[2]), k: 'hatch' }); }
  else if ((m = new RegExp(` placed a fry at ${AT} `).exec(text))) { add(gains, 'fry', 1); marks.push({ slot: slotAt(m[1], m[2]), k: 'fry' }); }
  else if ((m = new RegExp(` moved a (fry|school) from ${AT} to ${AT} `).exec(text))) { add(gains, 'move', 1); marks.push({ slot: slotAt(m[4], m[5]), k: m[1] === 'school' ? 'school' : 'fry' }); }
  else if (/ back from the discard pile \(/.test(text)) add(gains, 'card', 1);
  else if (/ for a new card \(/.test(text)) add(gains, 'cycle', 1);
}

export interface Story {
  /** everyone else's turns since yours, oldest first */
  turns: Turn[];
  /** what those turns gave you (a fish that lets every player draw, say) */
  gifts: { gains: Gains; marks: Mark[] };
}

/**
 * Everything that has happened since `viewer` last moved, from the game's own log. `mid`: they're
 * partway through a move, which doesn't count yet, so the story stays up while they answer.
 */
export function storyFor(log: LogEntry[], viewer: number | null, mid = false): Story {
  let from = 0, skip = mid;
  if (viewer !== null) for (let i = log.length - 1; i >= 0; i--) if (log[i].pid === viewer && headOf(log[i].text)) { if (skip) { skip = false; log = log.slice(0, i); continue; } from = i + 1; break; }
  const turns: Turn[] = [];
  const gifts: Story['gifts'] = { gains: {}, marks: [] };
  for (const e of log.slice(from)) {
    if (e.pid === null) continue;
    const head = headOf(e.text);
    if (head) { turns.push({ pid: e.pid, head, gains: {}, marks: [], zones: [] }); continue; }
    const now = turns[turns.length - 1];
    if (!now) continue; // still the tail of your own turn
    if (e.pid === now.pid) gather(e.text, now.gains, now.marks, now.zones);
    else if (e.pid === viewer) gather(e.text, gifts.gains, gifts.marks, []);
  }
  return { turns, gifts };
}

/** The table as it stood when your last turn ended, kept on the phone so points can be compared. */
export interface Snapshot { moves: number; points: number[]; eggs: boolean[][] }
const movesMade = (p: FPlayer) => p.stats.released + p.stats.dives;
/** a player's points without the goals, which only change between tides */
export const tablePoints = (s: FState, pid: number) => { const c = score(s, pid); return c.total - c.goals; };
export const snapshot = (s: FState, viewer: number): Snapshot => ({ moves: movesMade(s.players[viewer]), points: s.players.map((p) => tablePoints(s, p.id)), eggs: s.players.map((p) => p.ocean.map((x) => x.egg)) });
/** Only a snapshot from your very last turn can say what changed since. */
export const freshSnapshot = (snap: Snapshot | null, s: FState, viewer: number | null, mid = false): Snapshot | null =>
  (snap && viewer !== null && snap.points.length === s.players.length && snap.moves === movesMade(s.players[viewer]) - Number(mid) ? snap : null);
/** The viewer has moved but still has something to answer. */
export const midMove = (s: FState, viewer: number | null) => s.phase !== 'over' && viewer !== null && s.active === viewer && s.acting === viewer;

/** Slots to mark in a player's ocean for their moves, with the eggs the log only counts filled in. */
export function marksFor(s: FState, story: Story, snap: Snapshot | null, pid: number, viewer: number | null): Map<number, Set<Mark['k'] | 'new' | 'ate'>> {
  const out = new Map<number, Set<Mark['k'] | 'new' | 'ate'>>();
  const put = (slot: number, k: Mark['k'] | 'new' | 'ate') => { const x = out.get(slot) ?? new Set(); x.add(k); out.set(slot, x); };
  if (pid === viewer) for (const m of story.gifts.marks) put(m.slot, m.k);
  for (const t of story.turns) {
    if (t.pid !== pid) continue;
    if (t.head.t === 'release') put(t.head.slot, t.head.ate ? 'ate' : 'new');
    for (const m of t.marks) put(m.slot, m.k);
  }
  const mine = pid === viewer ? story.gifts.gains.egg : story.turns.some((t) => t.pid === pid && t.gains.egg);
  if (snap && mine) s.players[pid].ocean.forEach((x, i) => { if (x.egg && !snap.eggs[pid][i]) put(i, 'egg'); });
  return out;
}

export function sumGains(ts: { gains: Gains }[]): Gains {
  const out: Gains = {};
  for (const t of ts) for (const k of GAIN_ORDER) add(out, k, t.gains[k] ?? 0);
  return out;
}

// ---------------------------------------------------------------- what a dive pays

export interface DiveStep { zone?: Zone; slot?: number; bottom?: boolean; k: Gain; /** how many it really gives */ n: number }
export interface DivePlan { steps: DiveStep[]; total: Gains }

/**
 * Follows a diver down a site on a copy of the ocean and counts what each stop gives, taking every
 * offer: an egg needs a fish without one, a hatch needs an egg, and so on.
 */
export function planDive(p: FPlayer, col: number): DivePlan {
  const ocean: Slot[] = p.ocean.map((x) => ({ ...x, fish: [...x.fish] }));
  const me: FPlayer = { ...p, ocean };
  let hand = p.hand.length, pile = p.discard.length;
  const steps: DiveStep[] = [], total: Gains = {};
  const run = (raw: Effect, at: Omit<DiveStep, 'k' | 'n'>) => {
    const e = raw.k === 'all' ? raw.e : raw;
    let k: Gain, n = 0;
    switch (e.k) {
      case 'draw': k = 'card'; n = e.n; hand += n; break;
      case 'recover': k = 'card'; n = 1; hand++; if (pile) pile--; break;
      case 'cycle': k = 'cycle'; n = hand ? 1 : 0; if (n) pile++; break;
      case 'egg': case 'eggEach': {
        k = 'egg';
        const free = eggTargets(me, e.where, at.slot);
        n = e.k === 'egg' ? Math.min(e.n, free.length) : free.length;
        for (const i of free.slice(0, n)) ocean[i].egg = true;
        break;
      }
      case 'hatch':
        k = 'hatch';
        for (; n < e.n; n++) { const i = ocean.findIndex((x) => x.egg); if (i < 0) break; ocean[i].egg = false; ocean[i].fry++; }
        break;
      case 'fry': k = 'fry'; n = e.n; ocean[slotOf(0, col)].fry += n; break;
      case 'move': k = 'move'; n = ocean.some((x) => x.fry > 0 || x.school) ? 1 : 0; break;
    }
    steps.push({ ...at, k, n });
    add(total, k, n);
  };
  const bonus = [TOP_BONUS[col], TWI_BONUS[col], MID_BONUS[col]];
  for (let r = 0; r < ROWS; r++) {
    if (r % 2 === 0 && (top(ocean[slotOf(r, col)]) || top(ocean[slotOf(r + 1, col)]))) run(bonus[r / 2], { zone: zoneOfRow(r) });
    const i = slotOf(r, col), t = top(ocean[i]);
    for (const e of t ? fishDef(t).dive ?? [] : []) run(e, { slot: i });
  }
  if (!p.bottom[col]) for (const e of BOTTOM_BONUS[col]) run(e, { bottom: true });
  return { steps, total };
}

// ---------------------------------------------------------------- what a release does

export interface Pay { cards: string[]; eggs: number[]; fry: number[] }

/** The ocean after releasing, before any ability goes off. */
function released(p: FPlayer, card: string, slot: number, pay: Pay): FPlayer {
  const ocean = p.ocean.map((x) => ({ ...x, fish: [...x.fish] }));
  for (const i of pay.eggs) ocean[i].egg = false;
  for (const i of pay.fry) ocean[i].fry--;
  ocean[slot].fish.push(card);
  return { ...p, ocean, hand: p.hand.filter((c) => c !== card && !pay.cards.includes(c)) };
}

/** Points gained (or lost) at once, and where it leaves you on the tide's goal. */
export function releaseOutcome(s: FState, pid: number, card: string, slot: number, pay: Pay) {
  const p = s.players[pid], q = released(p, card, slot, pay), g = goalNow(s);
  const after: FState = { ...s, players: s.players.map((x) => (x.id === pid ? q : x)) };
  return { points: tablePoints(after, pid) - tablePoints(s, pid), eats: top(p.ocean[slot]), goalBefore: g ? goalPoints(p, g) : 0, goalAfter: g ? goalPoints(q, g) : 0 };
}

/** How much a fish in this slot adds to the tide's goal, payment aside. */
export const goalGain = (s: FState, pid: number, card: string, slot: number): number => {
  const g = goalNow(s), p = s.players[pid];
  return g ? goalPoints(released(p, card, slot, { cards: [], eggs: [], fry: [] }), g) - goalPoints(p, g) : 0;
};

/** Hand order: what you can release now comes first, then the most valuable. */
export const readyFirst = (p: FPlayer): { id: string; ok: boolean }[] =>
  p.hand.map((id) => ({ id, ok: canAfford(p, id) })).sort((a, b) => Number(b.ok) - Number(a.ok) || FISH[b.id].pts - FISH[a.id].pts);

/** A few words on what's missing, or null when the fish can go. */
export function needs(p: FPlayer, card: string): string | null {
  const c = FISH[card].cost;
  if (p.hand.length - 1 < (c.cards ?? 0)) return `Needs ${c.cards} card${c.cards === 1 ? '' : 's'}`;
  if (p.ocean.filter((x) => x.egg).length < (c.eggs ?? 0)) return `Needs ${c.eggs} egg${c.eggs === 1 ? '' : 's'}`;
  if (p.ocean.reduce((n, x) => n + x.fry, 0) < (c.fry ?? 0)) return `Needs ${c.fry} fry`;
  if (!legalSlots(p, card).length) return c.eat ? 'Nothing to eat' : 'No room';
  return null;
}

// ---------------------------------------------------------------- the goal

export const goalNow = (s: FState): GoalId | null => (s.phase === 'over' ? null : s.goals[s.tide - 1] ?? null);

/** Which slots count for a goal, so they can be lit in every ocean at once. */
export function goalSlots(p: FPlayer, g: GoalId): Set<number> {
  const all = Array.from({ length: SLOTS }, (_, i) => i), is = (i: number) => !!top(p.ocean[i]), out = new Set<number>();
  const take = (f: (i: number) => boolean) => { for (const i of all) if (f(i)) out.add(i); };
  switch (g) {
    case 'brood': take((i) => p.ocean[i].egg || p.ocean[i].fry > 0); break;
    case 'schools': take((i) => p.ocean[i].school); break;
    case 'hunters': take((i) => is(i) && fishDef(top(p.ocean[i])!).tags.includes('predator')); break;
    case 'deep': take((i) => is(i) && zoneOf(i) === 'mid'); break;
    case 'sunlit': take((i) => is(i) && zoneOf(i) === 'sun'); break;
    case 'giants': take((i) => is(i) && fishDef(top(p.ocean[i])!).len >= 5); break;
    case 'feast': take((i) => p.ocean[i].fish.length > 1); break;
    case 'rows': for (let r = 0; r < ROWS; r++) { const row = [0, 1, 2].map((c) => slotOf(r, c)); if (row.every(is)) row.forEach((i) => out.add(i)); } break;
    case 'columns': for (let c = 0; c < COLS; c++) { const col = all.filter((i) => i % COLS === c && is(i)); if (ZONES.every((z) => col.some((i) => zoneOf(i) === z))) col.forEach((i) => out.add(i)); } break;
  }
  return out;
}

/** "level with you", "26 points ahead": how a rival stands against you. */
export function standing(s: FState, pid: number, viewer: number): string {
  const d = score(s, pid).total - score(s, viewer).total;
  return d === 0 ? 'level with you on points' : `${Math.abs(d)} point${Math.abs(d) === 1 ? '' : 's'} ${d > 0 ? 'ahead of' : 'behind'} you`;
}
export const goalName = (g: GoalId) => GOALS[g].name;
