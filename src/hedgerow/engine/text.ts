// Every sentence the game writes about its own rules, made from the data in one place.
import { BIRDS, PLANTS } from './birds';
import { FORAGE, FORAGE_PER_POINT, WINTER_MEAL, type Ability, type Cost, type Effect, type EndRule, type Forage, type Hour, type Kin, type Layer, type Purse } from './types';

export const HOUR_NAMES: Record<Hour, string> = { dawn: 'Dawn', day: 'Day', dusk: 'Dusk' };
export const LAYER_NAMES: Record<Layer, string> = { crown: 'Crown', thicket: 'Thicket', bank: 'Bank' };
export const FORAGE_NAMES: Record<Forage, string> = { berry: 'Berry', seed: 'Seed', grub: 'Grub' };
export const KIN_NAMES: Record<Kin, string> = { singer: 'Singer', finch: 'Finch', climber: 'Climber', strider: 'Strider', hunter: 'Hunter' };
/** who belongs to each kin, for the rules */
export const KIN_WHO: Record<Kin, string> = {
  singer: 'Thrushes, warblers, wrens and other songsters', finch: 'Finches, buntings and sparrows', climber: 'Tits, woodpeckers and other climbers',
  strider: 'Crows, pigeons, gamebirds and other walkers', hunter: 'Hawks, falcons, owls and shrikes',
};
export const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];

const MANY: Record<Forage, string> = { berry: 'berries', seed: 'seeds', grub: 'grubs' };
const forage = (f: Forage, n: number) => (n === 1 ? f : MANY[f]);
export const joined = (xs: string[], word = 'and') => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${word} ${xs.at(-1)}`);
export const points = (n: number) => `${n} point${n === 1 ? '' : 's'}`;

/** "2 berries and 1 grub" */
export const purseText = (p: Purse) => joined(FORAGE.filter((f) => p[f]).map((f) => `${p[f]} ${forage(f, p[f]!)}`)) || 'nothing';

export function costText(c: Cost): string {
  const parts = FORAGE.filter((f) => c[f]).map((f) => `${c[f]} ${forage(f, c[f]!)}`);
  if (c.any) parts.push(`${c.any} of any kind`);
  return joined(parts) || 'nothing';
}

/** Any bird or plant's name; "Hidden card" for one this seat can't see. */
export const nameOf = (id: string) => BIRDS[id]?.name ?? PLANTS[id]?.name ?? 'Hidden card';
/** A name inside a sentence: "barn owl". */
export const plainName = (id: string) => nameOf(id).toLowerCase();
export const aName = (id: string) => { const n = plainName(id); return `${/^[aeiou]/.test(n) ? 'an' : 'a'} ${n}`; };

function some(of: Forage[], n: number): string {
  if (of.length >= FORAGE.length) return `${n} forage of any kind`;
  if (n === 1) return joined(of.map((f) => `a ${f}`), 'or');
  return of.length === 1 ? `${n} ${forage(of[0], n)}` : `${n} forage, each ${joined(of, 'or')}`;
}

export function effectText(e: Effect): string {
  switch (e.k) {
    case 'gain': return `Gain ${some(e.of, e.n)}`;
    case 'draw': return e.n === 1 ? 'Draw a card' : `Draw ${e.n} cards`;
    case 'store': return `Store ${e.n} forage on it`;
    case 'near': return `Gain ${some(e.of, 1)} for each ${e.kin} beside it`;
    case 'perLink': return `Gain ${some(e.of, 1)} for each of its links`;
    case 'swap': return `You may swap 1 forage for 2 ${MANY[e.to]}`;
    case 'copy': return 'Copy the song of a bird beside it';
    case 'all': return e.what === 'card' ? 'Everyone draws a card, and you draw one more' : `Everyone gains a ${e.what}, and you gain one more`;
  }
}

export function endText(r: EndRule): string {
  const p = 'pts' in r ? points(r.pts) : '1 point';
  switch (r.k) {
    case 'kin': return `${p} for each other ${r.kin} in your hedge`;
    case 'hour': return `${p} for each other ${r.hour} bird in your hedge`;
    case 'layer': return `${p} for each bird in your ${r.layer}`;
    case 'beside': return `${p} for each bird beside it`;
    case 'kins': return `${p} for each different kin in your hedge`;
    case 'both': return `${p} for each bird in your hedge with both links`;
    case 'links': return `1 point for every ${r.per} links in your hedge`;
  }
}

export const ABILITY_LABELS: Record<Ability['on'], string> = { wake: 'Song', arrive: 'On arrival', end: 'Year’s end' };

/** The whole ability as printed on a card. Takes a bird's id or its ability. */
export function abilityText(x: string | Ability): string {
  const a = typeof x === 'string' ? BIRDS[x]?.ability : x;
  if (!a) return '';
  return `${ABILITY_LABELS[a.on]}: ${a.on === 'end' ? endText(a.rule) : effectText(a.do)}`;
}

/** What calling an hour gives you, before your birds sing. */
export const GIFT_TEXT: Record<Hour, string> = {
  dawn: 'Draw 2 cards',
  day: 'Take 3 forage of any kinds',
  dusk: 'Take 1 forage, and store 1 on each of 2 birds',
};
export const ANSWER_TEXT = 'Each rival with a bird of that hour takes 1 forage of the kind growing under their first one';
export const WINTER_TEXT = `At year’s end each bird eats ${WINTER_MEAL} forage, less 1 for each of its links. One you can’t feed flies south and scores half its points.`;
export const NO_CARDS_TEXT = 'If there are no birds left to draw, take 1 forage of any kind for each instead';
export const LEFTOVER_TEXT = `1 point for every ${FORAGE_PER_POINT} forage left over`;
