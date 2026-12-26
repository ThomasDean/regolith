// Who is joined to where: a company's network, the route a mailbag takes, the regions a network
// reaches and its longest line. All of it reads only `built`, which everyone can see.
import { LINK, LINKS, LINKS_AT, REGIONS, TOWN, TOWNS, otherEnd } from './map';
import type { CState, Link, LinkId, RegionId, RouteStep, TownId } from './types';

type Built = Pick<CState, 'built'>;

/** The slot of a link this seat has built, or -1. */
export const slotOf = (s: Built, link: LinkId, pid: number): number => s.built[link].indexOf(pid);
export const ownLinks = (s: Built, pid: number): Link[] => LINKS.filter((l) => slotOf(s, l.id, pid) >= 0);

/** A company's links, and the towns they join, split into its connected parts (largest number of regions first). */
export function network(s: Built, pid: number): { links: LinkId[]; parts: TownId[][] } {
  const links = ownLinks(s, pid), at = new Map<TownId, Link[]>();
  for (const l of links) for (const t of [l.a, l.b]) { const x = at.get(t); if (x) x.push(l); else at.set(t, [l]); }
  const seen = new Set<TownId>(), parts: TownId[][] = [];
  for (const t of TOWNS) {
    if (!at.has(t.id) || seen.has(t.id)) continue;
    const part = [t.id];
    seen.add(t.id);
    for (let i = 0; i < part.length; i++) for (const l of at.get(part[i])!) { const u = otherEnd(l, part[i]); if (!seen.has(u)) { seen.add(u); part.push(u); } }
    parts.push(part);
  }
  const reach = (p: TownId[]) => new Set(p.map((t) => TOWN[t].region)).size;
  return { links: links.map((l) => l.id), parts: parts.sort((a, b) => reach(b) - reach(a) || b.length - a.length) };
}

/** Are two towns joined by this seat's own links alone? */
export const joined = (s: Built, pid: number, a: TownId, b: TownId): boolean => reach(s, pid, a).has(b);

/** The shortest way (in sections) from a town over the seat's own links to everywhere they lead. */
function reach(s: Built, pid: number, from: TownId): Map<TownId, { dist: number; step: RouteStep | null }> {
  const out = new Map<TownId, { dist: number; step: RouteStep | null }>([[from, { dist: 0, step: null }]]);
  const todo = [from];
  while (todo.length) {
    let i = 0;
    for (let k = 1; k < todo.length; k++) if (out.get(todo[k])!.dist < out.get(todo[i])!.dist) i = k;
    const t = todo.splice(i, 1)[0], d = out.get(t)!.dist;
    for (const l of LINKS_AT[t]) {
      const slot = slotOf(s, l.id, pid);
      if (slot < 0) continue;
      const u = otherEnd(l, t), old = out.get(u);
      if (old && old.dist <= d + l.length) continue;
      out.set(u, { dist: d + l.length, step: { link: l.id, slot, owner: pid, from: t, to: u } });
      if (!todo.includes(u)) todo.push(u);
    }
  }
  return out;
}
function walk(from: Map<TownId, { dist: number; step: RouteStep | null }>, to: TownId): RouteStep[] {
  const steps: RouteStep[] = [];
  for (let st = from.get(to)!.step; st; st = from.get(st.from)!.step) steps.unshift(st);
  return steps;
}

export interface Route { steps: RouteStep[]; toll: { pid: number; link: LinkId } | null }

/**
 * How a mailbag gets from `a` to `b` on this seat's network. Its own links alone if they join the
 * two, by the shortest way; if not, one link of a rival's may fill the gap. Where several would do,
 * the toll goes to the rival with the fewest points, then the shortest way wins. Null if there's none.
 */
export function routeFor(s: Pick<CState, 'built' | 'players'>, pid: number, a: TownId, b: TownId, rights = true): Route | null {
  const A = reach(s, pid, a);
  if (A.has(b)) return { steps: walk(A, b), toll: null };
  if (!rights) return null;
  const B = reach(s, pid, b);
  if (A.size === 1 && B.size === 1) return null; // some of the way must be the seat's own
  const points = (q: number) => Object.values(s.players[q].points).reduce((x, y) => x + y, 0);
  let best: { key: number[]; l: Link; slot: number; owner: number; from: TownId; to: TownId } | null = null;
  for (const t of A.keys()) for (const l of LINKS_AT[t]) {
    const u = otherEnd(l, t);
    if (!B.has(u)) continue;
    for (let slot = 0; slot < l.slots; slot++) {
      const owner = s.built[l.id][slot];
      if (owner === null || owner === pid) continue;
      const key = [points(owner), A.get(t)!.dist + l.length + B.get(u)!.dist, owner];
      if (!best || before(key, best.key)) best = { key, l, slot, owner, from: t, to: u };
    }
  }
  if (!best) return null;
  const back = walk(B, best.to).reverse().map((st) => ({ ...st, from: st.to, to: st.from }));
  return {
    steps: [...walk(A, best.from), { link: best.l.id, slot: best.slot, owner: best.owner, from: best.from, to: best.to }, ...back],
    toll: { pid: best.owner, link: best.l.id },
  };
}
const before = (x: number[], y: number[]) => { for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i]; return false; };

/** The fewest sections of new track that would join two towns for this seat, as links still to build: none if they're joined, null if rivals have shut every way. */
export function missing(s: Built, pid: number, a: TownId, b: TownId): LinkId[] | null {
  const dist: Record<TownId, number> = { [a]: 0 }, via: Record<TownId, Link> = {}, todo = [a];
  while (todo.length) {
    let i = 0;
    for (let k = 1; k < todo.length; k++) if (dist[todo[k]] < dist[todo[i]]) i = k;
    const t = todo.splice(i, 1)[0];
    if (t === b) break;
    for (const l of LINKS_AT[t]) {
      const own = slotOf(s, l.id, pid) >= 0;
      if (!own && !s.built[l.id].includes(null)) continue;
      const d = dist[t] + (own ? 0 : l.length), u = otherEnd(l, t);
      if (!(u in dist) || d < dist[u]) { dist[u] = d; via[u] = l; todo.push(u); }
    }
  }
  if (!(b in dist)) return null;
  const out: LinkId[] = [];
  for (let t = b; t !== a; t = otherEnd(via[t], t)) if (slotOf(s, via[t].id, pid) < 0) out.unshift(via[t].id);
  return out;
}

/** The regions reached by whichever joined-up part of the network reaches most, in map order. */
export function regionsOf(s: Built, pid: number): RegionId[] {
  const best = network(s, pid).parts[0] ?? [], got = new Set(best.map((t) => TOWN[t].region));
  return REGIONS.filter((r) => got.has(r.id)).map((r) => r.id);
}

/** The longest run of this seat's track that never uses a link twice (towns may repeat): its links in order and its sections. */
export function longestLine(s: Built, pid: number): { links: LinkId[]; sections: number } {
  const own = ownLinks(s, pid);
  if (!own.length) return { links: [], sections: 0 };
  const at: Record<TownId, { i: number; to: TownId; n: number }[]> = {};
  own.forEach((l, i) => { (at[l.a] ??= []).push({ i, to: l.b, n: l.length }); (at[l.b] ??= []).push({ i, to: l.a, n: l.length }); });
  const used = new Uint8Array(own.length), path: number[] = [];
  let best: number[] = [], top = 0, left = own.reduce((n, l) => n + l.length, 0);
  const go = (t: TownId, len: number) => {
    if (len > top) { top = len; best = [...path]; }
    if (len + left <= top) return; // even all the unused track wouldn't beat it
    for (const e of at[t]) {
      if (used[e.i]) continue;
      used[e.i] = 1; path.push(e.i); left -= e.n;
      go(e.to, len + e.n);
      used[e.i] = 0; path.pop(); left += e.n;
    }
  };
  // lines worth starting: from towns where an odd number of links meet, or anywhere if there are none in that part
  for (const t of Object.keys(at).sort((x, y) => (at[y].length % 2) - (at[x].length % 2))) go(t, 0);
  return { links: best.map((i) => own[i].id), sections: top };
}

export const linkById = (id: unknown): Link | null => (typeof id === 'string' && Object.hasOwn(LINK, id) ? LINK[id] : null);
