// What the phone table shows, worked out from the game: which picture stands for each goal and
// event, what an event would do to a player, what a move would change, and each tab's one-line
// fact. No React here, so it can be tested on its own.
import type { Action, GameState, Op, Res, Tag } from '../../engine/types';
import { RESOURCES, TAGS } from '../../engine/types';
import { applyAction } from '../../engine/game';
import { CARDS } from '../../engine/cards';
import { eventsPlayed, tagCount } from '../../engine/helpers';
import { MAX_VENUS, maxOceans, maxOxy, maxTemp } from '../../engine/board';
import { coloniesInPlay, colonyDef, fleetsFree, tradeTrack } from '../../engine/colonies';
import { eventDef, influence, PARTY_DEFS } from '../../engine/turmoil';
import { canClaimMilestone, gameAwards, gameMilestones, SP_COST, spCost } from '../../engine/queries';
import { cardRows } from '../cardFx';
import { fmtTemp, RES_LABEL, resLabel, signed } from '../format';
import { nextRewards, REWARD_SHORT, trackRewards, type RewardKind } from '../trackRewards';

// ---------- pictures ----------
/** A picture's name, drawn by Pict: `tag-earth`, `res-steel`, `prod-heat`, `tile-city`, `card-event`… */
export type PicKey = string;

/** What each milestone and award counts, as one to three pictures and a few words. */
export const GOAL_ART: Record<string, { pics: PicKey[]; short: string }> = {
  terraformer: { pics: ['tr'], short: 'Terraform rating' },
  mayor: { pics: ['tile-city'], short: 'Cities' },
  gardener: { pics: ['tile-greenery'], short: 'Greeneries' },
  builder: { pics: ['tag-building'], short: 'Building tags' },
  planner: { pics: ['card'], short: 'Cards in hand' },
  diversifier: { pics: ['tag-science', 'tag-earth', 'tag-plant'], short: 'Different tags' },
  tactician: { pics: ['card-req'], short: 'Cards with needs' },
  'polar-explorer': { pics: ['tile-south'], short: 'Bottom 2 rows' },
  energizer: { pics: ['prod-energy'], short: 'Energy production' },
  'rim-settler': { pics: ['tag-jovian'], short: 'Jovian tags' },
  generalist: { pics: ['prod-mc', 'prod-plants', 'prod-heat'], short: 'All productions up' },
  specialist: { pics: ['prod-any'], short: 'Best production' },
  ecologist: { pics: ['tag-plant', 'tag-microbe', 'tag-animal'], short: 'Bio tags' },
  tycoon: { pics: ['card-green', 'card-blue'], short: 'Green, blue cards' },
  legend: { pics: ['card-event'], short: 'Events played' },
  manager: { pics: ['tile-special'], short: 'Special tiles' },
  trader: { pics: ['cres-microbe', 'cres-animal', 'cres-floater'], short: 'Kinds on cards' },
  metallurgist: { pics: ['prod-steel', 'prod-titanium'], short: 'Metal production' },
  researcher: { pics: ['tag-science'], short: 'Science tags' },
  architect: { pics: ['tag-city'], short: 'City tags' },
  coastguard: { pics: ['tile-coast'], short: 'Tiles by oceans' },
  forester: { pics: ['prod-plants'], short: 'Plant production' },
  fundraiser: { pics: ['prod-mc'], short: 'M€ production' },
  terran: { pics: ['tag-earth'], short: 'Earth tags' },
  landshaper: { pics: ['tile-city', 'tile-greenery', 'tile-special'], short: 'One of each tile' },
  merchant: { pics: ['res-steel', 'res-plants', 'res-heat'], short: '3 of everything' },
  sponsor: { pics: ['card-20'], short: 'Cards costing 20+' },
  agronomist: { pics: ['tag-plant'], short: 'Plant tags' },
  engineer: { pics: ['prod-energy', 'prod-heat'], short: 'Energy, heat prod.' },
  spacefarer: { pics: ['tag-space'], short: 'Space tags' },
  geologist: { pics: ['tile-volcano'], short: 'Tiles by volcanoes' },
  farmer: { pics: ['cres-microbe', 'cres-animal'], short: 'Microbes, animals' },
  pioneer: { pics: ['colony'], short: 'Colonies' },
  planetologist: { pics: ['tag-earth', 'tag-venus', 'tag-jovian'], short: '2 of each planet' },
  lobbyist: { pics: ['delegate'], short: 'Delegates sent' },
  hoverlord: { pics: ['cres-floater'], short: 'Floaters on cards' },
  // awards
  landlord: { pics: ['tile-greenery', 'tile-city'], short: 'Tiles on Mars' },
  banker: { pics: ['prod-mc'], short: 'M€ production' },
  scientist: { pics: ['tag-science'], short: 'Science tags' },
  thermalist: { pics: ['res-heat'], short: 'Heat' },
  miner: { pics: ['res-steel', 'res-titanium'], short: 'Steel, titanium' },
  cultivator: { pics: ['tile-greenery'], short: 'Greeneries' },
  magnate: { pics: ['card-green'], short: 'Green cards' },
  'space-baron': { pics: ['tag-space'], short: 'Space tags' },
  excentric: { pics: ['cres-microbe', 'cres-animal'], short: 'Resources on cards' },
  contractor: { pics: ['tag-building'], short: 'Building tags' },
  celebrity: { pics: ['card-20'], short: 'Cards costing 20+' },
  industrialist: { pics: ['res-steel', 'res-energy'], short: 'Steel, energy' },
  'desert-settler': { pics: ['tile-south'], short: 'Tiles in the south' },
  'estate-dealer': { pics: ['tile-coast'], short: 'Tiles by oceans' },
  benefactor: { pics: ['tr'], short: 'Terraform rating' },
  suburbian: { pics: ['tile-edge'], short: 'Tiles on the edge' },
  investor: { pics: ['tag-earth'], short: 'Earth tags' },
  botanist: { pics: ['prod-plants'], short: 'Plant production' },
  incorporator: { pics: ['card-10'], short: 'Cards costing ≤10' },
  metropolist: { pics: ['tile-city'], short: 'Cities' },
  electrician: { pics: ['tag-power'], short: 'Power tags' },
  founder: { pics: ['tile-near'], short: 'By special tiles' },
  mogul: { pics: ['prod-steel', 'prod-plants', 'prod-heat'], short: 'Production, not M€' },
  zoologist: { pics: ['cres-animal', 'cres-microbe'], short: 'Animals, microbes' },
  forecaster: { pics: ['card-req'], short: 'Cards with needs' },
  collector: { pics: ['res-steel', 'res-plants', 'cres-microbe'], short: 'Kinds of resource' },
  innovator: { pics: ['card-green', 'card-blue', 'card-event'], short: 'Cards played' },
  constructor: { pics: ['tile-city', 'colony'], short: 'Cities, colonies' },
  manufacturer: { pics: ['prod-steel', 'prod-heat'], short: 'Steel, heat prod.' },
  physicist: { pics: ['tag-science', 'tag-space'], short: 'Science, space tags' },
  traveller: { pics: ['tag-jovian', 'tag-earth'], short: 'Jovian, Earth tags' },
  landscaper: { pics: ['tile-group'], short: 'Biggest group' },
  highlander: { pics: ['tile-inland'], short: 'Away from oceans' },
  promoter: { pics: ['card-event'], short: 'Events played' },
  blacksmith: { pics: ['prod-steel', 'prod-titanium'], short: 'Metal production' },
  venuphile: { pics: ['tag-venus'], short: 'Venus tags' },
};
/** Own keys only: "constructor" is also the name of something every object has. */
export const goalArt = (id: string) => (Object.hasOwn(GOAL_ART, id) ? GOAL_ART[id] : { pics: ['any'], short: '' });

/** What each global event is about. */
export const EVENT_ART: Record<string, PicKey> = {
  'sponsored-projects': 'card', 'asteroid-mining': 'res-titanium', 'generous-funding': 'res-mc', 'successful-organisms': 'res-plants', productivity: 'res-steel',
  'homeworld-support': 'tag-earth', 'volcanic-eruptions': 'temp', diversity: 'tag-wild', 'improved-energy-templates': 'tag-power', 'interplanetary-trade': 'tag-space',
  'celebrity-leaders': 'tag-event', 'spinoff-products': 'tag-science', election: 'delegate', 'aquifer-released': 'ocean', 'scientific-community': 'card',
  'strong-society': 'tile-city', 'global-dust-storm': 'res-heat', 'eco-sabotage': 'res-plants', 'miners-on-strike': 'tag-jovian', 'mud-slides': 'tile-coast',
  revolution: 'tag-earth', riots: 'tile-city', sabotage: 'res-energy', 'snow-cover': 'temp', pandemic: 'tag-building', 'war-on-earth': 'tr',
  'paradigm-breakdown': 'card', 'dry-deserts': 'ocean', 'red-influence': 'res-mc', 'solarnet-shutdown': 'card-blue', 'solar-flare': 'tag-space',
  'jovian-tax-rights': 'colony', 'microgravity-health-problems': 'colony', 'cloud-societies': 'cres-floater', 'corrosive-rain': 'cres-floater', 'venus-infrastructure': 'tag-venus',
};
/** The tag or resource a party stands for. */
export const PARTY_ART: Record<string, PicKey> = { mars: 'tag-building', scientists: 'tag-science', unity: 'tag-earth', greens: 'tag-plant', reds: 'tr', kelvinists: 'res-heat' };
export const REWARD_PIC: Record<RewardKind, PicKey> = { heatProd: 'prod-heat', plantProd: 'prod-plants', ocean: 'ocean', temp: 'temp', card: 'card', tr: 'tr' };

// ---------- effects in short ----------
/** One thing an effect gives or takes: a picture and an amount. */
export interface Gain { pic: PicKey; n: number; label: string }

const gain = (pic: PicKey, n: number, label: string): Gain => ({ pic, n, label });
function opGain(op: Op): Gain | null {
  switch (op.k) {
    case 'res': return gain(`res-${op.r}`, op.n, RES_LABEL[op.r]);
    case 'prod': return gain(`prod-${op.r}`, op.n, `${RES_LABEL[op.r]} production`);
    case 'tr': return gain('tr', op.n, 'TR');
    case 'draw': return gain('card', op.n, op.n === 1 ? 'card' : 'cards');
    case 'discard': return gain('card', -op.n, op.n === 1 ? 'card' : 'cards');
    case 'temp': return gain('temp', op.n, op.n === 1 ? 'temperature step' : 'temperature steps');
    case 'lowerTemp': return gain('temp', -op.n, 'temperature steps');
    case 'ocean': return gain('ocean', 1, 'ocean');
    case 'removeOcean': return gain('ocean', -1, 'ocean');
    case 'addRes': {
      const kind = op.rtype ?? (op.card ? CARDS[op.card]?.resource : undefined);
      return gain(kind ? `cres-${kind}` : 'any', op.n, kind ? resLabel(kind, op.n) : 'card resource');
    }
    case 'choose': {
      // a real choice between outcomes: show the first one that can happen
      const o = op.options.find((x) => x.ok) ?? op.options[0];
      const kinds = new Set(op.options.flatMap((x) => x.ops.map((y) => (y.k === 'res' ? y.r : y.k))));
      if (kinds.size > 2) return gain('any', 1, 'resource of your choice');
      const first = o?.ops[0];
      return first?.k === 'spendRes' ? gain('cres-floater', -first.n, 'floaters') : first ? opGain(first) : null;
    }
    default: return null;
  }
}
/** Ops as pictures with amounts; the same kind is added up. */
export function opGains(ops: Op[]): Gain[] {
  const out: Gain[] = [];
  for (const op of ops) {
    const g = opGain(op);
    if (!g || !g.n) continue;
    const same = out.find((x) => x.pic === g.pic);
    if (same) same.n += g.n; else out.push(g);
  }
  return out.filter((g) => g.n);
}
export const gainText = (g: Gain) => `${signed(g.n)} ${g.label}`;
export const gainsText = (gs: Gain[]) => gs.map(gainText).join(', ');

/** What a global event would do to one player as things stand. */
export function eventGains(s: GameState, id: string, pid: number): Gain[] {
  const e = eventDef(id);
  const inf = (q: number) => influence(s, q);
  if (e.all) return opGains(e.all(s, inf).filter((x) => x.pid === pid).flatMap((x) => x.ops));
  return e.each ? opGains(e.each(s, pid, inf(pid), pid === s.firstPlayer)) : [];
}
export const partyGain = (s: GameState, party: keyof typeof PARTY_DEFS, pid: number): Gain | null => opGains(PARTY_DEFS[party].bonus(s, pid))[0] ?? null;

// ---------- what a move would change ----------
export interface Change { pic: PicKey; from: number; to: number; label: string }
/** Before and after for one player: TR, stock and production. */
export function changes(a: GameState, b: GameState, pid: number): Change[] {
  const p = a.players[pid], q = b.players[pid];
  const out: Change[] = [];
  const add = (pic: PicKey, from: number, to: number, label: string) => { if (from !== to) out.push({ pic, from, to, label }); };
  add('tr', p.tr, q.tr, 'TR');
  for (const r of RESOURCES) add(`res-${r}`, p.res[r], q.res[r], RES_LABEL[r]);
  for (const r of RESOURCES) add(`prod-${r}`, p.prod[r], q.prod[r], `${RES_LABEL[r]} production`);
  return out;
}
/**
 * Tries a move and says what it changes, or null when it can't be tried (online, hidden cards)
 * or when trying it would show cards that aren't drawn yet.
 */
export function preview(s: GameState, a: Action, pid: number): { changes: Change[]; next: GameState } | null {
  try {
    const next = applyAction(s, a);
    return next.reveal !== s.reveal ? null : { changes: changes(s, next, pid), next };
  } catch { return null; }
}

// ---------- players ----------
/** You first, then the others round the table from your seat. */
export function seatOrder(s: GameState, viewer: number | null): number[] {
  const n = s.players.length, from = viewer ?? 0;
  return Array.from({ length: n }, (_, i) => (from + i) % n);
}
/** Every tag a player has played, events counted too. */
export function tagList(s: GameState, pid: number): { tag: Tag; n: number }[] {
  return TAGS.map((tag) => ({ tag, n: tag === 'event' ? eventsPlayed(s, pid) : tagCount(s, pid, tag) })).filter((x) => x.n > 0);
}
/** A player's cards in play, split into the ones that keep working and the ones that are done. */
export function cardGroups(s: GameState, pid: number): { actions: string[]; effects: string[]; once: string[] } {
  const p = s.players[pid];
  const all = [...(p.corp ? [p.corp] : []), ...p.played];
  const lasting = (id: string) => CARDS[id].type === 'active' || (CARDS[id].type !== 'event' && cardRows(id).some((r) => r.kind === 'effect'));
  const actions = all.filter((id) => CARDS[id].action);
  const effects = all.filter((id) => !CARDS[id].action && (id === p.corp || lasting(id)));
  const kept = new Set([...actions, ...effects]);
  return { actions, effects, once: all.filter((id) => !kept.has(id)).reverse() };
}
/** What a card keeps doing, without its opening gift: empty for a corporation that is only a start. */
export function effectText(id: string): string {
  const c = CARDS[id];
  if (id === 'beginner-corporation') return '';
  const said = c.text.match(/Effect: ([^]*)$/)?.[1] ?? (c.type === 'corp' ? c.text.replace(/^Start with [^.]*\.\s*/, '').replace(/^First action: [^.]*\.\s*/, '') : c.text);
  return said.charAt(0).toUpperCase() + said.slice(1);
}
/** Splits cards into two columns of about the same height, keeping their order. */
export function twoColumns(ids: string[], height: (id: string) => number = cardHeight): [string[], string[]] {
  const cols: [string[], string[]] = [[], []];
  const h = [0, 0];
  for (const id of ids) {
    const k = h[0] <= h[1] ? 0 : 1;
    cols[k].push(id);
    h[k] += height(id) + 8;
  }
  return cols;
}
/** Roughly how tall a full card is at half a phone's width. */
export function cardHeight(id: string): number {
  const c = CARDS[id];
  return 134 + (c.req ? 28 : 0) + cardRows(id).length * 30 + Math.ceil(c.text.length / 25) * 16 + (c.vpText ? 18 : 0);
}

// ---------- tracks ----------
export type TowerId = 'temp' | 'oxy' | 'ocean' | 'venus';
export interface Tower {
  id: TowerId;
  name: string;
  value: string;
  /** steps on the track and how many are done */
  count: number;
  done: number;
  /** printed on each step, first step first */
  labels: string[];
  bonus: Record<number, RewardKind>;
  /** next bonus and how to raise the track */
  next: string;
  when: string;
  way: string;
}
const minus = (t: string) => t.replace('-', '−');
const togo = (n: number) => (n === 1 ? 'on the next step' : `in ${n} steps`);

/** Every global track, step by step, with the bonuses standing on their steps. */
export function towers(s: GameState, pid: number | null): Tower[] {
  const mt = maxTemp(s), mo = maxOxy(s), mOc = maxOceans(s);
  const cost = (id: 'asteroid' | 'greenery' | 'aquifer' | 'venus') => (pid !== null ? spCost(s, pid, id) : SP_COST[id]);
  const all = trackRewards(s), next = nextRewards(s);
  const tail = (t: 'temp' | 'oxy' | 'venus', full: boolean) => {
    const r = next.find((x) => x.track === t);
    return full ? { next: 'Complete', when: 'No steps left' } : r ? { next: REWARD_SHORT[r.kind], when: togo(r.steps) } : { next: '+1 TR', when: 'each step' };
  };
  const marks = (t: 'temp' | 'oxy' | 'venus', count: number) => Object.fromEntries(all.filter((r) => r.track === t).map((r) => [Math.round(r.p * count) - 1, r.kind]));
  const tN = (mt + 30) / 2;
  const list: Tower[] = [
    { id: 'temp', name: 'Temperature', value: minus(fmtTemp(s.temperature)), count: tN, done: (s.temperature + 30) / 2, labels: Array.from({ length: tN }, (_, i) => minus(signed(-28 + 2 * i))), bonus: marks('temp', tN), ...tail('temp', s.temperature >= mt), way: `${cost('asteroid')} M€ or 8 heat` },
    { id: 'oxy', name: 'Oxygen', value: `${s.oxygen}%`, count: mo, done: s.oxygen, labels: Array.from({ length: mo }, (_, i) => `${i + 1}`), bonus: marks('oxy', mo), ...tail('oxy', s.oxygen >= mo), way: `${cost('greenery')} M€ greenery` },
    { id: 'ocean', name: 'Oceans', value: `${s.oceans} of ${mOc}`, count: mOc, done: s.oceans, labels: Array.from({ length: mOc }, (_, i) => `${i + 1}`), bonus: {}, next: s.oceans >= mOc ? 'Complete' : '+1 TR', when: s.oceans >= mOc ? 'No steps left' : 'each ocean', way: `${cost('aquifer')} M€ aquifer` },
  ];
  if (s.venus !== undefined) {
    const vN = MAX_VENUS / 2;
    list.push({ id: 'venus', name: 'Venus', value: `${s.venus}%`, count: vN, done: s.venus / 2, labels: Array.from({ length: vN }, (_, i) => `${2 * i + 2}`), bonus: marks('venus', vN), ...tail('venus', s.venus >= MAX_VENUS), way: `${cost('venus')} M€ project` });
  }
  return list;
}

// ---------- colonies ----------
const TRADE_ART: Record<string, PicKey> = {
  callisto: 'res-energy', ceres: 'res-steel', enceladus: 'cres-microbe', ganymede: 'res-plants', io: 'res-heat', luna: 'res-mc', miranda: 'cres-animal', pluto: 'card', titan: 'cres-floater', triton: 'res-titanium',
};
const EUROPA = { 'M€': 'prod-mc', energy: 'prod-energy', plant: 'prod-plants' } as const;
/** What a trade pays at one step of a colony's track. */
export function tradeStep(id: string, step: number): { n: number; pic: PicKey } {
  const v = colonyDef(id).steps[step];
  return typeof v === 'number' ? { n: v, pic: TRADE_ART[id] ?? 'any' } : { n: 1, pic: EUROPA[v as keyof typeof EUROPA] ?? 'any' };
}
const WORTH: Record<string, number> = { 'res-mc': 1, 'res-steel': 2, 'res-titanium': 3, 'res-plants': 2, 'res-energy': 1.2, 'res-heat': 1, card: 3.5, 'cres-microbe': 1.5, 'cres-animal': 4, 'cres-floater': 1.5, 'prod-mc': 5, 'prod-energy': 6, 'prod-plants': 8 };
/** The most valuable trade open to a player, by a rough M€ worth. */
export function bestTrade(s: GameState, pid: number): { id: string; n: number; pic: PicKey } | null {
  if (fleetsFree(s, pid) <= 0) return null;
  const open = coloniesInPlay(s).filter((c) => c.active && c.fleet === null).map((c) => ({ id: c.id, ...tradeStep(c.id, tradeTrack(s, pid, c)) }));
  return open.sort((a, b) => b.n * (WORTH[b.pic] ?? 1) - a.n * (WORTH[a.pic] ?? 1))[0] ?? null;
}
/** What owners of a colony get when anyone trades there, and what building there gives. */
export const colonyGains = (id: string) => ({ bonus: opGains(colonyDef(id).bonus), build: opGains(colonyDef(id).build) });

// ---------- one-line facts under the tab names ----------
export type TabId = 'map' | 'tracks' | 'goals' | 'colonies' | 'turmoil';
export interface TabFact { id: TabId; name: string; text: string; pic?: PicKey; hot?: boolean }
export function tabFacts(s: GameState, pid: number | null): TabFact[] {
  const out: TabFact[] = [{ id: 'map', name: 'Map', text: `${s.oceans}/${maxOceans(s)}`, pic: 'ocean' }];
  const near = nextRewards(s).sort((a, b) => a.steps - b.steps)[0];
  out.push(near ? { id: 'tracks', name: 'Tracks', text: near.steps === 1 ? 'next' : `in ${near.steps}`, pic: REWARD_PIC[near.kind], hot: near.steps === 1 } : { id: 'tracks', name: 'Tracks', text: `${s.temperature > 0 ? '+' : ''}${s.temperature}°, ${s.oxygen}%` });
  const open = 3 - s.milestones.length + 3 - s.awards.length;
  const ready = pid !== null && s.milestones.length < 3 && gameMilestones(s).some((m) => canClaimMilestone(s, pid, m.id));
  const close = pid === null || s.milestones.length >= 3 ? null : gameMilestones(s).filter((m) => !s.milestones.some((x) => x.id === m.id)).map((m) => ({ m, v: m.metric(s, pid) })).sort((a, b) => b.v / b.m.need - a.v / a.m.need)[0];
  out.push(ready ? { id: 'goals', name: 'Goals', text: 'claim!', hot: true }
    : close && close.v / close.m.need >= 0.5 ? { id: 'goals', name: 'Goals', text: `${close.v}/${close.m.need}`, pic: goalArt(close.m.id).pics[0] }
      : { id: 'goals', name: 'Goals', text: open ? `${open} open` : 'all taken' });
  if (s.colonies) {
    const b = pid !== null ? bestTrade(s, pid) : null;
    out.push({ id: 'colonies', name: 'Colonies', ...(b ? { text: `${b.n}`, pic: b.pic } : { text: pid !== null ? 'fleet out' : `${s.colonies.length} tiles` }) });
  }
  if (s.turmoil) {
    const id = s.turmoil.current ?? s.turmoil.coming;
    const g = id && pid !== null ? eventGains(s, id, pid)[0] : undefined;
    out.push({ id: 'turmoil', name: 'Turmoil', ...(g ? { text: signed(g.n).replace('-', '−'), pic: g.pic } : { text: PARTY_DEFS[s.turmoil.ruling].name }) });
  }
  return out;
}
/** Goals in this game with where everyone stands. */
export const goalList = (s: GameState) => ({ milestones: gameMilestones(s), awards: gameAwards(s) });
export const resourceNames = RESOURCES.map((r: Res) => RES_LABEL[r]);
