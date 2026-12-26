// What a hedge in the middle of a plan is worth: the points it has, and what its forage, cards,
// songs and gaps may still bring with the turns that are left.
import { FORAGE_PER_POINT, LINK_POINTS, SPACES, STATIONS } from '../types';
import type { Card } from './cards';
import { HOUR, KIN, LAYER } from './cards';
import { canPay, hasKin, nearCount, songBeside, type Sim, type Table } from './plan';
import { NEIGHBOURS } from '../links';

/** One pass over a hedge. Shared scratch: only good until the next `read`. */
export const R = {
  links: 0, both: 0, birds: 0, printed: 0, endings: 0, stored: 0, forage: 0, hunger: 0, lonely: 0, demand: 0,
  kin: [0, 0, 0, 0, 0], hour: [0, 0, 0], layer: [0, 0, 0],
  link: Array<number>(SPACES).fill(0),
  /** what one more bird of a kin, an hour or a layer adds to the end rules here */
  addKin: [0, 0, 0, 0, 0], addHour: [0, 0, 0], addLayer: [0, 0, 0], addNew: 0, addBoth: 0, addLink: 0,
  gain: [0, 0, 0], draw: [0, 0, 0], save: [0, 0, 0],
};

export function read(s: Sim, t: Table) {
  R.links = R.both = R.birds = R.printed = R.endings = R.stored = R.hunger = R.lonely = R.demand = R.addNew = R.addBoth = R.addLink = 0;
  for (let k = 0; k < 5; k++) R.kin[k] = R.addKin[k] = 0;
  for (let k = 0; k < 3; k++) R.hour[k] = R.layer[k] = R.addHour[k] = R.addLayer[k] = R.gain[k] = R.draw[k] = R.save[k] = 0;
  const h = s.hedge;
  for (let i = 0; i < SPACES; i++) {
    const c = h[i];
    if (c === null) continue;
    R.birds++;
    R.printed += c.points;
    R.kin[c.kin]++;
    R.hour[c.hour]++;
    R.layer[(i / STATIONS) | 0]++;
    R.stored += s.store[i];
    let n = t.grows[i % STATIONS] === c.food ? 1 : 0;
    if (hasKin(s, i, c.company)) n++;
    else if (c.company >= 0) for (const j of NEIGHBOURS[i]) if (h[j] === null) { R.lonely++; break; }
    R.link[i] = n;
    R.links += n;
    if (n === 2) R.both++;
    if (2 - n > s.store[i]) R.hunger += 2 - n - s.store[i];
  }
  for (let i = 0; i < SPACES; i++) {
    const c = h[i];
    if (c === null) continue;
    if (c.end) {
      const r = c.end;
      switch (r.k) {
        case 'kin': R.endings += r.pts * (R.kin[KIN[r.kin]] - (c.kin === KIN[r.kin] ? 1 : 0)); R.addKin[KIN[r.kin]] += r.pts; R.demand += r.pts; break;
        case 'hour': R.endings += r.pts * (R.hour[HOUR[r.hour]] - (c.hour === HOUR[r.hour] ? 1 : 0)); R.addHour[HOUR[r.hour]] += r.pts; R.demand += r.pts * 1.5; break;
        case 'layer': R.endings += r.pts * R.layer[LAYER[r.layer]]; R.addLayer[LAYER[r.layer]] += r.pts; R.demand += r.pts; break;
        case 'beside': { let n = 0, e = 0; for (const j of NEIGHBOURS[i]) if (h[j]) n++; else e++; R.endings += r.pts * n; R.demand += e * r.pts; break; }
        case 'kins': { let n = 0; for (let k = 0; k < 5; k++) if (R.kin[k]) n++; R.endings += r.pts * n; R.addNew += r.pts; R.demand += r.pts * 0.5 * (5 - n); break; }
        case 'both': R.endings += r.pts * R.both; R.addBoth += r.pts; R.demand += r.pts; break;
        case 'links': R.endings += Math.floor(R.links / r.per); R.addLink += 1 / r.per; R.demand += 1 / r.per; break;
      }
    } else if (c.wake) {
      const times = R.link[i] === 2 ? 2 : 1;
      const e = c.wake.k === 'copy' ? songBeside(s, t, i) : c.wake;
      if (!e) continue;
      const q = c.hour;
      switch (e.k) {
        case 'gain': R.gain[q] += times * e.n; break;
        case 'draw': R.draw[q] += times * e.n; break;
        case 'store': R.save[q] += times * e.n; break;
        case 'near': R.gain[q] += times * (nearCount(s, i, KIN[e.kin]) + 0.3); break;
        case 'perLink': R.gain[q] += times * R.link[i]; break;
        case 'swap': R.gain[q] += times * 0.85; break;
        case 'all': if (e.what === 'card') R.draw[q] += 1.6 * times; else R.gain[q] += 1.6 * times; break;
      }
    }
  }
  R.forage = s.f[0] + s.f[1] + s.f[2] + s.f[3];
}

/** What a song's gain is worth in points, roughly: forage, a card, something stored. */
const FORAGE_PTS = 0.75, CARD_PTS = 0.9;

/** The best a card could do in this hedge if it were lured now, over its empty spaces. Needs `read`. */
export function cardWorth(s: Sim, t: Table, c: Card): number {
  const h = s.hedge;
  const more = Math.min(1, s.ahead / 6);
  let best = -9;
  let base = c.points + R.addKin[c.kin] + R.addHour[c.hour] - c.price * (0.33 + (FORAGE_PTS - 0.33) * more) + (R.kin[c.kin] ? 0 : R.addNew);
  if (c.end) switch (c.end.k) {
    case 'kin': base += c.end.pts * R.kin[KIN[c.end.kin]]; break;
    case 'hour': base += c.end.pts * R.hour[HOUR[c.end.hour]]; break;
    case 'layer': base += c.end.pts * (R.layer[LAYER[c.end.layer]] + 1); break;
    case 'kins': { let n = R.kin[c.kin] ? 0 : 1; for (let k = 0; k < 5; k++) if (R.kin[k]) n++; base += c.end.pts * n; break; }
    case 'both': base += c.end.pts * R.both; break;
    case 'links': base += R.links / c.end.per; break;
  } else if (c.arrive) switch (c.arrive.k) {
    case 'gain': base += c.arrive.n * FORAGE_PTS * more + c.arrive.n * 0.33 * (1 - more); break;
    case 'draw': base += c.arrive.n * CARD_PTS * more; break;
    case 'store': base += c.arrive.n; break;
    case 'all': base += 2 * (c.arrive.what === 'card' ? CARD_PTS : FORAGE_PTS) * more; break;
  }
  const song = c.wake ? Math.min(3, s.ahead * 0.15) : 0;
  for (const i of c.spaces) {
    if (h[i] !== null) continue;
    let v = R.addLayer[(i / STATIONS) | 0], own = t.grows[i % STATIONS] === c.food ? 1 : 0, friend = false;
    for (const j of NEIGHBOURS[i]) {
      const x = h[j];
      if (x === null) continue;
      if (x.kin === c.company) friend = true;
      // a neighbour that likes this kin and had nobody
      if (x.company === c.kin && !hasKin(s, j, c.kin)) v += LINK_POINTS + R.addLink + (R.link[j] === 1 ? R.addBoth + (x.wake ? song : 0) : 0);
      if (c.end?.k === 'beside') v += c.end.pts;
      if (x.end?.k === 'beside') v += x.end.pts;
    }
    if (friend) own++;
    v += own * (LINK_POINTS + R.addLink) + (own === 2 ? R.addBoth + 2 * song : song);
    if (v > best) best = v;
  }
  return best <= -9 ? 0 : Math.max(0, base + best);
}

/** What winter would take from this hedge: each hungry bird eats, or flies for half its points. */
export function winterLoss(s: Sim, t: Table): number {
  if (t.gentle) return 0;
  // by what feeding a bird from the supply saves, per forage
  let left = Math.floor(R.forage + 1e-6), loss = 0;
  const jobs: { need: number; saves: number }[] = [];
  for (let i = 0; i < SPACES; i++) {
    const c = s.hedge[i];
    if (c === null || R.link[i] === 2) continue;
    const need = 2 - R.link[i], own = Math.min(need, s.store[i]);
    // unfed, or fed from its own store as far as that goes
    const alone = own >= need ? Math.min(c.lost, need) : c.lost;
    loss += alone;
    if (alone > 0) jobs.push({ need, saves: alone });
    if (need === 2 && own === 1 && c.lost > 1) jobs[jobs.length - 1] = { need: 1, saves: c.lost - 1 };
  }
  jobs.sort((a, b) => b.saves / b.need - a.saves / a.need);
  for (const j of jobs) if (left >= j.need && j.saves > j.need / FORAGE_PER_POINT) { left -= j.need; loss -= j.saves; }
  return loss + Math.floor(R.forage / FORAGE_PER_POINT + 1e-6) - Math.floor(left / FORAGE_PER_POINT + 1e-6);
}

/** Counts for the tallies, from the last `read`. */
export function tallyCount(id: string): number {
  switch (id) {
    case 'threads': return R.links;
    case 'well-seated': return R.both;
    case 'full-hedge': return R.birds;
    case 'songsters': return R.kin[0];
    case 'small-bills': return R.kin[1] + R.kin[2];
    case 'dawn-chorus': return R.hour[0];
    case 'evensong': return R.hour[2];
    case 'fine-feathers': return R.printed;
    case 'larder': return R.forage + R.stored;
    case 'high-crown': return R.layer[0];
    default: return 0;
  }
}

export const HOPES = 256;
export function hopeFor(t: Table, s: Sim): number {
  let v = 0;
  for (const x of t.tallies) {
    const rest = s.ahead - x.endsAt;
    if (rest < 0) continue;
    v += x.hope[Math.min(HOPES - 1, Math.round(4 * (tallyCount(x.id) + x.growth * rest)))];
  }
  return v;
}

/** What is certain, and the features of what isn't. */
export const F = Array<number>(17).fill(0);
export const FEATURES = ['f1', 'f2', 'f3', 'now', 'h1', 'h2', 'h34', 'hrest', 'gain', 'draw', 'save', 'top', 'cover', 'hunger', 'lonely', 'gaps', 'demand'];
export function features(s: Sim, t: Table): number {
  read(s, t);
  const sure = R.printed + R.links * LINK_POINTS + R.endings + R.stored + t.won + s.bonus;
  const f = R.forage;
  F[0] = Math.min(f, 3); F[1] = f > 3 ? Math.min(f - 3, 3) : 0; F[2] = f > 6 ? f - 6 : 0;
  // the hand, best first
  let now = 0, a = 0, b = 0, c = 0, d = 0, rest = 0;
  const put = (v: number) => {
    if (v > a) { rest += d; d = c; c = b; b = a; a = v; } else if (v > b) { rest += d; d = c; c = b; b = v; } else if (v > c) { rest += d; d = c; c = v; } else if (v > d) { rest += d; d = v; } else rest += v;
  };
  for (const x of s.hand) { const v = cardWorth(s, t, x); if (v > now && canPay(s, x)) now = v; put(v); }
  for (let k = s.unseen; k > 0.01; k--) put(t.meanCard * Math.min(1, k));
  F[3] = now; F[4] = a; F[5] = b; F[6] = c + d; F[7] = rest;
  F[8] = R.gain[0] + R.gain[1] + R.gain[2]; F[9] = R.draw[0] + R.draw[1] + R.draw[2]; F[10] = R.save[0] + R.save[1] + R.save[2];
  let top = 0;
  for (let k = 0; k < 3; k++) top = Math.max(top, R.gain[k] * FORAGE_PTS + R.draw[k] * CARD_PTS + R.save[k]);
  F[11] = top;
  F[12] = ((R.hour[0] ? 1 : 0) + (R.hour[1] ? 1 : 0) + (R.hour[2] ? 1 : 0)) * t.rivals;
  F[13] = R.hunger; F[14] = R.lonely; F[15] = SPACES - R.birds; F[16] = R.demand;
  return sure + hopeFor(t, s);
}

// ---------------------------------------------------------------- what may still come

/** One row per feature: its worth in points with t turns left is a + b(t/10) + c(t/10)^2. */
export const WEIGHTS: Record<string, [number, number, number]> = {
  f1: [0.058, -0.498, 0.783],
  f2: [1.104, -1.188, 0.944],
  f3: [0.368, -0.043, 0.095],
  now: [0.242, -0.506, 0.211],
  h1: [0.612, 1.055, -0.458],
  h2: [-0.210, 1.514, -0.602],
  h34: [0.067, 0.394, -0.242],
  hrest: [-0.018, 0.345, -0.200],
  gain: [-0.055, 0.459, -0.175],
  draw: [-0.421, 1.338, -0.404],
  save: [-0.607, 3.604, -1.765],
  top: [-0.527, 3.240, -0.613],
  cover: [-0.045, 0.581, 0.425],
  hunger: [-0.143, -0.983, 0.549],
  lonely: [-0.296, 0.101, 0.794],
  gaps: [-0.047, -0.850, 0.984],
  demand: [-0.341, 2.052, -0.643],
};
const byTurn: number[][] = [];
export function setWeights(w: Record<string, [number, number, number]>) {
  byTurn.length = 0;
  for (let ahead = 0; ahead < 24; ahead++) byTurn.push(FEATURES.map((k) => { const [a, b, c] = w[k] ?? [0, 0, 0], x = ahead / 10; return a + b * x + c * x * x; }));
}
setWeights(WEIGHTS);

/** Points this player can expect to end with. */
export function worth(s: Sim, t: Table): number {
  let v = features(s, t);
  if (s.ahead === 0) return v + Math.floor(R.forage / FORAGE_PER_POINT + 1e-6) - winterLoss(s, t);
  const w = byTurn[s.ahead];
  for (let k = 0; k < w.length; k++) v += w[k] * F[k];
  return v;
}
