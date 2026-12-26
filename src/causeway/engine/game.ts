// Causeway's rules: setup, every action, scoring and what each seat may see. The UI, the CPU and
// the online referee only ever change a game through `applyMut`.
import { forfeitSeat, HIDDEN, log, randInt, shuffle, type SeatSpec, type Standing } from '../../kit/engine';
import { LINK, LINKS, linkName } from './map';
import { BAGS, CHARTERS, POST, postName } from './mail';
import { joined, linkById, longestLine, regionsOf, routeFor } from './network';
import { bestPay, blocked, payProblem, suitOf } from './pay';
import {
  CREW, DEALT, DECK_DRAW, HAND_LIMIT, KEEP_FIRST, KEEP_LATER, LAST_PIECES, LINE_POINTS, LINK_POINTS, MAIL_OPEN, PARTS, PER_SUIT, PIECES, PROSPECT, REGION_POINTS,
  START_HAND, SUITS, TERRAIN_NAMES, TERRAINS, TOLL, WAGON_LOAD, WAGON_MAX, WAGON_START, WAGONS,
  type CAction, type CEvent, type COptions, type CPlayer, type CState, type Day, type Part, type Source, type Work,
} from './types';

const fail = (msg: string): never => { throw new Error(msg); };
const plural = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;

// ---------------------------------------------------------------- setup

export const allWorks = (): Work[] => SUITS.flatMap((x) => Array.from({ length: x === 'crew' ? CREW : PER_SUIT }, (_, i) => `${x}-${i + 1}`));
export const cleanOptions = (raw: unknown): COptions => ({ weather: (raw as Partial<COptions> | null)?.weather === true });

export function createGame(seats: SeatSpec[], options: COptions, seed: number): CState {
  if (seats.length < 2 || seats.length > 4) fail('Causeway takes 2 to 4 players');
  const s: CState = {
    game: 'causeway', v: 1, rng: seed | 0, phase: 'play', round: 1, turn: 0, options: cleanOptions(options), players: [], log: [],
    deck: [], discard: [], wagons: [], taken: Array(WAGONS).fill(false), weather: null, built: Object.fromEntries(LINKS.map((l) => [l.id, Array(l.slots).fill(null)])),
    mail: [], bagDeck: [], charterDeck: [], active: 0, first: 0, lastLap: null, choice: null, drawn: 0, events: [],
  };
  s.first = s.active = randInt(s, seats.length);
  s.deck = shuffle(s, allWorks());
  s.bagDeck = shuffle(s, BAGS.map((b) => b.id));
  s.charterDeck = shuffle(s, CHARTERS.map((c) => c.id));
  s.wagons = Array.from({ length: WAGONS }, () => s.deck.splice(-WAGON_START));
  s.players = seats.map((x, id) => ({
    id, name: x.name, color: x.color, cpu: x.cpu, hand: s.deck.splice(-START_HAND[(id - s.first + seats.length) % seats.length]), pieces: PIECES,
    charters: s.charterDeck.splice(-DEALT).map((c) => ({ id: c, kept: false })), bags: [], points: Object.fromEntries(PARTS.map((k) => [k, 0])) as Record<Part, number>,
  }));
  s.mail = s.bagDeck.splice(-MAIL_OPEN).map((id) => POST[id]);
  if (s.options.weather) { const today = rollDay(s, null); s.weather = { ...today, next: rollDay(s, today) }; }
  askOpening(s, s.first);
  log(s, null, `${s.players[s.first].name} goes first. Everyone picks their charters.`);
  return s;
}

/** A day's weather: one terrain fair and another foul, neither the same as yesterday's. */
function rollDay(s: CState, last: Day | null): Day {
  const fair = TERRAINS.filter((t) => t !== last?.fair)[randInt(s, last ? TERRAINS.length - 1 : TERRAINS.length)];
  const rest = TERRAINS.filter((t) => t !== last?.foul && t !== fair);
  return { fair, foul: rest[randInt(s, rest.length)] };
}

const askOpening = (s: CState, pid: number) => { s.choice = { kind: 'charters', pid, ids: s.players[pid].charters.map((c) => c.id), min: KEEP_FIRST, opening: true }; };

// ---------------------------------------------------------------- cards

/** Takes up to `n` cards off the deck, turning the discards over when it runs dry. */
function draw(s: CState, n: number): Work[] {
  const got: Work[] = [];
  while (got.length < n) {
    if (!s.deck.length) {
      if (!s.discard.length) break;
      s.deck = shuffle(s, s.discard);
      s.discard = [];
      s.events.push({ t: 'reshuffle', n: s.deck.length });
      log(s, null, 'The deck ran out, so the played cards were shuffled into a new one.');
    }
    got.push(s.deck.pop()!);
    s.drawn++;
  }
  return got;
}

const load = (s: CState, wagon: number, n: number, why: 'emptied' | 'waiting') => {
  const cards = draw(s, n);
  s.wagons[wagon].push(...cards);
  if (cards.length) s.events.push({ t: 'load', wagon, cards, why });
};

/** "2 Pines, 1 crew": what a set of cards is, for the log and labels */
export function describe(cards: Work[]): string {
  const n = SUITS.map((x) => [x, cards.filter((c) => suitOf(c) === x).length] as const).filter(([, k]) => k);
  return n.map(([x, k]) => `${k} ${x === 'crew' ? 'crew' : TERRAIN_NAMES[x]}`).join(', ');
}

// ---------------------------------------------------------------- actions

export const decider = (s: CState): number => (s.choice ? s.choice.pid : s.active);

/** Checks a list of ids from outside: an array of different things that are all in `from`. */
function pick(raw: unknown, from: string[], what: string): string[] {
  if (!Array.isArray(raw) || raw.some((x) => typeof x !== 'string')) return fail(`Choose the ${what}s to use`);
  const ids = raw as string[];
  if (new Set(ids).size !== ids.length) fail(`You can’t use the same ${what} twice`);
  if (ids.some((x) => !from.includes(x))) fail(`You don’t have that ${what}`);
  return [...ids];
}

export function applyMut(s: CState, a: CAction): void {
  if (s.phase === 'over') fail('The game is over');
  const t: unknown = a && typeof a === 'object' ? a.t : null, c = s.choice;
  if (c?.kind === 'charters' && t !== 'keep') fail('Choose which charters to keep first');
  if (c?.kind === 'discard' && t !== 'discard') fail(`You have more than ${HAND_LIMIT} cards: put back ${c.n} first`);
  switch (t) {
    case 'gather': return doGather(s, (a as { from: Source }).from);
    case 'build': return doBuild(s, a as Extract<CAction, { t: 'build' }>);
    case 'prospect': return doProspect(s);
    case 'keep': return doKeep(s, (a as { ids: string[] }).ids);
    case 'discard': return doDiscard(s, (a as { cards: Work[] }).cards);
    default: fail('That isn’t something you can do');
  }
}

/** Everything has been checked: from here on the action happens. */
const begin = (s: CState): CPlayer => { s.events = []; s.turn++; return s.players[decider(s)]; };

function doGather(s: CState, from: Source) {
  if (from === 'deck') {
    if (!s.deck.length && !s.discard.length) fail('There are no cards left to draw');
    const p = begin(s), cards = draw(s, DECK_DRAW);
    p.hand.push(...cards);
    s.events.push({ t: 'gather', pid: p.id, from, cards });
    log(s, p.id, `${p.name} takes ${plural(cards.length, 'card')} from the deck.`);
  } else {
    if (from !== 0 && from !== 1 && from !== 2) fail('Take a wagon or draw from the deck');
    if (!s.wagons[from].length) fail('That wagon is empty');
    const p = begin(s), cards = s.wagons[from];
    s.wagons[from] = [];
    s.taken[from] = true;
    p.hand.push(...cards);
    s.events.push({ t: 'gather', pid: p.id, from, cards: [...cards] });
    log(s, p.id, `${p.name} takes a wagon: ${describe(cards)}.`);
    load(s, from, WAGON_LOAD, 'emptied');
  }
  endTurn(s);
}

function doBuild(s: CState, a: Extract<CAction, { t: 'build' }>) {
  const l = linkById(a.link) ?? fail('There’s no such link'), pid = s.active;
  const why = blocked(s, pid, l);
  if (why) fail(why);
  if (!Number.isInteger(a.slot) || a.slot < 0 || a.slot >= l.slots) fail(`${linkName(l)} has no such track`);
  if (s.built[l.id][a.slot] !== null) fail('That side is taken; build on the other');
  const cards = pick(a.cards, s.players[pid].hand, 'card'), wrong = payProblem(s, l, cards);
  if (wrong) fail(wrong);

  const p = begin(s), points = LINK_POINTS[l.length];
  p.hand = p.hand.filter((c) => !cards.includes(c));
  s.discard.push(...cards);
  s.built[l.id][a.slot] = pid;
  p.pieces -= l.length;
  p.points.links += points;
  s.events.push({ t: 'build', pid, link: l.id, slot: a.slot, cards, points, pieces: p.pieces });
  log(s, pid, `${p.name} builds ${linkName(l)} for ${plural(points, 'point')}.`);
  deliver(s, p);
  endTurn(s);
}

/** Every face-up mailbag this company's network now joins goes; then the empty places are filled. */
function deliver(s: CState, p: CPlayer) {
  const gone: number[] = [];
  s.mail.forEach((bag, place) => {
    const route = routeFor(s, p.id, bag.a, bag.b);
    if (!route) return;
    gone.push(place);
    p.bags.push(bag.id);
    p.points.mail += bag.points;
    const toll = route.toll && { ...route.toll, points: TOLL };
    if (toll) s.players[toll.pid].points.tolls += TOLL;
    s.events.push({ t: 'mail', pid: p.id, bag: bag.id, place, route: route.steps, points: bag.points, toll });
    log(s, p.id, `${p.name} delivers ${postName(bag)} for ${bag.points}${toll ? `, using ${s.players[toll.pid].name}’s ${linkName(LINK[toll.link])} (${TOLL} points to them)` : ''}.`);
  });
  for (const place of gone) {
    const id = s.bagDeck.pop();
    if (!id) continue;
    s.mail[place] = POST[id];
    s.drawn++;
    s.events.push({ t: 'bag', place, bag: id });
  }
  // the last few bags leave gaps, which close up
  const filled = s.events.flatMap((e) => (e.t === 'bag' ? [e.place] : []));
  if (filled.length < gone.length) s.mail = s.mail.filter((_, i) => !gone.includes(i) || filled.includes(i));
}

function doProspect(s: CState) {
  if (!s.charterDeck.length) fail('There are no charters left');
  const p = begin(s), ids = s.charterDeck.splice(-PROSPECT).reverse();
  s.drawn += ids.length;
  p.charters.push(...ids.map((id) => ({ id, kept: false })));
  s.choice = { kind: 'charters', pid: p.id, ids, min: Math.min(KEEP_LATER, ids.length), opening: false };
  s.events.push({ t: 'charters', pid: p.id, ids: [...ids] });
  log(s, p.id, `${p.name} looks at ${plural(ids.length, 'new charter')}.`);
}

function doKeep(s: CState, raw: unknown) {
  const c = s.choice;
  if (c?.kind !== 'charters') return fail('You have no charters to choose from now');
  const ids = pick(raw, c.ids, 'charter');
  if (ids.length < c.min) fail(`Keep at least ${plural(c.min, 'charter')}`);
  const p = begin(s), back = c.ids.filter((x) => !ids.includes(x));
  p.charters = p.charters.filter((x) => !back.includes(x.id)).map((x) => ({ id: x.id, kept: true }));
  s.charterDeck.unshift(...back);
  s.choice = null;
  s.events.push({ t: 'kept', pid: p.id, ids, returned: back.length });
  log(s, p.id, `${p.name} keeps ${plural(ids.length, 'charter')}.`);
  if (!c.opening) return endTurn(s);
  const next = (p.id + 1) % s.players.length;
  if (next !== s.first) askOpening(s, next);
}

function doDiscard(s: CState, raw: unknown) {
  const c = s.choice;
  if (c?.kind !== 'discard') return fail('You don’t need to put any cards back');
  const cards = pick(raw, s.players[c.pid].hand, 'card');
  if (cards.length !== c.n) fail(`Put back exactly ${plural(c.n, 'card')}`);
  const p = begin(s);
  p.hand = p.hand.filter((x) => !cards.includes(x));
  s.discard.push(...cards);
  s.choice = null;
  s.events.push({ t: 'discard', pid: p.id, cards });
  log(s, p.id, `${p.name} puts back ${describe(cards)}.`);
  endTurn(s);
}

// ---------------------------------------------------------------- turns and days

function endTurn(s: CState) {
  const p = s.players[s.active], over = p.hand.length - HAND_LIMIT;
  if (over > 0) { s.choice = { kind: 'discard', pid: p.id, n: over }; return; }
  if (s.lastLap !== null) { if (--s.lastLap === 0) return finish(s); }
  else if (p.pieces <= LAST_PIECES) {
    // the day is finished and one more is played, so everyone has had the same number of turns
    const n = s.players.length, later = (s.first - s.active - 1 + 2 * n) % n;
    s.lastLap = later + n;
    s.events.push({ t: 'lastLap', pid: p.id, pieces: p.pieces, turns: s.lastLap });
    log(s, p.id, `${p.name} is down to ${plural(p.pieces, 'piece')}: once today is done, everyone gets one last turn.`);
  }
  s.active = (s.active + 1) % s.players.length;
  if (s.active === s.first) newDay(s);
}

function newDay(s: CState) {
  s.wagons.forEach((w, i) => { if (!s.taken[i] && w.length < WAGON_MAX) load(s, i, 1, 'waiting'); });
  s.taken = s.taken.map(() => false);
  s.round++;
  if (s.weather) { const { fair, foul } = s.weather.next; s.weather = { fair, foul, next: rollDay(s, { fair, foul }) }; s.drawn++; }
  s.events.push({ t: 'day', round: s.round, weather: s.weather && structuredClone(s.weather) });
}

// ---------------------------------------------------------------- the end

export const scoreOf = (p: CPlayer): number => PARTS.reduce((n, k) => n + p.points[k], 0);

function finish(s: CState) {
  s.phase = 'over';
  s.choice = null;
  for (const p of s.players) {
    // a seat that left while choosing never took those charters on
    p.charters = p.charters.filter((c) => c.kept);
    for (const { id } of p.charters) {
      const c = POST[id], route = routeFor(s, p.id, c.a, c.b, false), points = route ? c.points : -Math.floor(c.points / 2);
      p.points.charters += points;
      s.events.push({ t: 'charter', pid: p.id, id, done: !!route, points, route: route?.steps ?? [] });
    }
  }
  for (const p of s.players) {
    const regions = regionsOf(s, p.id);
    p.points.regions = REGION_POINTS[regions.length];
    s.events.push({ t: 'regions', pid: p.id, regions, points: p.points.regions });
  }
  const lines = s.players.map((p) => longestLine(s, p.id)), top = Math.max(...lines.map((x) => x.sections));
  for (const p of s.players) {
    p.points.line = top > 0 && lines[p.id].sections === top ? LINE_POINTS : 0;
    s.events.push({ t: 'line', pid: p.id, ...lines[p.id], points: p.points.line });
  }
  const order = standings(s);
  s.events.push({ t: 'over', order: order.map((x) => x.pid) });
  log(s, null, `The game is over. ${s.players[order[0].pid].name} wins with ${plural(order[0].total, 'point')}.`);
}

/** Best first: points, then mailbags, then cards in hand, then who went later. Forfeited seats last. */
export function standings(s: CState): Standing[] {
  const n = s.players.length, seat = (p: CPlayer) => (p.id - s.first + n) % n;
  return [...s.players]
    .sort((a, b) => Number(!!a.forfeited) - Number(!!b.forfeited) || scoreOf(b) - scoreOf(a) || b.bags.length - a.bags.length || b.hand.length - a.hand.length || seat(b) - seat(a))
    .map((p) => ({ pid: p.id, total: scoreOf(p), parts: { ...p.points } }));
}

export function forfeitMut(s: CState, pid: number): void {
  const over = forfeitSeat(s, pid);
  s.events = [{ t: 'forfeit', pid }];
  if (over) finish(s);
}

// ---------------------------------------------------------------- what may be done, and what may be seen

/** Every set of `n` cards of a hand, one for each mix of suits (cards of a suit are alike). */
function mixes(hand: Work[], n: number): Work[][] {
  let sets: Work[][] = [[]];
  for (const x of SUITS) {
    const mine = hand.filter((c) => suitOf(c) === x);
    sets = sets.flatMap((got) => Array.from({ length: Math.min(mine.length, n - got.length) + 1 }, (_, k) => [...got, ...mine.slice(0, k)]));
  }
  return sets.filter((x) => x.length === n);
}

/** Every link the seat can pay for now, with the cards `bestPay` would use, on the first open slot. */
export function buildable(s: CState, pid: number): Extract<CAction, { t: 'build' }>[] {
  return LINKS.flatMap((l) => { const pay = bestPay(s, pid, l.id); return pay.cards ? [{ t: 'build' as const, link: l.id, slot: s.built[l.id].indexOf(null), cards: pay.cards }] : []; });
}

export function legal(s: CState): CAction[] {
  if (s.phase === 'over') return [];
  const c = s.choice;
  if (c?.kind === 'charters') {
    const sets = Array.from({ length: 1 << c.ids.length }, (_, m) => c.ids.filter((_id, i) => m & (1 << i)));
    return sets.filter((x) => x.length >= c.min).map((ids) => ({ t: 'keep', ids }));
  }
  if (c) return mixes(s.players[c.pid].hand, c.n).map((cards) => ({ t: 'discard', cards }));
  return [
    ...buildable(s, s.active),
    ...([0, 1, 2] as const).filter((i) => s.wagons[i].length).map((from) => ({ t: 'gather' as const, from })),
    ...(s.deck.length || s.discard.length ? [{ t: 'gather' as const, from: 'deck' as const }] : []),
    ...(s.charterDeck.length ? [{ t: 'prospect' as const }] : []),
  ];
}

const hide = (xs: unknown[]) => xs.map(() => HIDDEN);

/** One event as a seat may see it: what rivals drew or chose stays face down. */
function eventFor(e: CEvent, seat: number): CEvent {
  if (!('pid' in e) || e.pid === seat) return e;
  if (e.t === 'gather' && e.from === 'deck') return { ...e, cards: hide(e.cards) };
  if (e.t === 'charters' || e.t === 'kept') return { ...e, ids: hide(e.ids) };
  return e;
}

export function view(full: CState, seat: number): CState {
  const s = structuredClone(full), over = s.phase === 'over';
  s.rng = 0;
  s.deck = hide(s.deck);
  s.bagDeck = hide(s.bagDeck);
  s.charterDeck = hide(s.charterDeck);
  for (const p of s.players) if (p.id !== seat) {
    p.hand = hide(p.hand);
    // at the end everyone's charters are turned up to be scored
    if (!over) p.charters = p.charters.map((c) => ({ id: HIDDEN, kept: c.kept }));
  }
  if (s.choice?.kind === 'charters' && s.choice.pid !== seat) s.choice.ids = hide(s.choice.ids);
  s.events = s.events.map((e) => eventFor(e, seat));
  return s;
}

/** Anything turned over or drawn since (cards, bags, charters, tomorrow's weather)? */
export const reveals = (a: CState, b: CState): boolean => a.drawn !== b.drawn;

/** Which of a seat's charters its own track already joins. */
export const charterDone = (s: CState, pid: number, id: string): boolean => !!POST[id] && joined(s, pid, POST[id].a, POST[id].b);
