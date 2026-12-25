// Hedgerow rules engine. `applyMut` is the only way a game changes: it checks a whole action, then
// does it and works through `queue` until the active player must choose something or the turn ends.
import { forfeitSeat, HIDDEN, log, random, shuffle, type SeatSpec, type Standing } from '../../kit/engine';
import { BIRDS, DECK, PLANTS } from './birds';
import { hasBoth, links, linksAt, NEIGHBOURS } from './links';
import { autoPay, checkPay, spacesFor, whyNot } from './pay';
import { birdCount, partsOf, previewLure, totalOf, winterPlan } from './score';
import { TALLIES, TALLY_IDS, tallyRows } from './tallies';
import { aName, effectText, nameOf, plainName, points, purseText, SEASON_NAMES } from './text';
import {
  FORAGE, HAND_LIMIT, HOURS, LANE, layerOf, SPACES, START_FORAGE, START_HAND, stationOf, TURNS,
  type Choice, type ChoiceOption, type Effect, type Forage, type HAction, type HEvent, type HOptions, type HPlayer, type Hour, type HState, type Purse, type Task, type Why,
} from './types';

const fail = (msg: string): never => { throw new Error(msg); };
const emit = (s: HState, ...e: HEvent[]) => { s.events.push(...e); };
const noHaul = (): HState['haul'] => ({ forage: {}, cards: 0, stored: 0 });

// ---------------------------------------------------------------- setup

export const cleanOptions = (raw: unknown): HOptions => ({ gentle: !!raw && typeof raw === 'object' && (raw as { gentle?: unknown }).gentle === true });

export function create(seats: SeatSpec[], options: HOptions, seed: number): HState {
  if (seats.length < 2 || seats.length > 4) fail('Hedgerow is for 2 to 4 players');
  const s: HState = {
    game: 'hedgerow', v: 1, rng: seed | 0, phase: 'play', round: 1, turn: 0, players: [], log: [], options: cleanOptions(options),
    deck: [], discard: [], lane: [], lastHour: null, tallies: [], turnsLeft: TURNS[0], active: 0, first: 0, queue: [], choice: null, haul: noHaul(), events: [],
  };
  s.deck = shuffle(s, DECK);
  s.tallies = shuffle(s, TALLY_IDS).slice(0, 3);
  // the game's five plants, one or two for each forage: every hedge has all five, in its own order
  const byForage = shuffle(s, FORAGE).map((f) => shuffle(s, Object.keys(PLANTS).filter((id) => PLANTS[id].grows === f)));
  const plants = byForage.flatMap((ids, i) => ids.slice(0, i === 0 ? 1 : 2));
  s.players = seats.map((x, id) => ({
    id, name: x.name, color: x.color, cpu: x.cpu, hand: s.deck.splice(-START_HAND), forage: { berry: 0, seed: 0, grub: 0 },
    hedge: Array.from({ length: SPACES }, () => null), plants: shuffle(s, plants), tallyPoints: [],
  }));
  s.lane = s.deck.splice(-LANE);
  s.first = Math.floor(random(s) * seats.length);
  for (const p of s.players) p.forage = { ...START_FORAGE[p.id === s.first ? 'first' : 'others'] };
  startSeason(s);
  return s;
}

function startSeason(s: HState) {
  s.turnsLeft = TURNS[s.round - 1];
  s.active = s.first;
  const t = TALLIES[s.tallies[s.round - 1]];
  log(s, null, `${SEASON_NAMES[s.round - 1]} begins: ${s.turnsLeft} turns each. ${s.players[s.first].name} goes first.${t ? ` Its tally: ${t.text.toLowerCase()}.` : ''}`);
  emit(s, { e: 'season', round: s.round, first: s.first });
  if (s.round > 1) sweepLane(s);
  emit(s, { e: 'turn', pid: s.active });
}

// ---------------------------------------------------------------- questions about a state

export const decider = (s: HState) => s.active;

/** The spaces that would sing at an hour, in order; a bird with both links comes twice. */
export const songsAt = (p: HPlayer, hour: Hour): number[] => p.hedge.flatMap((t, i) => {
  const c = t && BIRDS[t.id];
  return !c || c.hour !== hour || c.ability.on !== 'wake' ? [] : hasBoth(p, i) ? [i, i] : [i];
});

/** What this player would take if a rival called the hour, and the bird that answers; null if none would. */
export function answerTo(p: HPlayer, hour: Hour): { space: number; forage: Forage } | null {
  const space = p.hedge.findIndex((t) => t && BIRDS[t.id].hour === hour);
  return space < 0 ? null : { space, forage: PLANTS[p.plants[stationOf(space)]].grows };
}

/** Cards the active player must discard now, one `discard` action each. */
export const mustDiscard = (s: HState) => (s.phase === 'play' && !s.choice && s.queue[0]?.k === 'trim' ? Math.max(0, s.players[s.active].hand.length - HAND_LIMIT) : 0);

/** Turns each player has left in the year, counting one in progress. */
export const turnsAhead = (s: HState) => s.turnsLeft + TURNS.slice(s.round).reduce((a, b) => a + b, 0);

// ---------------------------------------------------------------- cards

/** The next card, making a new deck from the discards if it has run out. */
function fromDeck(s: HState): string | null {
  if (!s.deck.length && s.discard.length) {
    s.deck = shuffle(s, s.discard);
    s.discard = [];
    emit(s, { e: 'shuffle', cards: s.deck.length });
    log(s, null, 'The deck ran out, so the discards were shuffled into a new one.');
  }
  return s.deck.pop() ?? null;
}

function takeCard(s: HState, p: HPlayer, from: number | 'deck', why: Why, space: number | null) {
  const card = from === 'deck' ? fromDeck(s) : s.lane[from];
  if (!card) return;
  p.hand.push(card);
  if (p.id === s.active) s.haul.cards++;
  emit(s, { e: 'draw', pid: p.id, card, from, why, space });
  if (from === 'deck') return;
  const next = fromDeck(s);
  if (next) { s.lane[from] = next; emit(s, { e: 'refill', slot: from, card: next }); } else s.lane.splice(from, 1);
}

function sweepLane(s: HState) {
  const gone = s.lane;
  s.lane = [];
  while (s.lane.length < LANE && s.deck.length) s.lane.push(s.deck.pop()!);
  s.discard.push(...gone);
  while (s.lane.length < LANE) { const c = fromDeck(s); if (!c) break; s.lane.push(c); }
  emit(s, { e: 'sweep', gone, lane: [...s.lane] });
}

// ---------------------------------------------------------------- gains and choices

function gain(s: HState, p: HPlayer, got: Purse, why: Why, space: number | null) {
  for (const f of FORAGE) if (got[f]) {
    p.forage[f] += got[f];
    if (p.id === s.active) s.haul.forage[f] = (s.haul.forage[f] ?? 0) + got[f];
  }
  emit(s, { e: 'gain', pid: p.id, got, why, space });
}

function storeOn(s: HState, p: HPlayer, space: number, n: number, why: Why) {
  p.hedge[space]!.stored += n;
  s.haul.stored += n;
  emit(s, { e: 'store', pid: p.id, space, n, why });
}

/** Every mix of n forage from these kinds: 2 berries, 1 berry and 1 seed, 2 seeds... */
const mixes = ([f, ...rest]: Forage[], n: number): Purse[] => (rest.length
  ? Array.from({ length: n + 1 }, (_, i) => mixes(rest, i).map((m): Purse => ({ ...(n - i ? { [f]: n - i } : {}), ...m }))).flat()
  : [n ? { [f]: n } : {}]);

/** Asks the active player, or answers for them when there's nothing to decide. */
function ask(s: HState, c: Choice) {
  if (!c.options.length) return;
  if (c.options.length === 1 && !c.optional) settle(s, c, c.options[0]); else s.choice = c;
}

function doGain(s: HState, p: HPlayer, of: Forage[], n: number, why: Why, space: number | null) {
  if (n > 0) ask(s, { kind: 'gain', pid: p.id, prompt: n > 1 ? `Choose ${n} forage` : 'Choose a forage', options: mixes(of, n).map((g) => ({ label: purseText(g), gain: g })), optional: false, why, space, pick: { of: [...of], n } });
}

function doDraw(s: HState, p: HPlayer, n: number, why: Why, space: number | null) {
  // every bird is in someone's hand or hedge (common late in a four-player year): take forage instead
  if (!s.lane.length && !s.deck.length && !s.discard.length) { doGain(s, p, [...FORAGE], n, why, space); return; }
  if (n > 1) s.queue.unshift({ k: 'draw', n: n - 1, why, space });
  const options: ChoiceOption[] = s.lane.map((card, i) => ({ label: nameOf(card), draw: i, card }));
  if (s.deck.length || s.discard.length) options.push({ label: 'Top of the deck', draw: 'deck' });
  ask(s, { kind: 'draw', pid: p.id, prompt: n > 1 ? `Draw a card (${n} to draw)` : 'Draw a card', options, optional: false, why, space });
}

/** Dusk: store 1 on each of up to n different birds. */
function doStore(s: HState, p: HPlayer, n: number, done: number[]) {
  const free = p.hedge.flatMap((t, i) => (t && !done.includes(i) ? [i] : []));
  if (free.length <= n) { for (const i of free) storeOn(s, p, i, 1, 'gift'); return; }
  if (n > 1) s.queue.unshift({ k: 'store', n: n - 1, done });
  ask(s, {
    kind: 'store', pid: p.id, prompt: done.length ? 'Store 1 forage on another bird' : 'Store 1 forage on a bird', optional: false, why: 'gift', space: null,
    options: free.map((space) => ({ label: nameOf(p.hedge[space]!.id), space, card: p.hedge[space]!.id })),
  });
}

/** Does one ability for the active player's bird at `space`. */
function doEffect(s: HState, e: Effect, why: 'wake' | 'arrive', space: number) {
  const p = s.players[s.active], here = p.hedge[space]!;
  switch (e.k) {
    case 'gain': return doGain(s, p, e.of, e.n, why, space);
    case 'near': return doGain(s, p, e.of, NEIGHBOURS[space].filter((n) => { const t = p.hedge[n]; return t && BIRDS[t.id].kin === e.kin; }).length, why, space);
    case 'perLink': return doGain(s, p, e.of, linksAt(p, space).length, why, space);
    case 'draw': return doDraw(s, p, e.n, why, space);
    case 'store': return storeOn(s, p, space, e.n, why);
    case 'swap':
      return ask(s, {
        kind: 'swap', pid: p.id, prompt: `Swap 1 forage for ${purseText({ [e.to]: 2 })}?`, optional: true, why, space, gets: { [e.to]: 2 },
        options: FORAGE.filter((f) => p.forage[f] > 0).map((f) => ({ label: `Give 1 ${f}`, give: f })),
      });
    case 'copy': {
      const seen = new Set<string>(), options: ChoiceOption[] = [];
      for (const n of NEIGHBOURS[space]) {
        const t = p.hedge[n], a = t && BIRDS[t.id].ability;
        if (!a || a.on !== 'wake' || a.do.k === 'copy') continue;
        const song = effectText(a.do);
        if (!seen.has(song)) { seen.add(song); options.push({ label: `${nameOf(t.id)}: ${song.toLowerCase()}`, space: n, card: t.id }); }
      }
      return ask(s, { kind: 'copy', pid: p.id, prompt: `Whose song does the ${plainName(here.id)} copy?`, options, optional: false, why, space });
    }
    case 'all': {
      const rivals = s.players.filter((x) => x !== p);
      if (e.what === 'card') {
        for (const r of rivals) takeCard(s, r, 'deck', 'shared', space);
        return doDraw(s, p, 2, why, space);
      }
      gain(s, p, { [e.what]: 2 }, why, space);
      for (const r of rivals) gain(s, r, { [e.what]: 1 }, 'shared', space);
    }
  }
}

/** Carries out one chosen option. */
function settle(s: HState, c: Choice, o: ChoiceOption) {
  const p = s.players[c.pid];
  switch (c.kind) {
    case 'gain': return gain(s, p, { ...o.gain }, c.why, c.space);
    case 'draw': return takeCard(s, p, o.draw!, c.why, c.space);
    case 'store': {
      const next = s.queue[0];
      if (next?.k === 'store') s.queue[0] = { ...next, done: [...next.done, o.space!] };
      return storeOn(s, p, o.space!, 1, c.why);
    }
    case 'swap':
      p.forage[o.give!]--;
      s.haul.forage[o.give!] = (s.haul.forage[o.give!] ?? 0) - 1;
      emit(s, { e: 'give', pid: p.id, gave: { [o.give!]: 1 }, space: c.space! });
      return gain(s, p, { ...c.gets }, c.why, c.space);
    case 'copy': {
      const a = BIRDS[p.hedge[o.space!]!.id].ability;
      emit(s, { e: 'copy', pid: p.id, space: c.space!, from: o.space! });
      if (a.on === 'wake') doEffect(s, a.do, 'wake', c.space!);
    }
  }
}

// ---------------------------------------------------------------- the turn

const gifts = (hour: Hour): Task[] => {
  switch (hour) {
    case 'dawn': return [{ k: 'draw', n: 2, why: 'gift', space: null }];
    case 'day': return [{ k: 'gain', of: [...FORAGE], n: 3, why: 'gift', space: null }];
    case 'dusk': return [{ k: 'gain', of: [...FORAGE], n: 1, why: 'gift', space: null }, { k: 'store', n: 2, done: [] }];
  }
};

/** The last steps of every turn. In spring, summer and autumn your last one ends at the hand limit. */
const lastSteps = (s: HState): Task[] => (s.turnsLeft === 1 && s.round < TURNS.length ? [{ k: 'trim' }, { k: 'end' }] : [{ k: 'end' }]);

function step(s: HState, t: Task) {
  const p = s.players[s.active];
  switch (t.k) {
    case 'gain': return doGain(s, p, t.of, t.n, t.why, t.space);
    case 'draw': return doDraw(s, p, t.n, t.why, t.space);
    case 'store': return doStore(s, p, t.n, t.done);
    case 'sing': {
      const card = p.hedge[t.space]!.id, a = BIRDS[card].ability;
      emit(s, { e: 'sing', pid: p.id, space: t.space, card, again: t.again });
      if (a.on === 'wake') doEffect(s, a.do, 'wake', t.space);
      return;
    }
    case 'arrive': {
      const a = BIRDS[p.hedge[t.space]!.id].ability;
      if (a.on === 'arrive') doEffect(s, a.do, 'arrive', t.space);
      return;
    }
    case 'reply':
      for (const r of s.players) {
        const a = r !== p && answerTo(r, t.hour);
        if (a) gain(s, r, { [a.forage]: 1 }, 'answer', a.space);
      }
      return;
    case 'trim': return;
    case 'end': return endTurn(s);
  }
}

/** Works through the queue until the active player has something to decide. */
function run(s: HState) {
  while (s.phase === 'play' && !s.choice && !mustDiscard(s) && s.queue.length) step(s, s.queue.shift()!);
}

function endTurn(s: HState) {
  const p = s.players[s.active], h = s.haul;
  const net: Purse = Object.fromEntries(FORAGE.map((f) => [f, Math.max(0, h.forage[f] ?? 0)]));
  const got = [
    ...(FORAGE.some((f) => net[f]) ? [purseText(net)] : []),
    ...(h.cards ? [`${h.cards} card${h.cards === 1 ? '' : 's'}`] : []),
    ...(h.stored ? [`${h.stored} stored`] : []),
  ];
  if (got.length) log(s, p.id, `${p.name} gained ${got.join('; ')}.`);
  s.haul = noHaul();
  s.active = (s.active + 1) % s.players.length;
  if (s.active === s.first && --s.turnsLeft === 0) endSeason(s);
  else emit(s, { e: 'turn', pid: s.active });
}

function endSeason(s: HState) {
  if (s.round === TURNS.length) { winter(s); finish(s); return; }
  const id = s.tallies[s.round - 1], rows = tallyRows(s, id, s.round);
  for (const r of rows) s.players[r.pid].tallyPoints.push(r.points);
  emit(s, { e: 'tally', round: s.round, tally: id, rows });
  const won = rows.filter((r) => r.points).map((r) => `${s.players[r.pid].name} ${r.points}`);
  log(s, null, `${SEASON_NAMES[s.round - 1]}’s tally, ${TALLIES[id].text.toLowerCase()}: ${won.length ? `${won.join(', ')}.` : 'nobody scores.'}`);
  s.round++;
  s.first = (s.first + 1) % s.players.length;
  startSeason(s);
}

function winter(s: HState) {
  if (s.options.gentle) return;
  for (const p of s.players) {
    const plan = winterPlan(p);
    let left = plan.supply;
    for (const f of [...FORAGE].sort((a, b) => p.forage[b] - p.forage[a])) { const n = Math.min(left, p.forage[f]); p.forage[f] -= n; left -= n; }
    let gone = 0;
    for (const m of plan.meals) {
      const t = p.hedge[m.space]!;
      t.stored -= m.store;
      if (!m.away) { emit(s, { e: 'feed', pid: p.id, space: m.space, card: t.id, store: m.store, supply: m.supply }); continue; }
      t.away = true;
      gone++;
      emit(s, { e: 'away', pid: p.id, space: m.space, card: t.id, lost: m.lost });
    }
    if (plan.meals.length) log(s, p.id, gone ? `${gone} of ${p.name}’s ${plan.meals.length} birds go${gone === 1 ? 'es' : ''} hungry and fl${gone === 1 ? 'ies' : 'y'} south.` : `All of ${p.name}’s birds stay the winter.`);
  }
}

function finish(s: HState) {
  s.phase = 'over';
  s.queue = [];
  s.choice = null;
  emit(s, { e: 'end' });
  const best = standings(s)[0];
  log(s, null, `The year is over. ${s.players[best.pid].name} wins${s.endedBy ? '' : ` with ${points(best.total)}`}.`);
}

/** Best first: points, then links, then birds. Whoever gave up comes last. */
export function standings(s: HState): Standing[] {
  const rows = s.players.map((p) => { const parts = partsOf(p); return { p, parts, total: totalOf(parts) }; });
  rows.sort((a, b) => Number(!!a.p.forfeited) - Number(!!b.p.forfeited) || b.total - a.total || links(b.p).length - links(a.p).length || birdCount(b.p) - birdCount(a.p) || a.p.id - b.p.id);
  return rows.map(({ p, parts, total }) => ({ pid: p.id, total, parts: { ...parts } }));
}

// ---------------------------------------------------------------- actions

export function applyMut(s: HState, a: HAction): void {
  if (s.phase === 'over') fail('The game is over');
  if (!a || typeof a !== 'object') fail('That isn’t a move');
  const p = s.players[s.active];
  const begin = () => { s.events = []; s.turn++; };
  const free = () => {
    if (s.choice) fail(`Finish this first: ${s.choice.prompt}`);
    const n = mustDiscard(s);
    if (n) fail(`Discard ${n} card${n === 1 ? '' : 's'} first: you can keep ${HAND_LIMIT} at a season’s end`);
  };
  switch (a.t) {
    case 'lure': {
      free();
      if (typeof a.card !== 'string') fail('Choose a bird to lure');
      if (typeof a.space !== 'number') fail('Choose a space for it');
      const why = whyNot(p, a.card, a.space);
      if (why) fail(why);
      const pay = checkPay(p, a.card, a.pay);
      begin();
      lure(s, p, a.card, a.space, pay);
      break;
    }
    case 'call':
      free();
      if (!HOURS.includes(a.hour)) fail('Call dawn, day or dusk');
      begin();
      call(s, p, a.hour);
      break;
    case 'answer': {
      const c = s.choice ?? fail('There’s nothing to choose right now');
      if (a.choice === null) { if (!c.optional) fail('You have to choose one'); } else if (!Number.isInteger(a.choice) || !c.options[a.choice]) fail('That isn’t one of the choices');
      begin();
      s.choice = null;
      if (a.choice !== null) settle(s, c, c.options[a.choice]);
      break;
    }
    case 'discard':
      if (!mustDiscard(s)) fail('You don’t need to discard');
      if (!p.hand.includes(a.card)) fail('That card isn’t in your hand');
      begin();
      p.hand.splice(p.hand.indexOf(a.card), 1);
      s.discard.push(a.card);
      emit(s, { e: 'discard', pid: p.id, card: a.card });
      break;
    default: fail('That isn’t a move');
  }
  run(s);
}

function lure(s: HState, p: HPlayer, card: string, space: number, pay: Purse) {
  const made = previewLure(s, p.id, card, space);
  for (const f of FORAGE) p.forage[f] -= pay[f] ?? 0;
  p.hand.splice(p.hand.indexOf(card), 1);
  p.hedge[space] = { id: card, stored: 0 };
  emit(s, { e: 'lure', pid: p.id, card, space, pay, points: made.points }, ...made.links.map((l): HEvent => ({ e: 'link', pid: p.id, ...l })));
  const n = made.links.length;
  log(s, p.id, `${p.name} lured ${aName(card)} into the ${layerOf(space)}${n ? `, making ${n} link${n === 1 ? '' : 's'}` : ''}.`);
  s.queue = [{ k: 'arrive', space }, ...lastSteps(s)];
}

function call(s: HState, p: HPlayer, hour: Hour) {
  const songs = songsAt(p, hour);
  emit(s, { e: 'call', pid: p.id, hour, was: s.lastHour, songs });
  s.lastHour = hour;
  const who = [...new Set(songs)].map((i) => plainName(p.hedge[i]!.id) + (songs.indexOf(i) !== songs.lastIndexOf(i) ? ' (twice)' : ''));
  log(s, p.id, `${p.name} called ${hour}${who.length ? `. Singing: ${who.join(', ')}` : ''}.`);
  s.queue = [...gifts(hour), ...songs.map((space, i): Task => ({ k: 'sing', space, again: songs[i - 1] === space })), { k: 'reply', hour }, ...lastSteps(s)];
}

export function legal(s: HState): HAction[] {
  if (s.phase === 'over') return [];
  const p = s.players[s.active];
  if (s.choice) return [...s.choice.options.map((_, choice): HAction => ({ t: 'answer', choice })), ...(s.choice.optional ? [{ t: 'answer', choice: null } satisfies HAction] : [])];
  if (mustDiscard(s)) return p.hand.map((card) => ({ t: 'discard', card }));
  const lures = p.hand.flatMap((card): HAction[] => {
    const pay = autoPay(p, card);
    return pay ? spacesFor(p, card).map((space) => ({ t: 'lure', card, space, pay: { ...pay } })) : [];
  });
  return [...lures, ...HOURS.map((hour): HAction => ({ t: 'call', hour }))];
}

export function forfeitMut(s: HState, pid: number): void {
  const over = forfeitSeat(s, pid);
  s.events = [{ e: 'forfeit', pid }];
  s.turn++;
  if (over) finish(s);
}

// ---------------------------------------------------------------- what each seat sees

export function view(s: HState, seat: number): HState {
  const v = structuredClone(s);
  v.rng = 0;
  v.deck = v.deck.map(() => HIDDEN);
  for (const p of v.players) if (p.id !== seat) p.hand = p.hand.map(() => HIDDEN);
  for (const e of v.events) if (e.e === 'draw' && e.from === 'deck' && e.pid !== seat) e.card = HIDDEN;
  return v;
}

/** Any card turned over or drawn: each one changes the deck, the lane or the seed. */
export const reveals = (a: HState, b: HState) => a.rng !== b.rng || a.deck.length !== b.deck.length || a.lane.join() !== b.lane.join();
