// What the table tells you about a position: ways to pay, what a build would bring, what a bag or
// a charter still needs, and what happened while you were away. Pure, and built only from things
// the viewer may know (the full state is on this device in a shared-screen game).
import { LINK, LINKS_AT, MAP_H, MAP_W, REGIONS, TOWN, TOWNS, linkName, measure, otherEnd } from '../engine/map';
import { POST, postName } from '../engine/mail';
import { joined, missing, routeFor } from '../engine/network';
import { bestPay, blocked, costOf, suitOf } from '../engine/pay';
import {
  LINK_POINTS, SUITS, TERRAIN_NAMES, TERRAINS, TOLL,
  type Bag, type CState, type LinkId, type Point, type RegionId, type RouteStep, type Suit, type Town, type TownId, type Work,
} from '../engine/types';
import { townLabel } from './art/Town';

export const plural = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
/** "Pines", or "crew" in the middle of a sentence */
export const suitName = (x: Suit | 'open') => (x === 'crew' ? 'crew' : TERRAIN_NAMES[x]);

export type Counts = Record<Suit, number>;
/** How many of each suit; hidden cards count for nothing. */
export function counts(cards: Work[]): Counts {
  const n = Object.fromEntries(SUITS.map((x) => [x, 0])) as Counts;
  for (const c of cards) { const x = suitOf(c); if (x) n[x]++; }
  return n;
}
/** "2 Pines and 1 crew" */
export function cardsText(cards: Work[]): string {
  const n = counts(cards), out = SUITS.filter((x) => n[x]).map((x) => `${n[x]} ${suitName(x)}`);
  return out.length > 1 ? `${out.slice(0, -1).join(', ')} and ${out[out.length - 1]}` : out[0] ?? plural(cards.length, 'card');
}
/** "Austin and Waco", "Austin, Waco and Tyler" */
export const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

// ---------------------------------------------------------------- building

/** Every different way this hand can pay for a link, the engine's own choice first. Empty if it can't. */
export function payChoices(s: CState, pid: number, link: LinkId): Work[][] {
  const l = LINK[link], best = bestPay(s, pid, link);
  if (!best.cards) return [];
  const hand = s.players[pid].hand, crew = hand.filter((c) => suitOf(c) === 'crew'), n = costOf(s, link), out: Work[][] = [];
  for (const t of l.terrain === 'open' ? TERRAINS : [l.terrain]) {
    const mine = hand.filter((c) => suitOf(c) === t);
    for (let wild = 0; wild < n && wild <= crew.length; wild++) if (n - wild <= mine.length) out.push([...mine.slice(0, n - wild), ...crew.slice(0, wild)]);
  }
  const same = (a: Work[]) => cardsText(a) === cardsText(best.cards!);
  return [best.cards, ...out.filter((x) => !same(x))];
}

export interface Outcome {
  /** points for the track itself */
  track: number;
  /** face-up bags it would deliver, and what a rival is paid */
  mail: { bag: Bag; toll: { pid: number; points: number } | null }[];
  /** charters of this seat it would finish */
  charters: string[];
  /** everything scored at once */
  gain: number;
}
/** What this seat would get for building a link now, whether or not it can pay. */
export function outcome(s: CState, pid: number, link: LinkId): Outcome {
  const l = LINK[link], slot = Math.max(0, s.built[link].indexOf(null));
  const after = {
    built: { ...s.built, [link]: s.built[link].map((x, i) => (i === slot ? pid : x)) },
    players: s.players.map((p) => ({ ...p, points: { ...p.points } })),
  };
  after.players[pid].points.links += LINK_POINTS[l.length];
  const mail: Outcome['mail'] = [];
  for (const bag of s.mail) {
    const route = routeFor(after, pid, bag.a, bag.b);
    if (!route) continue;
    after.players[pid].points.mail += bag.points;
    if (route.toll) after.players[route.toll.pid].points.tolls += TOLL;
    mail.push({ bag, toll: route.toll && { pid: route.toll.pid, points: TOLL } });
  }
  const charters = s.players[pid].charters.map((c) => c.id).filter((id) => POST[id] && !joined(s, pid, POST[id].a, POST[id].b) && joined(after, pid, POST[id].a, POST[id].b));
  return { track: LINK_POINTS[l.length], mail, charters, gain: LINK_POINTS[l.length] + mail.reduce((n, m) => n + m.bag.points, 0) };
}

/** Why a link can't be built by this seat now, in words for its card; null if it can. */
export function whyNot(s: CState, pid: number, link: LinkId): string | null {
  const l = LINK[link], shut = blocked(s, pid, l);
  if (!shut) return bestPay(s, pid, link).why;
  const owners = [...new Set(s.built[link].filter((x) => x !== null))].filter((x) => x !== pid).map((x) => s.players[x!].name);
  if (s.built[link].includes(pid)) return l.slots === 2 && s.built[link].includes(null) ? 'You’ve built one track here; the other is for a rival' : 'You’ve built this one';
  return s.built[link].includes(null) ? shut : `${list(owners)} built this${l.slots === 2 ? ', and both tracks are taken' : ''}`;
}

// ---------------------------------------------------------------- what's still to build

export interface Plan {
  /** links still to build, in order from one town to the other */
  build: LinkId[];
  /** the rival's link the bag would cross, if that's the quickest way */
  via: { link: LinkId; pid: number } | null;
}
export const sectionsIn = (links: LinkId[]) => links.reduce((n, id) => n + LINK[id].length, 0);

/** The least new track that would let this seat carry a bag, using at most one link of a rival's. Null if every way is shut. */
export function mailPlan(s: Pick<CState, 'built'>, pid: number, a: TownId, b: TownId): Plan | null {
  // a place in the search: the town, whether running rights are spent, whether any of the way is our own
  interface At { town: TownId; dist: number; used: boolean; own: boolean; from: At | null; link: LinkId | null; how: 'own' | 'build' | 'via'; pid: number }
  const done = new Set<string>(), todo: At[] = [{ town: a, dist: 0, used: false, own: false, from: null, link: null, how: 'own', pid }];
  const cost = (x: At) => x.dist * 4 + (x.used ? 1 : 0);
  while (todo.length) {
    let i = 0;
    for (let k = 1; k < todo.length; k++) if (cost(todo[k]) < cost(todo[i])) i = k;
    const at = todo.splice(i, 1)[0], key = `${at.town}${Number(at.used)}${Number(at.own)}`;
    if (done.has(key)) continue;
    done.add(key);
    if (at.town === b && at.own) {
      const plan: Plan = { build: [], via: null };
      for (let x: At | null = at; x?.link; x = x.from) { if (x.how === 'build') plan.build.unshift(x.link); if (x.how === 'via') plan.via = { link: x.link, pid: x.pid }; }
      return plan;
    }
    for (const l of LINKS_AT[at.town]) {
      const town = otherEnd(l, at.town), slots = s.built[l.id];
      if (slots.includes(pid)) { todo.push({ ...at, town, own: true, from: at, link: l.id, how: 'own', pid }); continue; }
      if (slots.includes(null)) todo.push({ town, dist: at.dist + l.length, used: at.used, own: true, from: at, link: l.id, how: 'build', pid });
      const rival = slots.find((x) => x !== null);
      if (!at.used && rival !== undefined && rival !== null) todo.push({ ...at, town, used: true, from: at, link: l.id, how: 'via', pid: rival });
    }
  }
  return null;
}

/** The same for a charter, which has to be the seat's own track all the way. */
export const charterPlan = (s: Pick<CState, 'built'>, pid: number, a: TownId, b: TownId): Plan | null => {
  const build = missing(s, pid, a, b);
  return build && { build, via: null };
};
export const missPoints = (points: number) => -Math.floor(points / 2);

/** a loss as it's printed: −6 */
export const minus = (points: number) => `−${Math.abs(missPoints(points))}`;

/** How far along: "Joined", "1 link to go", "Shut out". */
export function progress(plan: Plan | null, whenNone = 'Joined'): string {
  if (!plan) return 'No way left';
  return plan.build.length ? `${plural(plan.build.length, 'link')}, ${plural(sectionsIn(plan.build), 'section')} to go` : whenNone;
}

// ---------------------------------------------------------------- the clock

/** How many of the turns left on the last lap are this seat's. */
export function turnsLeft(s: CState, pid: number): number | null {
  if (s.lastLap === null) return null;
  const n = s.players.length;
  return Array.from({ length: s.lastLap }, (_, i) => (s.active + i) % n).filter((x) => x === pid).length;
}

// ---------------------------------------------------------------- what happened

export interface News { pid: number | null; text: string; links: LinkId[] }
const routeLinks = (route: RouteStep[]) => route.map((r) => r.link);

/** What the last move did, a line each. Never says what a rival drew or kept. */
export function news(s: CState, viewer: number | null): News[] {
  const who = (pid: number) => (pid === viewer ? 'You' : s.players[pid].name), is = (pid: number, you: string, they: string) => `${who(pid)} ${pid === viewer ? you : they}`;
  const out: News[] = [];
  for (const e of s.events) {
    if (e.t === 'gather') {
      const what = e.from !== 'deck' ? `wagon ${e.from + 1}: ${cardsText(e.cards)}` : e.pid === viewer ? cardsText(e.cards) : plural(e.cards.length, 'card');
      out.push({ pid: e.pid, text: is(e.pid, e.from === 'deck' ? 'draw' : 'take', e.from === 'deck' ? 'draws' : 'takes') + ` ${what}`, links: [] });
    }
    if (e.t === 'build') out.push({ pid: e.pid, text: `${is(e.pid, 'build', 'builds')} ${linkName(LINK[e.link])} for ${e.points}`, links: [e.link] });
    if (e.t === 'mail') out.push({ pid: e.pid, text: `${is(e.pid, 'carry', 'carries')} mail, ${postName(POST[e.bag])}, for ${e.points}${e.toll ? `. ${e.toll.pid === viewer ? 'You get' : `${who(e.toll.pid)} gets`} ${e.toll.points}` : ''}`, links: routeLinks(e.route) });
    if (e.t === 'charters') out.push({ pid: e.pid, text: `${is(e.pid, 'draw', 'draws')} ${plural(e.ids.length, 'charter')}`, links: [] });
    if (e.t === 'kept') out.push({ pid: e.pid, text: `${is(e.pid, 'keep', 'keeps')} ${plural(e.ids.length, 'charter')}`, links: [] });
    if (e.t === 'discard') out.push({ pid: e.pid, text: `${is(e.pid, 'put', 'puts')} back ${cardsText(e.cards)}`, links: [] });
    if (e.t === 'lastLap') out.push({ pid: e.pid, text: `${is(e.pid, 'have', 'has')} ${plural(e.pieces, 'piece')} left: the last lap begins`, links: [] });
    if (e.t === 'forfeit') out.push({ pid: e.pid, text: `${is(e.pid, 'leave', 'leaves')} the game; a CPU plays on`, links: [] });
  }
  return out;
}

const LOOKS = / looks at \d+ new charters?\.$/, KEEPS = / keeps \d+ charters?\.$/;
const NAMED = Object.values(LINK).map((l) => [l.id, `builds ${linkName(l)} for `] as const);
/** Everything rivals have done since this seat's last move, oldest first, read from the log. Empty before its first move. */
export function recap(s: CState, viewer: number): News[] {
  let last = s.log.length - 1;
  while (last >= 0 && s.log[last].pid !== viewer) last--;
  if (last < 0) return [];
  const rows = s.log.slice(last + 1).filter((e) => e.pid !== null && !LOOKS.test(e.text));
  // everyone choosing their first charters isn't news
  if (s.round === 1 && rows.every((e) => KEEPS.test(e.text))) return [];
  return rows.map((e) => {
    const name = `${s.players[e.pid!].name} `, rest = (e.text.startsWith(name) ? e.text.slice(name.length) : e.text)
      .replace(new RegExp(`, using ${s.players[viewer].name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}’s (.*) \\((\\d+) points to them\\)`), ', using your $1 ($2 points to you)')
      .replace(': everyone gets one more turn', ': the last lap begins');
    return { pid: e.pid, text: (rest[0].toUpperCase() + rest.slice(1)).replace(/( points?)?\.$/, ''), links: NAMED.filter(([, x]) => e.text.includes(x)).map(([id]) => id) };
  });
}

// ---------------------------------------------------------------- the map's lettering

/** The points a set of links and towns covers, for bringing them into view. */
export const placesOf = (links: readonly LinkId[], towns: readonly TownId[] = []): Point[] => [
  ...links.flatMap((id) => { const { pts } = measure(LINK[id]); return [pts[0], pts[15], pts[30], pts[45], pts[60]]; }),
  ...towns.map((t): Point => [TOWN[t].x, TOWN[t].y]),
];

type Label = Town['label'];
type Box = { x0: number; y0: number; x1: number; y1: number };
/** Room a town's name takes, in map units, drawn at size `k`. */
export function nameBox(town: TownId, k: number, label: Label = townLabel(TOWN[town])): Box {
  const t = TOWN[town], { dx, dy, anchor } = label, pull = 0.35 + 0.65 * k;
  const w = nameWidth(t.name) * k, x = t.x + dx * pull, y = t.y + dy * pull, x0 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return { x0, x1: x0 + w, y0: y - 1.25 * k, y1: y + 1.35 * k };
}
const THIN = new Set([...'iljftr ']);
/** about how wide a name is at size 1 (letters 3.1 units tall in the narrow face) */
export const nameWidth = (name: string) => [...name].reduce((n, c) => n + (THIN.has(c) ? 0.9 : c === c.toUpperCase() || c === 'm' || c === 'w' ? 1.85 : 1.45), 0);
const touch = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
/** other places for a name when its own is taken: right, left, above, below, then the corners */
const SPARE: Label[] = [
  { dx: 2.3, dy: 0, anchor: 'start' }, { dx: -2.3, dy: 0, anchor: 'end' }, { dx: 0, dy: -3, anchor: 'middle' }, { dx: 0, dy: 3, anchor: 'middle' },
  { dx: 1.5, dy: -2.4, anchor: 'start' }, { dx: -1.5, dy: -2.4, anchor: 'end' }, { dx: 1.5, dy: 2.4, anchor: 'start' }, { dx: -1.5, dy: 2.4, anchor: 'end' },
];
/**
 * Where each town's name goes at size `k` so that no two touch: its usual place if that's free, or
 * another beside the town. The towns in `first` choose first. A name with nowhere to go is left out.
 */
export function placeNames(k: number, first: TownId[] = []): Map<TownId, Label> {
  const order = [...first, ...[...TOWNS].sort((a, b) => b.name.length - a.name.length).map((t) => t.id)];
  const at = new Map<TownId, Label>(), boxes: Box[] = [], r = 1.3 * Math.min(1, k);
  const marks = TOWNS.map((t) => ({ id: t.id, box: { x0: t.x - r, x1: t.x + r, y0: t.y - r, y1: t.y + r } }));
  for (const pass of [[0], SPARE.map((_, i) => i + 1)]) {
    for (const id of order) {
      if (at.has(id)) continue;
      for (const i of pass) {
        const label = i ? SPARE[i - 1] : townLabel(TOWN[id]), b = nameBox(id, k, label);
        if (b.x0 < 0 || b.x1 > MAP_W || boxes.some((o) => touch(b, o)) || (i && marks.some((m) => m.id !== id && touch(b, m.box)))) continue;
        at.set(id, label);
        boxes.push(b);
        break;
      }
    }
  }
  return at;
}

export interface RegionTag { id: RegionId; name: string; x: number; y: number; w: number; on: boolean }
/** Where to letter each region when a company's reach is shown at size `k`: as near its middle as the marks, the company's track, the names in `names` and the other tags allow. */
export function placeRegions(k: number, names: ReadonlyMap<TownId, Label>, reached: ReadonlySet<RegionId>, track: Iterable<LinkId>): RegionTag[] {
  const r = 1.7 * Math.min(1, k);
  const taken: Box[] = [...placesOf([...track]).map(([x, y]) => ({ x0: x - 0.8, x1: x + 0.8, y0: y - 0.8, y1: y + 0.8 })), ...TOWNS.map((t) => ({ x0: t.x - r, x1: t.x + r, y0: t.y - r, y1: t.y + r })), ...[...names].map(([t, label]) => nameBox(t, k, label))];
  return REGIONS.map(({ id, name }) => {
    const on = reached.has(id), w = nameWidth(name) + 2.4 + (on ? 2.6 : 0), hw = (w * k) / 2, hh = 2.4 * k;
    const towns = TOWNS.filter((t) => t.region === id), mx = towns.reduce((n, t) => n + t.x, 0) / towns.length, my = towns.reduce((n, t) => n + t.y, 0) / towns.length;
    let best = { x: mx, y: my, far: Infinity };
    for (let dx = -18; dx <= 18; dx += 1.5) for (let dy = -18; dy <= 18; dy += 1.5) {
      const x = Math.max(hw + 1, Math.min(MAP_W - hw - 1, mx + dx)), y = Math.max(hh + 5, Math.min(MAP_H - hh - 1, my + dy)), far = Math.hypot(x - mx, (y - my) * 1.3);
      if (far < best.far && !taken.some((o) => touch(o, { x0: x - hw, x1: x + hw, y0: y - hh, y1: y + hh }))) best = { x, y, far };
    }
    taken.push({ x0: best.x - hw, x1: best.x + hw, y0: best.y - hh, y1: best.y + hh });
    return { id, name, x: best.x, y: best.y, w, on };
  });
}
