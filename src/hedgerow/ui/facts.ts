// What the screen needs to know, worked out from the engine. Pure functions, no React, no DOM.
import {
  answerTo, autoPay, BIRDS, FORAGE, GIFT_TEXT, HOURS, linksAt, NEIGHBOURS, plainName, PLANTS, previewLure, shortfall, songsAt, spacesFor, stationOf, STATIONS, tallyRows, winterPlan,
  type ChoiceOption, type Forage, type HEvent, type Hour, type HPlayer, type HState, type LurePreview, type Purse, type TallyRow,
} from '../engine';

export const sum = (p: Purse) => FORAGE.reduce((n, f) => n + (p[f] ?? 0), 0);
export const samePurse = (a: Purse, b: Purse) => FORAGE.every((f) => (a[f] ?? 0) === (b[f] ?? 0));
export const ordinal = (n: number) => ['none', '1st', '2nd', '3rd', '4th'][n] ?? `${n}th`;

// ---------------------------------------------------------------- where everything goes

/** Sizes of the hedge in pixels, for a stage of any shape. */
export interface Geo { W: number; H: number; cw: number; ch: number; gx: number; gy: number; x0: number; y0: number; /** height of the plants' strip */ foot: number; /** height of a card's name and marks */ label: number; wide: boolean }

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export function layout(W: number, H: number): Geo {
  const wide = W >= 560, gx = wide ? 14 : 5, gy = wide ? 13 : H > 420 ? 8 : 5, pad = wide ? 26 : 7;
  const foot = clamp(H * 0.135, 44, 104), sky = clamp(H * 0.08, 28, 58);
  let ch = (H - sky - foot - 2 * gy - 6) / 3, cw = (W - 2 * pad - 4 * gx) / 5;
  ch = Math.min(ch, cw * (wide ? 1.5 : 1.78));
  cw = Math.min(cw, ch * 0.92);
  const spare = H - sky - foot - 6 - 3 * ch - 2 * gy;
  return { W, H, cw, ch, gx, gy, x0: (W - 5 * cw - 4 * gx) / 2, y0: sky + spare * 0.55, foot, label: wide && ch > 150 ? 44 : ch > 112 ? 26 : 22, wide };
}
export const placeOf = (g: Geo, space: number) => ({ x: g.x0 + stationOf(space) * (g.cw + g.gx), y: g.y0 + Math.floor(space / STATIONS) * (g.ch + g.gy) });

/** The least the hedge shrinks to when a panel is open: its birds stay big enough to tap. */
const LEAST = 0.8;
/** How tall a panel over the foot of the hedge may be before a bird would be hidden behind it. `free`: the room it has below the hedge. */
export const panelRoom = (g: Geo, free: number) => Math.floor(free + g.H - LEAST * (3 * g.ch + 2 * g.gy) - 9);
/** Moves the hedge clear of a panel that covers the bottom `cover` pixels, shrinking it a little if moving isn't enough. */
export function clear(g: Geo, cover: number): { up: number; scale: number } {
  const tall = 3 * g.ch + 2 * g.gy, scale = clamp((g.H - cover - 9) / tall, LEAST, 1);
  return { scale, up: Math.max(0, Math.min(g.y0 * scale - 4, (g.y0 + tall) * scale + 5 - (g.H - cover))) };
}

type Point = { x: number; y: number };
export interface Thread { key: string; space: number; why: 'food' | 'company'; from: Point; to: Point }

/**
 * A line for every link. Food climbs the gap beside its station from the plant, or from the bird
 * below that it feeds too; company clasps two neighbours together at the foot of their pictures.
 */
export function threadsOf(p: Pick<HPlayer, 'hedge' | 'plants'>, g: Geo): Thread[] {
  const out: Thread[] = [], all = p.hedge.map((t, i) => (t ? linksAt(p, i) : []));
  const likes = (a: number, b: number) => all[a].some((l) => l.why === 'company' && l.from === b);
  all.forEach((ls, space) => ls.forEach((l) => {
    const at = placeOf(g, space), key = `${space}:${l.why}`;
    if (l.why === 'food') {
      const x = at.x - Math.min(g.gx, 8) / 2, end = (s: number) => placeOf(g, s).y + g.ch - g.label - 6;
      let below = space + STATIONS;
      while (below < all.length && !all[below].some((o) => o.why === 'food')) below += STATIONS;
      out.push({ key, space, why: 'food', from: { x, y: below < all.length ? end(below) : g.H - g.foot * 0.42 }, to: { x, y: end(space) } });
      return;
    }
    const from = l.from as number, other = placeOf(g, from), both = likes(from, space) ? (space < from ? -1 : 1) : 0;
    if (Math.abs(from - space) === 1) {
      const y = at.y + g.ch - g.label - 9 + both * 6, reach = Math.min(20, g.cw * 0.18), left = from < space;
      out.push({ key, space, why: 'company', from: { x: left ? other.x + g.cw - reach : other.x + reach, y }, to: { x: left ? at.x + reach : at.x + g.cw - reach, y } });
    } else {
      const x = at.x + g.cw * 0.5 + both * 11, above = from < space;
      const upper = Math.min(at.y, other.y) + g.ch - 4, lower = Math.max(at.y, other.y) + 13;
      out.push({ key, space, why: 'company', from: { x, y: above ? upper : lower }, to: { x, y: above ? lower : upper } });
    }
  }));
  return out;
}

// ---------------------------------------------------------------- calling

/** The hour's gift as things to draw, with its numbers taken from the engine's own sentence. */
export function giftParts(hour: Hour): { kind: 'cards' | 'any' | 'stored'; n: number }[] {
  const t = GIFT_TEXT[hour], n = (r: RegExp) => { const m = r.exec(t); return m ? m.slice(1).reduce((a, b) => a * Number(b), 1) : 0; };
  return ([['cards', n(/draw (\d+) card/i)], ['any', n(/take (\d+) forage/i)], ['stored', n(/store (\d+) on each of (\d+)/i)]] as const).filter(([, k]) => k > 0).map(([kind, k]) => ({ kind, n: k }));
}

/** Each bird that sings at an hour, once, with how many times it does. */
export function singers(p: HPlayer, hour: Hour): { space: number; times: number }[] {
  const songs = songsAt(p, hour);
  return [...new Set(songs)].map((space) => ({ space, times: songs.filter((x) => x === space).length }));
}

/** For a song that counts something: what it counts to now. Null for any other. */
export function songCount(p: HPlayer, space: number): number | null {
  const t = p.hedge[space], a = t && BIRDS[t.id].ability;
  if (!a || a.on !== 'wake') return null;
  const e = a.do;
  if (e.k === 'perLink') return linksAt(p, space).length;
  if (e.k !== 'near') return null;
  return NEIGHBOURS[space].filter((n) => { const x = p.hedge[n]; return x && BIRDS[x.id].kin === e.kin; }).length;
}

export const answers = (s: HState, caller: number, hour: Hour) => s.players.filter((p) => p.id !== caller).map((p) => ({ pid: p.id, name: p.name, takes: answerTo(p, hour) }));

// ---------------------------------------------------------------- luring

/** Every exact payment for a card: the one suggested, then smallest first. */
export function payments(p: HPlayer, card: string): Purse[] {
  const first = autoPay(p, card), cost = BIRDS[card]?.cost, out: Purse[] = [];
  if (!cost) return out;
  const { berry, seed, grub } = p.forage;
  for (let b = 0; b <= berry; b++) for (let s = 0; s <= seed; s++) for (let g = 0; g <= grub; g++) {
    const pay: Purse = { ...(b ? { berry: b } : {}), ...(s ? { seed: s } : {}), ...(g ? { grub: g } : {}) };
    if (shortfall(cost, pay) === 0) out.push(pay);
  }
  // paying without swaps first, then whatever leaves the most even store
  const left = (x: Purse) => Math.min(...FORAGE.map((f) => p.forage[f] - (x[f] ?? 0)));
  const rank = (x: Purse) => (first && samePurse(x, first) ? 0 : 1);
  return out.sort((x, y) => rank(x) - rank(y) || sum(x) - sum(y) || left(y) - left(x));
}

/** "2 short", or nothing if the card can be paid for. */
export const shortBy = (p: HPlayer, card: string) => { const n = shortfall(BIRDS[card].cost, p.forage); return n > 0 ? `${n} short` : undefined; };

/** The empty space where a card would do most right now, or null if it has nowhere to go. */
export function bestSpot(s: HState, pid: number, card: string): { space: number; made: LurePreview } | null {
  return spacesFor(s.players[pid], card).map((space) => ({ space, made: previewLure(s, pid, card, space) }))
    .reduce<{ space: number; made: LurePreview } | null>((a, b) => (!a || b.made.points > a.made.points || (b.made.points === a.made.points && b.made.links.length > a.made.links.length) ? b : a), null);
}

// ---------------------------------------------------------------- suggestions, always the player's to change

/** A mix to start the steppers from: what the hand is shortest of. */
export function suggestGain(p: HPlayer, of: Forage[], n: number): Purse {
  const have = { ...p.forage }, want = Object.fromEntries(FORAGE.map((f) => [f, p.hand.reduce((k, id) => k + (BIRDS[id]?.cost[f] ?? 0), 0)])) as Record<Forage, number>, out: Purse = {};
  for (; n > 0; n--) {
    const f = of.reduce((a, b) => (want[b] - have[b] > want[a] - have[a] ? b : a));
    out[f] = (out[f] ?? 0) + 1;
    have[f]++;
  }
  return out;
}

/** Steps one kind up or down and keeps the total at n by moving the largest (or smallest) other kind. */
export function nudge(now: Purse, of: Forage[], f: Forage, by: 1 | -1, n: number): Purse {
  const at = (k: Forage) => now[k] ?? 0, others = of.filter((k) => k !== f);
  if (at(f) + by < 0 || at(f) + by > n || !others.length) return now;
  const other = others.filter((k) => at(k) - by >= 0).sort((a, b) => by * (at(b) - at(a)))[0];
  if (!other) return now;
  return Object.fromEntries(of.map((k) => [k, at(k) + (k === f ? by : k === other ? -by : 0)]).filter(([, k]) => k)) as Purse;
}

/** The bird a stored forage would help most this winter: one that would leave for want of it, dearest first. */
export function suggestStore(p: HPlayer, options: ChoiceOption[]): number {
  const meals = new Map(winterPlan(p).meals.map((m) => [m.space, m]));
  const worth = (o: ChoiceOption) => { const m = meals.get(o.space!), t = p.hedge[o.space!]; return !m || !t ? -1 : m.away ? 10 + m.lost * 2 - (m.need - t.stored) * 3 : m.supply ? 2 + m.supply : 0; };
  return options.reduce((best, o, i) => (worth(o) > worth(options[best]) ? i : best), 0);
}

/** What to give for a swap: the same kind if there is one (a plain gain), or else what there's most of. */
export function suggestGive(p: HPlayer, to: Forage | undefined, options: ChoiceOption[]): number {
  const same = options.findIndex((o) => o.give === to);
  if (same >= 0) return same;
  return options.reduce((best, o, i) => (p.forage[o.give!] > p.forage[options[best].give!] ? i : best), 0);
}

// ---------------------------------------------------------------- the season

/** Turns this player still has this season, counting the one in progress. */
export function turnsLeftFor(s: HState, pid: number): number {
  if (s.phase === 'over') return 0;
  const n = s.players.length, seat = (x: number) => (x - s.first + n) % n;
  return s.turnsLeft - (seat(pid) < seat(s.active) ? 1 : 0);
}

/** How this season's tally stands; null in winter, which has none. */
export function standing(s: HState, round = s.round): { id: string; rows: TallyRow[] } | null {
  const id = s.tallies[round - 1];
  return id ? { id, rows: tallyRows(s, id, round) } : null;
}
export const placeText = (rows: TallyRow[], pid: number) => {
  const r = rows.find((x) => x.pid === pid);
  if (!r || !r.place) return 'none yet';
  return `${rows.filter((x) => x.place === r.place).length > 1 ? 'level ' : ''}${ordinal(r.place)}`;
};

/** The spaces whose birds would fly south if the year ended now. */
export const hungry = (s: HState, p: HPlayer): number[] => (s.options.gentle || s.phase === 'over' ? [] : winterPlan(p).meals.filter((m) => m.away).map((m) => m.space));

// ---------------------------------------------------------------- what happened

export interface Move {
  pid: number | null;
  kind: 'lure' | 'call' | 'note';
  text: string;
  card?: string;
  hour?: Hour;
  /** what the turn brought them, in the log's words */
  got?: string;
  /** what it brought the person reading */
  you?: { forage: Purse; cards: number };
}

const BY_NAME = new Map(Object.keys(BIRDS).map((id) => [plainName(id), id]));

/** What one song or arrival shares with everybody. */
function shared(card: string | undefined, on: 'wake' | 'arrive', times: number, you: { forage: Purse; cards: number }) {
  const a = card ? BIRDS[card].ability : null;
  if (!a || a.on !== on || a.do.k !== 'all') return;
  if (a.do.what === 'card') you.cards += times; else you.forage[a.do.what] = (you.forage[a.do.what] ?? 0) + times;
}

/** The log as moves, oldest first: a turn's gains join the move that brought them. `reader` also gets what each move gave them. */
export function movesOf(s: HState, from: number, reader: number | null): Move[] {
  const out: Move[] = [];
  for (const x of s.log.slice(from)) {
    const p = x.pid === null ? null : s.players[x.pid], rest = p && x.text.startsWith(p.name) ? x.text.slice(p.name.length) : '';
    const lured = /^ lured an? (.+?) into the /.exec(rest), called = /^ called (\w+)(?:\. Singing: (.+?))?\.$/.exec(rest), gained = /^ gained (.+)\.$/.exec(rest);
    const you = { forage: {} as Purse, cards: 0 }, last = out.at(-1);
    if (gained && last && last.pid === x.pid && last.kind !== 'note' && !last.got) { last.got = gained[1]; continue; }
    if (lured) {
      const card = BY_NAME.get(lured[1]);
      shared(card, 'arrive', 1, you);
      out.push({ pid: x.pid, kind: 'lure', text: x.text, card, you });
    } else if (called && HOURS.includes(called[1] as Hour)) {
      const hour = called[1] as Hour, takes = reader !== null && reader !== x.pid ? answerTo(s.players[reader], hour) : null;
      if (takes) you.forage[takes.forage] = 1;
      for (const name of called[2]?.split(', ') ?? []) shared(BY_NAME.get(name.replace(' (twice)', '')), 'wake', name.endsWith('(twice)') ? 2 : 1, you);
      out.push({ pid: x.pid, kind: 'call', text: x.text, hour, you });
    } else out.push({ pid: x.pid, kind: 'note', text: x.text });
  }
  return out;
}

/** What rivals did, and what the seasons did, since this player last moved. Their hedge hasn't changed since, so what they got is exact. */
export function sinceYou(s: HState, pid: number): Move[] {
  let i = s.log.length;
  while (i > 0 && s.log[i - 1].pid !== pid) i--;
  return movesOf(s, i, pid);
}

/** The move to show while a game goes by: the latest thing anybody did. */
export function latest(s: HState, reader: number | null): Move | null {
  return movesOf(s, Math.max(0, s.log.length - 6), reader).filter((m) => m.kind !== 'note').at(-1) ?? null;
}

/** New links in the last action, as thread keys. */
export const freshLinks = (events: HEvent[], pid: number) => new Set(events.flatMap((e) => (e.e === 'link' && e.pid === pid ? [`${e.space}:${e.why}`] : [])));

// ---------------------------------------------------------------- the rules' worked example

/** Three birds along the bank, found from the cards themselves so that it stays true: one with both links, one with none, one with only its food. */
export function example(): Pick<HPlayer, 'hedge' | 'plants'> {
  const bank = Object.values(BIRDS).filter((b) => b.layers.includes('bank')), first = (...ids: string[]) => [...bank].sort((a, b) => Number(ids.includes(b.id)) - Number(ids.includes(a.id)));
  const grows = (f: Forage) => Object.values(PLANTS).find((p) => p.grows === f)!.id;
  for (const a of first('blackbird')) for (const b of first('robin')) for (const c of first('little-owl')) {
    if (a.kin === c.kin || a.company !== b.kin || a.ability.on !== 'wake' || c.company || a === b || b === c || a.food === c.food) continue;
    const other = FORAGE.find((f) => f !== b.food && f !== a.food && f !== c.food) ?? FORAGE.find((f) => f !== b.food)!;
    const hedge: HPlayer['hedge'] = Array.from({ length: 15 }, () => null);
    [a, b, c].forEach((x, i) => { hedge[2 * STATIONS + i] = { id: x.id, stored: 0 }; });
    const p = { hedge, plants: [grows(a.food), grows(other), grows(c.food), grows('seed'), grows('berry')] };
    if ([2, 0, 1].every((n, i) => linksAt(p, 2 * STATIONS + i).length === n)) return p;
  }
  throw new Error('No birds make the example');
}
