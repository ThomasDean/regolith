// The post: public mailbags and private charters, each two towns to join. The pairs are our own,
// spread by a script so every town, region and distance gets its share of both.
import { LINKS_AT, TOWN, otherEnd } from './map';
import type { Bag, Charter, Post, TownId } from './types';

/** The fewest sections of track that can join two towns on an empty map. */
export function sectionsBetween(a: TownId, b: TownId): number {
  const dist: Record<TownId, number> = { [a]: 0 }, todo = [a];
  while (todo.length) {
    todo.sort((x, y) => dist[x] - dist[y]);
    const t = todo.shift()!;
    if (t === b) return dist[t];
    for (const l of LINKS_AT[t]) { const u = otherEnd(l, t), d = dist[t] + l.length; if (!(u in dist) || d < dist[u]) { dist[u] = d; todo.push(u); } }
  }
  return Infinity;
}

type Row = [TownId, TownId, number];
const rows = (kind: string, xs: Row[]): Post[] => xs.map(([a, b, points], i) => ({ id: `${kind}-${i + 1}`, a, b, points }));

/** Close to a point a section: a little less for long hauls (the track pays too), a little more for the corners of the state. */
export const BAGS: Bag[] = rows('bag', [
  ['alpine', 'midland', 4], ['galveston', 'lufkin', 4], ['houston', 'tyler', 4], ['brownwood', 'sanantonio', 4], ['brownsville', 'laredo', 5], ['fortworth', 'texarkana', 5],
  ['austin', 'sanangelo', 5], ['abilene', 'sanantonio', 5], ['corpus', 'houston', 5], ['amarillo', 'midland', 5], ['lubbock', 'wichitafalls', 5], ['galveston', 'sanantonio', 5], ['texarkana', 'waco', 6], ['beaumont', 'victoria', 5],
  ['childress', 'waco', 5], ['elpaso', 'midland', 6], ['abilene', 'dalhart', 6], ['huntsville', 'kerrville', 5], ['huntsville', 'wichitafalls', 5], ['brownwood', 'victoria', 5], ['austin', 'lufkin', 5], ['lufkin', 'victoria', 5],
  ['delrio', 'houston', 6], ['laredo', 'waco', 6], ['amarillo', 'dallas', 6], ['dallas', 'lubbock', 6], ['brownwood', 'huntsville', 6], ['delrio', 'vanhorn', 6], ['austin', 'riogrande', 6],
  ['dalhart', 'pecos', 8], ['kerrville', 'wichitafalls', 7], ['childress', 'pecos', 7], ['corpus', 'sanangelo', 7], ['amarillo', 'tyler', 7],
  ['abilene', 'elpaso', 9], ['beaumont', 'riogrande', 8], ['corpus', 'fortworth', 8], ['brownsville', 'kerrville', 9], ['alpine', 'childress', 9], ['dallas', 'vanhorn', 10],
]);

/** Longer hauls, worth a little more: they need the whole way in your own track, and cost you if you fail. */
export const CHARTERS: Charter[] = rows('charter', [
  ['dallas', 'kerrville', 8], ['brownwood', 'galveston', 8], ['fortworth', 'victoria', 8], ['austin', 'childress', 9], ['midland', 'tyler', 9], ['delrio', 'huntsville', 9], ['laredo', 'sanangelo', 9],
  ['delrio', 'tyler', 10], ['sanangelo', 'texarkana', 11], ['lubbock', 'lufkin', 10], ['abilene', 'beaumont', 10], ['delrio', 'wichitafalls', 10],
  ['sanantonio', 'vanhorn', 11], ['beaumont', 'laredo', 11], ['lubbock', 'victoria', 11], ['lubbock', 'texarkana', 12], ['alpine', 'dallas', 12], ['dalhart', 'kerrville', 13], ['corpus', 'wichitafalls', 12], ['fortworth', 'riogrande', 12],
  ['amarillo', 'beaumont', 13], ['houston', 'pecos', 13], ['vanhorn', 'waco', 13], ['elpaso', 'sanantonio', 14], ['galveston', 'pecos', 14], ['alpine', 'galveston', 14], ['alpine', 'lufkin', 14],
  ['riogrande', 'texarkana', 16], ['amarillo', 'laredo', 15], ['brownsville', 'childress', 17], ['corpus', 'dalhart', 17], ['elpaso', 'huntsville', 18], ['brownsville', 'pecos', 18], ['dalhart', 'riogrande', 19], ['brownsville', 'elpaso', 21],
]);

export const POST: Record<string, Post> = Object.fromEntries([...BAGS, ...CHARTERS].map((p) => [p.id, p]));
export const postName = (p: Post) => `${TOWN[p.a].name} to ${TOWN[p.b].name}`;
