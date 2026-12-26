// The seasons' tallies: each game draws three, one to end spring, summer and autumn.
import { BIRDS } from './birds';
import { links } from './links';
import { birdCount, bothCount, countWhere, forageTotal, storedTotal } from './score';
import { layerOf, TALLY_POINTS, type HPlayer, type HState, type TallyRow } from './types';

export interface Tally { id: string; name: string; text: string; metric: (p: HPlayer) => number }

export const TALLIES: Record<string, Tally> = Object.fromEntries(([
  ['threads', 'Threads', 'Most links', (p) => links(p).length],
  ['well-seated', 'Well seated', 'Most birds with both links', bothCount],
  ['full-hedge', 'Full hedge', 'Most birds', birdCount],
  ['songsters', 'Songsters', 'Most singers', (p) => countWhere(p, (id) => BIRDS[id].kin === 'singer')],
  ['small-bills', 'Small bills', 'Most finches and climbers', (p) => countWhere(p, (id) => ['finch', 'climber'].includes(BIRDS[id].kin))],
  ['dawn-chorus', 'Dawn chorus', 'Most dawn birds', (p) => countWhere(p, (id) => BIRDS[id].hour === 'dawn')],
  ['evensong', 'Evensong', 'Most dusk birds', (p) => countWhere(p, (id) => BIRDS[id].hour === 'dusk')],
  ['fine-feathers', 'Fine feathers', 'Most points printed on birds', (p) => p.hedge.reduce((n, t) => n + (t ? BIRDS[t.id].points : 0), 0)],
  ['larder', 'Larder', 'Most forage, in your supply and stored', (p) => forageTotal(p) + storedTotal(p)],
  ['high-crown', 'High crown', 'Most birds in the crown', (p) => countWhere(p, (_, i) => layerOf(i) === 'crown')],
] as [string, string, string, Tally['metric']][]).map(([id, name, text, metric]) => [id, { id, name, text, metric }]));
export const TALLY_IDS = Object.keys(TALLIES);

/** How a tally stands now, best first. Tied players share the higher place; nothing for a count of 0. */
export function tallyRows(s: HState, tally: string, round: number): TallyRow[] {
  const values = s.players.map((p) => TALLIES[tally].metric(p));
  return values.map((value, pid) => {
    const place = value > 0 ? 1 + values.filter((v) => v > value).length : 0;
    return { pid, value, place, points: place ? TALLY_POINTS[round - 1][place - 1] ?? 0 : 0 };
  }).sort((a, b) => b.value - a.value || a.pid - b.pid);
}
