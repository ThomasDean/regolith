// The hard CPU. Each turn it draws up a handful of whole plans for its network, then asks what each
// thing it could do now would leave those plans worth: a wagon that fills gaps in the hand, a link a
// rival is about to take, a mailbag there for the carrying, three fresh charters.
import { payFrom, suitOf } from '../pay';
import { LINKS } from '../map';
import { longestLine } from '../network';
import { DECK_DRAW, LINE_POINTS, REGION_POINTS, TERRAINS, type CAction, type CState, type Work } from '../types';
import { AT, find, handOf, jobOf, LA, LB, LEN, masksOf, mostOf, NL, NT, OPEN, positionOf, PTS, sizesOf, SUIT, WILD, type Hand, type Job, type Pos } from './board';
import { BALANCED, climb, PACE, routeTo, trade, valueOf, type Aim, type Plan, type Style, type Task } from './plan';

// ---------------------------------------------------------------- reading the table

/** Sections a rival still needs before it could carry a bag (it may cross one link that isn't its own). */
function away(p: Pos, root: Int32Array, j: Job): number {
  const dist = new Float64Array(NT).fill(Infinity), done = new Uint8Array(NT);
  for (let t = 0; t < NT; t++) if (root[t] === root[j.a]) dist[t] = 0;
  for (;;) {
    let t = -1, d = Infinity;
    for (let i = 0; i < NT; i++) if (!done[i] && dist[i] < d) { d = dist[i]; t = i; }
    if (t < 0) return 20;
    if (root[t] === root[j.b]) return d;
    done[t] = 1;
    for (let u = 0; u < NT; u++) if (root[u] === root[t] && d < dist[u]) dist[u] = d;
    for (const l of AT[t]) { const u = LA[l] === t ? LB[l] : LA[l], c = d + LEN[l]; if (c < dist[u]) dist[u] = c; }
  }
}

/** Turns until someone else could end the game, and the last day after it. */
function turnsLeft(s: CState, p: Pos): number {
  if (s.lastLap !== null) return 1 + Math.floor((s.lastLap - 1) / p.seats);
  let soonest = 40;
  for (const q of p.rivals) {
    const track = Math.max(0, q.pieces - 3), draws = Math.max(0, track - 0.75 * q.cards) / PACE.slow;
    soonest = Math.min(soonest, track / PACE.lay + draws);
  }
  return Math.max(2, soonest + PACE.last);
}

/** How likely a rival takes each link before this seat's next turn. */
function threats(p: Pos): Float64Array {
  const out = new Float64Array(NL);
  for (let l = 0; l < NL; l++) {
    if (!p.free[l]) continue;
    let safe = 1;
    for (const q of p.rivals) {
      if (q.pieces < LEN[l]) continue;
      const a = q.root[LA[l]], b = q.root[LB[l]], has = (t: number) => { for (const x of AT[t]) if (q.root[LA[x]] === q.root[LB[x]]) return true; return false; };
      const ends = Number(has(LA[l])) + Number(has(LB[l]));
      let r = a === b ? 0.015 : [0.02, 0.05, 0.085][ends];
      if (q.cards < LEN[l]) r *= 0.3;
      safe *= 1 - r;
    }
    // a double link stays open until two rivals have been
    out[l] = (1 - safe) * (LINKS[l].slots === 2 && !p.rights.includes(l) ? 0.12 : 1);
  }
  return out;
}

// ---------------------------------------------------------------- the task

export function taskOf(s: CState, pid: number, style: Style, charters?: Job[]): Task & { risk: Float64Array } {
  const p = positionOf(s, pid), turns = turnsLeft(s, p), risk = threats(p);
  if (charters) p.charters = [...p.charters, ...charters.filter((c) => p.root[c.a] !== p.root[c.b])];
  const aims: Aim[] = p.charters.map((c) => ({ ...c, gain: c.points * style.charters, miss: Math.floor(c.points / 2) * style.charters, rights: false }));
  for (const b of p.mail) {
    let mine = 1;
    for (const q of p.rivals) mine *= 1 - PACE.rival * Math.exp(-away(p, q.root, b) / PACE.reach);
    aims.push({ ...b, gain: b.points * style.mail * mine, miss: 0, rights: true });
  }
  const extras: Task['extras'] = [];
  if (style.future && p.bagsToCome.length) {
    // each day about two thirds of a bag turns up; a network that joins its towns gets it about half the time
    const f = Math.min(0.6, (0.22 * p.seats * turns) / p.bagsToCome.length) * 0.45 * style.future * style.mail;
    for (const b of p.bagsToCome) extras.push({ a: b.a, b: b.b, v: b.points * f });
  }
  if (style.later && p.chartersLeft) {
    const f = Math.min(0.5, turns / 24) * 0.22 * style.later * style.charters;
    for (const c of p.chartersToCome) extras.push({ a: c.a, b: c.b, v: c.points * f });
  }
  const worth = new Float64Array(NL), toll = new Float64Array(NL), surplus = p.hand;
  for (let l = 0; l < NL; l++) {
    worth[l] = PTS[l] * style.links - 12 * risk[l] * style.risk;
    const held = SUIT[l] === OPEN ? Math.max(...surplus.slice(0, 5)) : surplus[SUIT[l]], short = Math.max(0, LEN[l] - held * 0.7);
    toll[l] = style.turn * (1 + short / (PACE.base + PACE.slope * 0.55)) - worth[l];
  }
  return { p, style, hand: p.hand, aims, extras, worth, toll, turns, free: p.free, risk };
}

/** A small repeatable source of variety: the same position always gets the same plans. */
function dice(seed: number): () => number {
  let x = (seed * 2654435761 + 12345) >>> 0;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}

/** Whole plans to choose from, best first: one grown for each set of charters worth trying, then improved. */
export function plansFor(k: Task, seed: number, effort: number): Plan[] {
  const own = k.aims.filter((j) => !j.rights), roll = dice(seed), wobble = () => 0.7 + 0.6 * roll();
  const n = Math.min(own.length, 5), sets: Aim[][] = [];
  for (let m = (1 << n) - 1; m >= 0; m--) sets.push([...own.filter((_, i) => i >= n || m & (1 << i))]);
  sets.sort((a, b) => b.length - a.length);
  const out: Plan[] = [], seen = new Set<string>();
  const keep = (x: Plan) => { const key = [...x.links].sort((a, b) => a - b).join(); if (!seen.has(key)) { seen.add(key); out.push(x); } };
  for (let i = 0; i < effort; i++) {
    const set = sets[i % sets.length], left = [...set], vary = i >= sets.length ? wobble : undefined;
    let links: number[] = [];
    while (left.length) {
      let best = -1, way: number[] = [], top = Infinity;
      for (let q = 0; q < left.length; q++) {
        const r = routeTo(k, links, left[q], vary);
        if (r && r.cost < top) { top = r.cost; best = q; way = r.links; }
      }
      if (best < 0) break;
      left.splice(best, 1);
      links = links.concat(way);
    }
    keep(climb(k, links));
  }
  out.sort((a, b) => b.value - a.value);
  for (const x of out.slice(0, 2)) keep(trade(k, x));
  return out.sort((a, b) => b.value - a.value);
}

/** What the longest line should be worth to a network with these links added: all of it if no rival is likely to beat it. */
function lineWorth(s: CState, p: Pos, added: number[], close: number): number {
  const built = { ...s.built };
  for (const l of added) { const id = LINKS[l].id; built[id] = [...built[id].slice(0, built[id].indexOf(null)), p.pid]; }
  const mine = longestLine({ built }, p.pid).sections, beat = Math.max(...p.rivals.map((q) => q.line + Math.max(0, q.pieces - 3) * close));
  return LINE_POINTS / (1 + Math.exp((beat - mine) / (close ? 2.5 : 0.8)));
}

// ---------------------------------------------------------------- the choices

/** Which of the charters on offer to keep: whichever leaves the best plan. */
function keepCharters(s: CState, pid: number, ids: string[], min: number, style: Style): string[] {
  let best = ids, top = -Infinity;
  for (let m = 1; m < 1 << ids.length; m++) {
    const set = ids.filter((_, i) => m & (1 << i));
    if (set.length < min) continue;
    const jobs = set.map(jobOf), k = taskOf(s, pid, style, jobs), done = jobs.reduce((n, c) => n + (k.p.root[c.a] === k.p.root[c.b] ? c.points : 0), 0);
    const v = plansFor(k, s.turn * 31 + m, set.length < 3 ? 4 : 5)[0].value + done * style.charters
      - k.aims.reduce((n, j) => n + (j.rights ? 0 : (j.gain + j.miss) * PACE.doubt), 0); // plans go wrong
    if (v > top) { top = v; best = set; }
  }
  return best;
}

interface Option { a: CAction; value: number }
const less = (h: Hand, cards: Work[]): Hand => { const u = handOf(cards); return h.map((n, i) => n - u[i]); };
const plus = (h: Hand, more: Hand): Hand => h.map((n, i) => n + more[i]);
const sum = (h: Hand) => h.reduce((a, b) => a + b, 0);

/** Every way to pay for a link that differs in kind: one for each suit over open country. */
function pays(s: CState, hand: Work[], l: number): Work[][] {
  const link = LINKS[l], one = payFrom(s, hand, link);
  if (!one.cards) return [];
  if (link.terrain !== 'open') return [one.cards];
  return TERRAINS.flatMap((t) => {
    if (!hand.some((c) => suitOf(c) === t)) return [];
    const x = payFrom(s, hand.filter((c) => suitOf(c) === t || suitOf(c) === 'crew'), link);
    return x.cards ? [x.cards] : [];
  });
}

/** The position after laying a link. */
function laid(k: Task, l: number, hand: Hand): Task {
  const { p } = k, a = p.root[LA[l]], b = p.root[LB[l]], root = a === b ? p.root : p.root.map((r) => (r === b ? a : r)); const free = p.free.slice(), mask = masksOf(root);
  free[l] = 0;
  return { ...k, hand, turns: k.turns - 1, free, p: { ...p, hand, pieces: p.pieces - LEN[l], mine: [...p.mine, l], root, mask, size: sizesOf(root), most: mostOf(mask), free, rights: p.rights.filter((x) => x !== l) } };
}

/** Does a network with these roots carry the bag now? */
function carries(p: Pos, j: Job): boolean {
  const { root, size } = p, a = root[j.a], b = root[j.b];
  if (a === b) return true;
  if (size[a] + size[b] <= 2) return false;
  return p.rights.some((l) => { const c = root[LA[l]], d = root[LB[l]]; return (c === a && d === b) || (c === b && d === a); });
}

/** What drawing three charters and keeping the good ones should bring on top of a plan. */
function prospectGain(k: Task, plan: number[]): number {
  const { p } = k, room = p.pieces - plan.reduce((n, l) => n + LEN[l], 0), root = p.root.slice();
  for (const l of plan) { const a = find(root, LA[l]), b = find(root, LB[l]); if (a !== b) root[b] = a; }
  const gains = p.chartersToCome.map((c) => {
    const miss = -Math.floor(c.points / 2);
    if (find(root, c.a) === find(root, c.b)) return c.points * 0.95;
    const way = routeTo(k, plan, { ...c, rights: false });
    if (!way) return miss;
    const n = way.links.reduce((x, l) => x + LEN[l], 0);
    if (n > room || k.turns < 3 + n * 0.8) return miss;
    return Math.max(miss, (c.points - way.cost) * 0.8 + miss * 0.2);
  }).sort((a, b) => a - b);
  const m = gains.length, draw = Math.min(3, p.chartersLeft, m);
  if (!draw) return -99;
  const good = gains.reduce((n, g) => n + Math.max(0, g), 0) * (draw / m), bad = gains.filter((g) => g < 0);
  // all three may be poor, and one has to be kept
  const pick = (n: number) => { let x = 1; for (let i = 0; i < draw; i++) x *= Math.max(0, n - i); return x; }, none = pick(bad.length) / pick(m);
  const least = bad.length ? bad[Math.max(0, Math.ceil(bad.length * (draw / (draw + 1))) - 1)] : 0;
  return good + none * least;
}

// ---------------------------------------------------------------- the last day

const canPay = (p: Pos, h: Hand, l: number): boolean =>
  SUIT[l] === OPEN ? [0, 1, 2, 3, 4].some((x) => h[x] > 0 && h[x] + h[WILD] >= p.cost[l]) : h[SUIT[l]] > 0 && h[SUIT[l]] + h[WILD] >= p.cost[l];
/** Points a link brings at once and at the end, with no more turns to follow. */
function brings(k: Task, l: number): { points: number; next: Task } {
  const next = laid(k, l, k.hand);
  let points = PTS[l] + (REGION_POINTS[next.p.most] - REGION_POINTS[k.p.most]);
  next.aims = k.aims.filter((j) => {
    if (j.rights ? !carries(next.p, j) : next.p.root[j.a] !== next.p.root[j.b]) return true;
    points += j.points + (j.rights ? 0 : Math.floor(j.points / 2));
    return false;
  });
  return { points, next };
}
function bestBuild(k: Task, h: Hand): number {
  let best = 0;
  for (let l = 0; l < NL; l++) if (k.free[l] && LEN[l] <= k.p.pieces && canPay(k.p, h, l)) best = Math.max(best, brings(k, l).points);
  return best;
}

/** One or two turns left: count what each choice comes to. */
function finale(s: CState, k: Task): CAction {
  const { p } = k, more = k.turns >= 2, me = s.players[p.pid], bare = lineWorth(s, p, [], 0), sure = { ...k, extras: [] };
  const options: Option[] = [];
  for (let l = 0; l < NL; l++) {
    if (!p.free[l] || LEN[l] > p.pieces) continue;
    for (const cards of pays(s, me.hand, l)) {
      const { points, next } = brings(k, l);
      options.push({ a: { t: 'build', link: LINKS[l].id, slot: s.built[LINKS[l].id].indexOf(null), cards }, value: points + lineWorth(s, p, [l], 0) - bare + (more ? bestBuild(next, less(p.hand, cards)) : 0) - cards.length * 0.01 });
    }
  }
  const drawn = (h: Hand) => (more ? bestBuild(k, h) : 0) + 0.01 * sum(h);
  p.wagons.forEach((w, i) => { if (sum(w)) options.push({ a: { t: 'gather', from: i as 0 | 1 | 2 }, value: drawn(plus(p.hand, w)) }); });
  if (p.deckLeft) {
    const roll = dice(s.turn * 17 + p.pid + 5);
    let v = 0;
    for (let i = 0; i < 10; i++) v += drawn(drawFrom(p, roll)) / 10;
    options.push({ a: { t: 'gather', from: 'deck' }, value: v });
  }
  if (p.chartersLeft) options.push({ a: { t: 'prospect' }, value: prospectGain({ ...sure, turns: 0 }, []) + (more ? bestBuild(k, p.hand) : 0) });
  return options.sort((a, b) => b.value - a.value)[0].a;
}

/** A hand with three unknown cards more. */
function drawFrom(p: Pos, roll: () => number): Hand {
  const h = [...p.hand], all = sum(p.unseen);
  for (let j = 0; j < Math.min(DECK_DRAW, p.deckLeft); j++) { let x = roll() * all, y = 0; while (y < 5 && x >= p.unseen[y]) x -= p.unseen[y++]; h[y]++; }
  return h;
}

export function hardAction(s: CState, style: Style = BALANCED): CAction {
  const c = s.choice, pid = c ? c.pid : s.active, me = s.players[pid];
  if (c?.kind === 'charters') return { t: 'keep', ids: keepCharters(s, pid, c.ids, c.min, style) };
  const k = taskOf(s, pid, style), { p } = k;
  const own = k.aims.filter((j) => !j.rights).length;
  if (s.lastLap !== null && !c) return finale(s, k);
  const plans = plansFor(k, s.turn * 31 + pid, Math.min(18, 6 + (1 << Math.min(own, 4)))).slice(0, 14);
  for (const x of plans) x.bonus = style.line * lineWorth(s, p, x.links, 0.45);
  plans.sort((a, b) => b.value + b.bonus - a.value - a.bonus);
  const top = plans[0];

  if (c?.kind === 'discard') {
    // put back, one at a time, whatever the plans miss least
    const cards = [...me.hand], out: Work[] = [];
    for (let i = 0; i < c.n; i++) {
      let best = 0, v = -Infinity;
      cards.forEach((x, q) => {
        if (cards.findIndex((y) => suitOf(y) === suitOf(x)) !== q) return;
        const h = less(handOf(cards), [x]), w = Math.max(...plans.map((z) => valueOf(k, z.links, z.links.length, h) + z.bonus)) + h[suitOf(x) === 'crew' ? WILD : TERRAINS.indexOf(suitOf(x) as never)] * 0.05 - (suitOf(x) === 'crew' ? 1 : 0);
        if (w > v) { v = w; best = q; }
      });
      out.push(...cards.splice(best, 1));
    }
    return { t: 'discard', cards: out };
  }

  const options: Option[] = [], wait = style.turn, after: Task = { ...k, turns: k.turns - 1 };
  /** the plans' best worth with another hand, a turn from now; cards past the limit are lost */
  const holding = (h: Hand): number => {
    let best = -Infinity;
    for (const x of plans) { const v = valueOf(after, x.links, x.links.length, h) + x.bonus; if (v > best) best = v; }
    const over = sum(h) - 14;
    return best - wait + PACE.card * Math.min(14, sum(h)) + PACE.wild * h[WILD] - (over > 0 ? over * 1.2 : 0);
  };

  // gather
  p.wagons.forEach((w, i) => { if (sum(w)) options.push({ a: { t: 'gather', from: i as 0 | 1 | 2 }, value: holding(plus(p.hand, w)) }); });
  if (p.deckLeft) {
    const roll = dice(s.turn * 17 + pid + 5), N = 12;
    let v = 0;
    for (let i = 0; i < N; i++) v += holding(drawFrom(p, roll)) / N;
    options.push({ a: { t: 'gather', from: 'deck' }, value: v });
  }

  // build
  for (let l = 0; l < NL; l++) {
    if (!p.free[l] || LEN[l] > p.pieces) continue;
    const ways = pays(s, me.hand, l);
    if (!ways.length) continue;
    let hurry = 0;
    const at = plans.findIndex((x) => x.links.includes(l));
    if (at >= 0 && k.risk[l] > 0.01 && style.hurry) {
      // what it would cost if a rival got there first
      p.free[l] = 0;
      const without = Math.max(climb(k, plans[at].links.filter((x) => x !== l), 3).value + plans[at].bonus * 0.7, ...plans.filter((x) => !x.links.includes(l)).map((x) => x.value + x.bonus));
      p.free[l] = 1;
      hurry = k.risk[l] * Math.max(0, top.value + top.bonus - without) * style.hurry;
    }
    for (const cards of ways) {
      const h = less(p.hand, cards), next = laid(k, l, h);
      // bags it carries at once are certain
      let now = PTS[l] * style.links;
      const later = next.aims.filter((j) => {
        if (j.rights ? !carries(next.p, j) : next.p.root[j.a] !== next.p.root[j.b]) return true;
        now += j.points * (j.rights ? style.mail : style.charters);
        return false;
      });
      next.aims = later;
      let best = -Infinity;
      for (const x of plans) { const links = x.links.filter((y) => y !== l), v = valueOf(next, links, links.length) + x.bonus; if (v > best) best = v; }
      options.push({ a: { t: 'build', link: LINKS[l].id, slot: s.built[LINKS[l].id].indexOf(null), cards }, value: best + now - wait + hurry + PACE.card * sum(h) + PACE.wild * h[WILD] });
    }
  }

  // prospect
  if (p.chartersLeft && style.prospect) options.push({ a: { t: 'prospect' }, value: holding(p.hand) + prospectGain(k, top.links) * style.prospect });

  options.sort((a, b) => b.value - a.value);
  return options[0].a;
}
