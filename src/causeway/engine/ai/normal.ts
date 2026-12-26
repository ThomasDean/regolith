// The normal CPU: one plan, the cheapest track that serves its charters and then the mail on show.
// It gathers for that plan and builds it, link by link, with an eye on links that would be hard to
// do without. It doesn't weigh other plans, new charters or what the network could carry later.
import { buildable, legal } from '../game';
import { LINKS, LINKS_AT, TOWN, otherEnd } from '../map';
import { POST } from '../mail';
import { joined, network, routeFor } from '../network';
import { suitOf } from '../pay';
import { CREW, DECK_DRAW, LINK_POINTS, PER_SUIT, TERRAINS, type CAction, type CState, type Link, type LinkId, type Post, type Terrain, type TownId, type Work } from '../types';

interface Plan { value: Record<LinkId, number>; want: Record<Terrain | 'open', number>; sections: number; worth: number }

/** The cheapest links still to build to join two towns, or null if the way is shut. Links already in the plan are nearly free. */
function way(s: CState, pid: number, a: TownId, b: TownId, planned: Record<LinkId, number>): Link[] | null {
  const dist: Record<TownId, number> = { [a]: 0 }, via: Record<TownId, Link> = {}, todo = [a], done = new Set<TownId>();
  while (todo.length) {
    let i = 0;
    for (let k = 1; k < todo.length; k++) if (dist[todo[k]] < dist[todo[i]]) i = k;
    const t = todo.splice(i, 1)[0];
    if (t === b) break;
    if (done.has(t)) continue;
    done.add(t);
    for (const l of LINKS_AT[t]) {
      const slots = s.built[l.id], mine = slots.includes(pid);
      if (!mine && !slots.includes(null)) continue;
      const d = dist[t] + (mine ? 0 : planned[l.id] !== undefined ? 0.2 : l.length + 0.5 - 0.15 * LINK_POINTS[l.length]), u = otherEnd(l, t);
      if (!(u in dist) || d < dist[u]) { dist[u] = d; via[u] = l; todo.push(u); }
    }
  }
  if (!(b in dist)) return null;
  const out: Link[] = [];
  for (let t = b; t !== a; t = otherEnd(via[t], t)) if (!s.built[via[t].id].includes(pid)) out.push(via[t]);
  return out;
}

/** Works through the jobs, charters first and then from the best paid per section, sharing track between them, until the pieces run out. */
function planFor(s: CState, pid: number, jobs: { post: Post; weight: number }[]): Plan {
  const plan: Plan = { value: {}, want: { prairie: 0, pines: 0, desert: 0, hills: 0, coast: 0, open: 0 }, sections: 0, worth: 0 };
  const pieces = s.players[pid].pieces, left = [...jobs];
  while (left.length) {
    let best: { i: number; links: Link[]; n: number; rate: number } | null = null;
    left.forEach((j, i) => {
      const links = way(s, pid, j.post.a, j.post.b, plan.value);
      if (!links) return;
      const n = links.reduce((x, l) => x + (plan.value[l.id] === undefined ? l.length : 0), 0);
      if (plan.sections + n > pieces - (j.weight < 1 ? 7 : 0)) return; // mail leaves a few spare for detours
      const rate = (j.post.points * j.weight + links.reduce((x, l) => x + (plan.value[l.id] === undefined ? LINK_POINTS[l.length] : 0), 0) * 0.6) / (n + 1.5);
      if (!best || (j.weight >= 1 ? 100 : 0) + rate > best.rate) best = { i, links, n, rate: (j.weight >= 1 ? 100 : 0) + rate };
    });
    if (!best) break;
    const { i, links, n } = best as { i: number; links: Link[]; n: number };
    const j = left.splice(i, 1)[0], pts = j.post.points * j.weight, len = links.reduce((x, l) => x + l.length, 0) || 1;
    if (j.weight < 1 && n > j.post.points + 1) continue; // mail that costs more track than it's worth
    for (const l of links) {
      if (plan.value[l.id] === undefined) { plan.value[l.id] = 0; plan.want[l.terrain] += l.length; }
      plan.value[l.id] += (pts * l.length) / len;
    }
    plan.sections += n;
    plan.worth += pts;
  }
  return plan;
}

const jobsOf = (s: CState, pid: number, ids: string[]) => [
  ...ids.map((id) => ({ post: POST[id], weight: 1.5 })).filter((j) => j.post && !joined(s, pid, j.post.a, j.post.b)),
  ...s.mail.map((post) => ({ post, weight: 0.6 })),
];

/** Keep the charters whose track costs least for what they pay, taken together. */
function chooseCharters(s: CState, pid: number, ids: string[], min: number): string[] {
  const kept = s.players[pid].charters.filter((c) => c.kept).map((c) => c.id);
  let best = ids, top = -Infinity;
  for (let m = 0; m < 1 << ids.length; m++) {
    const set = ids.filter((_, i) => m & (1 << i));
    if (set.length < min) continue;
    const jobs = [...kept, ...set].map((id) => ({ post: POST[id], weight: 1.5 })).filter((j) => !joined(s, pid, j.post.a, j.post.b));
    const plan = planFor(s, pid, jobs), all = jobs.reduce((x, j) => x + j.post.points * 1.5, 0);
    const room = s.players[pid].pieces - plan.sections, score = plan.worth - 1.4 * (all - plan.worth) - 0.55 * plan.sections - Math.max(0, 19 - room) * 3;
    if (score > top) { top = score; best = set; }
  }
  return best;
}

export function normalAction(s: CState): CAction {
  const c = s.choice, pid = c ? c.pid : s.active, me = s.players[pid];
  if (c?.kind === 'charters') return { t: 'keep', ids: chooseCharters(s, pid, c.ids, c.min) };

  const open = me.charters.filter((x) => x.kept).map((x) => x.id).filter((id) => !joined(s, pid, POST[id].a, POST[id].b));
  const plan = planFor(s, pid, jobsOf(s, pid, open));
  const have = (x: Terrain | 'crew') => me.hand.filter((k) => suitOf(k) === x).length;
  let blind = 0.9; // what a face-down card is worth: the average, set just below
  const worth = (card: Work): number => {
    const x = suitOf(card);
    if (x === null) return blind;
    if (x === 'crew') return 2;
    const short = plan.want[x] - have(x);
    return short > 0 ? 1.4 + Math.min(1, short / 6) : plan.want.open > have(x) ? 0.9 : 0.35;
  };
  blind = (TERRAINS.reduce((n, t) => n + PER_SUIT * worth(`${t}-1`), 0) + CREW * worth('crew-1')) / (PER_SUIT * TERRAINS.length + CREW);
  if (c?.kind === 'discard') {
    const spare = [...me.hand].sort((a, b) => worth(a) - worth(b));
    return { t: 'discard', cards: spare.slice(0, c.n) };
  }

  const fewest = Math.min(...s.players.map((p) => p.pieces)), ending = s.lastLap !== null || fewest <= 6;
  /** how much further a charter's way gets if a rival takes this link first */
  const detour = (l: Link): number => {
    if (plan.value[l.id] === undefined) return 0;
    const old = s.built[l.id], cost = (a: TownId, b: TownId) => way(s, pid, a, b, {})?.reduce((n, x) => n + x.length, 0) ?? 25;
    const before = open.map((id) => cost(POST[id].a, POST[id].b));
    s.built[l.id] = old.map(() => -1);
    const longer = open.reduce((n, id, i) => n + Math.min(12, cost(POST[id].a, POST[id].b) - before[i]), 0);
    s.built[l.id] = old;
    return longer * (l.slots === 2 ? 0.5 : 1);
  };
  let best: { a: CAction; score: number } | null = null;
  for (const a of buildable(s, pid)) {
    const l = LINKS.find((x) => x.id === a.link)!, on = plan.value[l.id];
    // mail it would deliver at once
    s.built[l.id][a.slot] = pid;
    const mail = s.mail.reduce((n, b) => n + (routeFor(s, pid, b.a, b.b) ? b.points : 0), 0), regions = ending ? new Set(network(s, pid).parts[0].map((t) => TOWN[t].region)).size : 0;
    s.built[l.id][a.slot] = null;
    const crew = a.cards.filter((x) => suitOf(x) === 'crew').length;
    const score = LINK_POINTS[l.length] + mail + detour(l) * 0.8 + (on ?? 0) + regions - crew * 0.5 - (on === undefined && !ending ? l.length * 1.6 + 2 : 0);
    if (!best || score > best.score) best = { a, score };
  }
  const full = me.hand.length >= 13;
  if (best && (ending || best.score > (full ? -3 : 2))) return best.a;
  if (!open.length && me.pieces > 13 && fewest > 11 && s.charterDeck.length && !ending) return { t: 'prospect' };

  const moves = legal(s).filter((a) => a.t === 'gather');
  const value = (a: CAction) => {
    if (a.t !== 'gather') return 0;
    const cards = a.from === 'deck' ? Array<Work>(DECK_DRAW).fill('?') : s.wagons[a.from], n = cards.reduce((x, k) => x + worth(k), 0);
    // cards that would only have to go back are worth nothing
    return n * Math.min(1, Math.max(0.2, (15 - me.hand.length) / cards.length));
  };
  moves.sort((a, b) => value(b) - value(a));
  return moves[0] ?? best?.a ?? legal(s)[0];
}
