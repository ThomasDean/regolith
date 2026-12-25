// Leadlight's rules. Everything is checked here before anything changes; the table and the CPUs
// only ever go through applyMut. See docs/games/leadlight.md for the rules in words.
import { forfeitSeat, log, random, shuffle, type SeatSpec, type Standing } from '../../kit/engine';
import { COMMISSIONS, COMMISSION_IDS, DEAL, TIERS } from './commissions';
import { fields, glazeable, paneCount, paneName, PANES, preview, whyNot } from './window';
import {
  BIN_SIZE, CLEARS, COLOURS, FIELD_COLOURS, FIRINGS, GLASS, GLASS_NAME, KEEP, PARTS, PER_COLOUR, SHARDS_EACH, binFill, kilnsFor,
  type Colour, type Counts, type Glass, type LAction, type LOptions, type LPlayer, type LState, type Part,
} from './types';

const fail = (msg: string): never => { throw new Error(msg); };
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

// ---------------------------------------------------------------- small sums

export const noGlass = (): Counts => ({ amber: 0, rose: 0, cobalt: 0, moss: 0, violet: 0, clear: 0 });
export const countGlass = (g: Counts): number => GLASS.reduce((n, k) => n + g[k], 0);
export const listGlass = (g: Counts): Glass[] => GLASS.flatMap((k) => Array<Glass>(g[k]).fill(k));
export const tally = (xs: readonly Glass[]): Counts => { const g = noGlass(); for (const x of xs) g[x]++; return g; };
export const scoreOf = (p: LPlayer): number => PARTS.reduce((n, k) => n + p.points[k], 0);
/** "3 amber and 1 clear" */
export const sayGlass = (xs: readonly Glass[]): string => {
  const g = tally(xs), parts = GLASS.filter((k) => g[k]).map((k) => `${g[k]} ${GLASS_NAME[k]}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? 'nothing';
};
const isGlass = (x: unknown): x is Glass => (GLASS as readonly unknown[]).includes(x);
const isColour = (x: unknown): x is Colour => (COLOURS as readonly unknown[]).includes(x);
const holds = (g: Counts, xs: readonly Glass[]) => { const t = tally(xs); return GLASS.every((k) => g[k] >= t[k]); };

/** Every shard in the game, wherever it is. Always ALL_SHARDS. */
export const shardsInPlay = (s: LState): number =>
  countGlass(s.bag) + countGlass(s.spent) + s.bin.length + s.kilns.reduce((n, k) => n + k.length, 0) + s.players.reduce((n, p) => n + countGlass(p.glass), 0);

// ---------------------------------------------------------------- setup

export function createGame(seats: SeatSpec[], options: LOptions, seed: number): LState {
  if (seats.length < 2 || seats.length > 4) fail('Leadlight takes 2 to 4 players');
  const s: LState = {
    game: 'leadlight', v: 1, rng: seed, phase: 'play', round: 1, turn: 0, options: { commissions: options.commissions },
    players: seats.map((x, id) => ({
      id, name: x.name, color: x.color, cpu: x.cpu, glass: noGlass(), window: PANES.map(() => null), passed: false,
      points: { panes: 0, embers: 0, prisms: 0, fields: 0, commissions: 0, finish: 0, cracks: 0 },
    })),
    log: [], kilns: Array.from({ length: kilnsFor(seats.length) }, () => []),
    bag: { ...noGlass(), clear: CLEARS }, spent: noGlass(), bin: [], commissions: [],
    active: 0, first: 0, emptied: null, choice: null, events: [],
  };
  for (const c of COLOURS) s.bag[c] = PER_COLOUR;
  // the same mix of tiers every game, so there's always something easy and something hard to chase
  if (options.commissions) {
    const piles = Object.fromEntries(TIERS.map((tier) => [tier, shuffle(s, COMMISSION_IDS.filter((id) => COMMISSIONS[id].tier === tier))]));
    s.commissions = DEAL.map((tier) => ({ id: piles[tier].pop()!, doneBy: [] }));
  }
  s.first = Math.floor(random(s) * seats.length);
  // going first is worth a few points: a clear shard each makes up for it
  for (const p of s.players) if (p.id !== s.first) { s.bag.clear--; p.glass.clear++; }
  log(s, null, `${s.players[s.first].name} goes first; everyone else starts with a clear shard.`);
  startFiring(s);
  return s;
}

/** One shard out of the bag by chance; the bag is refilled from spent glass when it's empty. */
function drawShard(s: LState): { glass: Glass; refilled: boolean } | null {
  let refilled = false;
  if (!countGlass(s.bag)) {
    if (!countGlass(s.spent)) return null;
    s.bag = s.spent;
    s.spent = noGlass();
    refilled = true;
  }
  let at = Math.floor(random(s) * countGlass(s.bag));
  const glass = GLASS.find((k) => (at -= s.bag[k]) < 0)!;
  s.bag[glass]--;
  return { glass, refilled };
}

/** Fills the kilns one shard at a time in order, then adds to the offcuts bin, and seats the first player. */
function startFiring(s: LState) {
  let refilled = false;
  const deal = (to: Glass[]): void => {
    const got = drawShard(s);
    if (got) { to.push(got.glass); refilled ||= got.refilled; }
  };
  for (let i = 0; i < SHARDS_EACH * s.players.length; i++) deal(s.kilns[i % s.kilns.length]);
  const bin: Glass[] = [];
  while (bin.length < binFill(s.players.length) && s.bin.length + bin.length < BIN_SIZE && countGlass(s.bag) + countGlass(s.spent)) deal(bin);
  s.bin.push(...bin);
  for (const p of s.players) p.passed = false;
  s.emptied = null;
  s.active = s.first;
  s.events.push({ k: 'firing', round: s.round, first: s.first, kilns: structuredClone(s.kilns), bin, refilled });
  log(s, null, `Firing ${s.round} begins${refilled ? ', with spent glass back in the bag' : ''}. ${s.players[s.first].name} goes first.`);
  seatNext(s, s.first);
}

// ---------------------------------------------------------------- queries

export const decider = (s: LState): number => (s.choice ? s.choice.pid : s.active);
export const kilnsEmpty = (s: LState): boolean => s.kilns.every((k) => !k.length);

/** What can be asked for at a kiln: each colour there, or clear when there's nothing else. */
export function coloursAt(s: LState, kiln: number): Glass[] {
  const here = COLOURS.filter((c) => s.kilns[kiln].includes(c));
  return here.length ? here : s.kilns[kiln].length ? ['clear'] : [];
}

/** What a draw takes and what it leaves in the kiln. */
export function splitKiln(s: LState, kiln: number, colour: Glass): { take: Glass[]; leave: Glass[] } {
  const here = s.kilns[kiln];
  return {
    take: [...here.filter((x) => x === colour && x !== 'clear'), ...here.filter((x) => x === 'clear')],
    leave: here.filter((x) => x !== colour && x !== 'clear'),
  };
}

/** Whether a player has anything to do on a turn. Nobody draws for a finished window. */
const hasTurn = (s: LState, p: LPlayer) => paneCount(p.window) < PANES.length && (!kilnsEmpty(s) || glazeable(p.window, p.glass).length > 0);
/** Whether this firing is sure to be the last. */
export const lastFiring = (s: LState): boolean => s.round >= FIRINGS || s.players.some((p) => paneCount(p.window) === PANES.length);

/** Every way to keep `n` of these shards. */
function keeps(g: Counts, n: number): Glass[][] {
  const out: Glass[][] = [];
  const go = (i: number, sofar: Glass[]) => {
    if (sofar.length === n) { out.push(sofar); return; }
    if (i === GLASS.length) return;
    for (let take = Math.min(g[GLASS[i]], n - sofar.length); take >= 0; take--) go(i + 1, [...sofar, ...Array<Glass>(take).fill(GLASS[i])]);
  };
  go(0, []);
  return out;
}

export function legal(s: LState): LAction[] {
  if (s.phase === 'over') return [];
  const p = s.players[decider(s)];
  if (s.choice?.kind === 'offcut') return GLASS.filter((g) => s.bin.includes(g)).map((glass) => ({ t: 'offcut', glass }));
  if (s.choice) return keeps(p.glass, s.choice.left).map((glass) => ({ t: 'keep', glass }));
  const out: LAction[] = [];
  s.kilns.forEach((_, kiln) => { for (const colour of coloursAt(s, kiln)) out.push({ t: 'draw', kiln, colour }); });
  for (const { pane, colour } of glazeable(p.window, p.glass)) {
    out.push({ t: 'glaze', pane, colour, clear: Math.max(0, PANES[pane].weight - p.glass[colour]) });
  }
  if (kilnsEmpty(s)) out.push({ t: 'pass' });
  return out;
}

// ---------------------------------------------------------------- playing

export function applyMut(s: LState, a: LAction): void {
  if (s.phase === 'over') fail('The game is over');
  const p = s.players[decider(s)];
  if (s.choice?.kind === 'offcut' && a.t !== 'offcut') fail('First take a shard from the offcuts bin');
  if (s.choice?.kind === 'keep' && a.t !== 'keep') fail(`First choose the ${KEEP} shards you’ll keep`);
  switch (a.t) {
    case 'draw': drawGlass(s, p, a.kiln, a.colour); break;
    case 'glaze': glaze(s, p, a.pane, a.colour, a.clear); break;
    case 'pass':
      if (!kilnsEmpty(s)) fail('You can’t bank your fires while there’s glass in the kilns: draw some, or glaze a pane');
      s.events = [];
      bankFires(s, p, false);
      break;
    case 'offcut': {
      if (s.choice?.kind !== 'offcut') return fail('There’s nothing to take from the offcuts bin now');
      if (!isGlass(a.glass) || !s.bin.includes(a.glass)) return fail('That isn’t in the offcuts bin');
      s.events = [];
      const { left } = s.choice;
      s.choice = null;
      takeOffcut(s, p, a.glass, false);
      offcuts(s, p, left - 1);
      break;
    }
    case 'keep': {
      if (s.choice?.kind !== 'keep') return fail('You don’t need to give up any glass now');
      const { left } = s.choice, { glass } = a;
      if (!Array.isArray(glass) || !glass.every(isGlass) || glass.length !== left) return fail(`Choose exactly ${plural(left, 'shard')} to keep`);
      if (!holds(p.glass, glass)) return fail('You don’t have all of those shards');
      s.events = [];
      s.choice = null;
      crack(s, p, glass);
      break;
    }
    default: return fail('Leadlight has no such move');
  }
  s.turn++;
  if (!s.choice) seatNext(s, s.active + 1);
}

function drawGlass(s: LState, p: LPlayer, kiln: number, colour: Glass) {
  if (!Number.isInteger(kiln) || kiln < 0 || kiln >= s.kilns.length) fail('Pick one of the kilns');
  if (kilnsEmpty(s)) fail('The kilns are empty: glaze a pane or bank your fires');
  if (!s.kilns[kiln].length) fail('That kiln is empty');
  if (!isGlass(colour)) fail('Pick a colour of glass');
  if (!s.kilns[kiln].includes(colour)) fail(`There’s no ${GLASS_NAME[colour]} glass in that kiln`);
  if (!coloursAt(s, kiln).includes(colour)) fail('Clear glass comes along with a colour: pick a colour there');

  s.events = [];
  const { take, leave } = splitKiln(s, kiln, colour);
  for (const g of take) p.glass[g]++;
  s.kilns[kiln] = leave;
  s.events.push({ k: 'draw', pid: p.id, kiln, colour, glass: take, left: leave.length });
  if (kilnsEmpty(s)) s.emptied = p.id;
  log(s, p.id, `${p.name} draws ${sayGlass(take)} from kiln ${kiln + 1}${s.emptied === p.id ? ', the last of the glass' : leave.length ? '' : ', emptying it'}.`);
  if (!leave.length) offcuts(s, p, 1);
}

function glaze(s: LState, p: LPlayer, pane: number, colour: Colour, clear: number) {
  if (!Number.isInteger(pane) || !PANES[pane]) fail('Pick a pane of your window');
  if (!isColour(colour)) fail('Glaze in one of the five colours; clear glass only helps to pay');
  const { weight } = PANES[pane];
  // the rule against the pane itself comes first, then how it's paid for
  const no = whyNot(p.window, p.glass, pane, colour);
  if (no) fail(no);
  if (!Number.isInteger(clear) || clear < 0) fail('Say how many clear shards to use');
  if (clear >= weight) fail(`At least 1 of the shards must be ${GLASS_NAME[colour]}`);
  if (clear > p.glass.clear) fail(`You have only ${p.glass.clear} clear`);
  if (weight - clear > p.glass[colour]) fail(`You have only ${p.glass[colour]} ${GLASS_NAME[colour]}: use more clear`);

  s.events = [];
  const plan = preview(s, p.id, pane, colour);
  p.glass[colour] -= weight - clear;
  p.glass.clear -= clear;
  s.spent[colour] += weight - clear;
  s.spent.clear += clear;
  p.window[pane] = colour;
  for (const k of ['panes', 'embers', 'prisms', 'fields', 'commissions', 'finish'] as const) p.points[k] += plan.points[k];
  s.events.push({
    k: 'glaze', pid: p.id, pane, colour, points: weight, finish: plan.points.finish,
    paid: [...Array<Glass>(weight - clear).fill(colour), ...Array<Glass>(clear).fill('clear')],
  });
  for (const j of plan.joints) s.events.push({ k: 'joint', pid: p.id, joint: j.joint, pane, kind: j.kind, points: j.points });
  if (plan.field) s.events.push({ k: 'field', pid: p.id, colour, panes: plan.field.panes, points: plan.field.points });
  const made = (['ember', 'prism'] as const).flatMap((kind) => {
    const n = plan.joints.filter((j) => j.kind === kind).length;
    return n ? [n === 1 ? `${kind === 'ember' ? 'an' : 'a'} ${kind}` : `${n} ${kind}s`] : [];
  });
  log(s, p.id, `${p.name} glazes ${paneName(pane)} in ${GLASS_NAME[colour]}${made.length ? `, making ${made.join(' and ')}` : ''} (+${plan.points.total - plan.points.commissions - plan.fourFields}).`);
  if (plan.fourFields) {
    s.events.push({ k: 'fourFields', pid: p.id, colours: fields(p.window).map((f) => f.colour), points: plan.fourFields });
    log(s, p.id, `${p.name} has fields in ${FIELD_COLOURS} colours (+${plan.fourFields}).`);
  }
  for (const c of plan.commissions) {
    s.commissions[c.slot].doneBy.push(p.id);
    s.events.push({ k: 'commission', pid: p.id, slot: c.slot, id: c.id, first: c.first, points: c.points });
    log(s, p.id, `${p.name} meets ${COMMISSIONS[c.id].name}${c.first ? ' first' : ''} (+${c.points}).`);
  }
  if (paneCount(p.window) === PANES.length) {
    s.events.push({ k: 'finished', pid: p.id });
    log(s, p.id, `${p.name} has glazed the whole window! The game ends with this firing.`);
  }
  offcuts(s, p, plan.offcuts);
}

/** Takes `left` shards from the bin, stopping to ask whenever there's a real choice. */
function offcuts(s: LState, p: LPlayer, left: number) {
  for (; left > 0 && s.bin.length; left--) {
    if (left < s.bin.length && new Set(s.bin).size > 1) { s.choice = { kind: 'offcut', pid: p.id, left }; return; }
    takeOffcut(s, p, s.bin[0], true);
  }
}

function takeOffcut(s: LState, p: LPlayer, glass: Glass, auto: boolean) {
  const at = s.bin.indexOf(glass);
  s.bin.splice(at, 1);
  p.glass[glass]++;
  s.events.push({ k: 'offcut', pid: p.id, glass, at, auto });
  log(s, p.id, `${p.name} takes ${GLASS_NAME[glass]} from the offcuts bin.`);
}

/**
 * Out for this firing. The player chooses what to keep right away rather than when everyone is
 * done: nothing can change their rack in between, and nobody has to come back for it later.
 */
function bankFires(s: LState, p: LPlayer, auto: boolean) {
  p.passed = true;
  s.events.push({ k: 'pass', pid: p.id, auto });
  log(s, p.id, `${p.name} banks the fires.`);
  if (countGlass(p.glass) <= KEEP) return;
  const all = listGlass(p.glass);
  // nothing to decide when it's all one kind, or when what's kept will never be used
  if (new Set(all).size === 1 || lastFiring(s)) crack(s, p, all.reverse().slice(0, KEEP));
  else s.choice = { kind: 'keep', pid: p.id, left: KEEP };
}

function crack(s: LState, p: LPlayer, keep: Glass[]) {
  const kept = tally(keep), lost = noGlass();
  for (const g of GLASS) { lost[g] = p.glass[g] - kept[g]; s.spent[g] += lost[g]; }
  p.glass = kept;
  const glass = listGlass(lost), points = Math.min(glass.length, Math.max(0, scoreOf(p)));
  p.points.cracks -= points;
  s.events.push({ k: 'crack', pid: p.id, glass, points: 0 - points });
  log(s, p.id, `${p.name} cracks ${sayGlass(glass)}${points ? ` (−${points})` : ''}.`);
}

/** Finds the next player with something to do, from `from` clockwise. Passes for those with nothing, and ends the firing when all have passed. */
function seatNext(s: LState, from: number) {
  const n = s.players.length;
  for (let i = 0; i < n; i++) {
    const p = s.players[(from + i) % n];
    if (p.passed) continue;
    s.active = p.id;
    if (hasTurn(s, p)) return;
    bankFires(s, p, true);
    if (s.choice) return;
  }
  if (lastFiring(s)) { finish(s); return; }
  s.round++;
  s.first = s.emptied ?? s.first;
  startFiring(s);
}

// ---------------------------------------------------------------- the end

function finish(s: LState) {
  s.phase = 'over';
  s.choice = null;
  const order = standings(s).map((x) => x.pid);
  s.events.push({ k: 'end', order });
  const w = s.players[order[0]];
  log(s, null, `The feast day is here. ${w.name}’s window wins with ${plural(scoreOf(w), 'point')}.`);
}

export function forfeitMut(s: LState, pid: number) {
  const over = forfeitSeat(s, pid);
  s.events = [];
  if (over) finish(s);
}

/** Best first: points, then fewer shards left, then earlier in the firing's turn order. Forfeited seats last. */
export function standings(s: LState): Standing[] {
  const n = s.players.length, seat = (p: LPlayer) => (p.id - s.first + n) % n;
  return [...s.players]
    .sort((a, b) => Number(!!a.forfeited) - Number(!!b.forfeited) || scoreOf(b) - scoreOf(a) || countGlass(a.glass) - countGlass(b.glass) || seat(a) - seat(b))
    .map((p) => ({ pid: p.id, total: scoreOf(p), parts: { ...p.points } as Record<Part, number> }));
}

/** Everything on the table is open; only the seed, which decides what the bag gives next, is hidden. */
export const view = (s: LState): LState => ({ ...structuredClone(s), rng: 0 });

