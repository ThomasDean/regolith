// Plays Hedgerow games between CPUs and prints what the balance targets in docs/games/hedgerow.md
// ask about. npx tsx scripts/hedgerow-sim.ts [games=200] [players=3] [level=normal] [birds]
import type { Level } from '../src/kit/engine';
import { BIRDS, engine, HOURS, links, partsOf, TALLIES, winterPlan, type Hour } from '../src/hedgerow/engine';

const [N = 200, players = 3] = process.argv.slice(2).map(Number).filter((x) => !Number.isNaN(x));
const level = (process.argv.find((x) => ['easy', 'normal', 'hard'].includes(x)) ?? 'normal') as Level;
const table = process.argv.includes('birds');

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
const f1 = (x: number) => x.toFixed(1);
const quant = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.floor(q * (xs.length - 1))];
const spread = (xs: number[]) => `${f1(mean(xs))} (10-90%: ${quant(xs, 0.1)}-${quant(xs, 0.9)})`;

const calls: Record<Hour, number> = { dawn: 0, day: 0, dusk: 0 };
const bySeason = [0, 1, 2, 3].map(() => ({ dawn: 0, day: 0, dusk: 0, lure: 0 }));
const parts: Record<string, number[]> = {};
const winner: number[] = [], all: number[] = [], birds: number[] = [], linkCounts: number[] = [], winter: number[] = [], away: number[] = [], margins: number[] = [], hand: number[] = [], left: number[] = [], steps: number[] = [], deck: number[] = [];
const seat = Array.from({ length: players }, () => 0);
const played: Record<string, number> = {}, won: Record<string, number> = {}, value: Record<string, number[]> = {};
const tallyTies: Record<string, number[]> = {};
const income: Record<string, number> = {}, storedBy: Record<string, number> = {}, cardsBy: Record<string, number> = {}, songs: number[] = [], spent: number[] = [];
let totalCalls = 0, slowest = 0, asked = 0, trims = 0, bytes = 0, tie = 0, answered = 0, dry = 0;
const t0 = performance.now();

for (let g = 0; g < N; g++) {
  const s = engine.create(Array.from({ length: players }, (_, i) => ({ name: `P${i}`, color: '#000', cpu: level })), { gentle: false }, 1000 + g);
  const start = s.first;
  let n = 0;
  while (s.phase !== 'over') {
    const t = performance.now(), a = engine.cpu(s, level);
    slowest = Math.max(slowest, performance.now() - t);
    if (a.t === 'answer') asked++;
    if (a.t === 'discard') trims++;
    if (a.t === 'lure') bySeason[s.round - 1].lure++;
    if (a.t === 'call') bySeason[s.round - 1][a.hour]++;
    const before = s.round === 4 && s.turnsLeft === 1 && (s.active + 1) % players === s.first ? structuredClone(s) : null;
    engine.applyMut(s, a);
    // the rivals' hedges just before winter came, to price it
    if (before && s.phase === 'over') for (const p of before.players) if (p.id !== before.active) winter.push(winterPlan(p).cost);
    for (const e of s.events) {
      if (e.e === 'call') { calls[e.hour]++; totalCalls++; songs.push(e.songs.length); }
      if (e.e === 'gain') income[e.why] = (income[e.why] ?? 0) + Object.values(e.got).reduce((x, y) => x + y, 0);
      if (e.e === 'give') income.swapped = (income.swapped ?? 0) - 1;
      if (e.e === 'store') storedBy[e.why] = (storedBy[e.why] ?? 0) + e.n;
      if (e.e === 'draw') cardsBy[e.why] = (cardsBy[e.why] ?? 0) + 1;
      if (e.e === 'lure') spent.push(Object.values(e.pay).reduce((x, y) => x + y, 0));
      if (e.e === 'gain' && e.why === 'answer') answered++;
      if (e.e === 'shuffle') dry++;
      if (e.e === 'tally') (tallyTies[e.tally] ??= []).push(e.rows.filter((r) => r.place === 1).length);
    }
    if (n++ % 20 === 0) bytes = Math.max(bytes, JSON.stringify(s).length);
  }
  steps.push(n);
  deck.push(s.deck.length + s.discard.length);
  const st = engine.standings(s);
  winner.push(st[0].total);
  margins.push(st[0].total - st[1].total);
  if (st[0].total === st[1].total) tie++;
  seat[(st[0].pid - start + players) % players]++;
  for (const r of st) {
    const p = s.players[r.pid];
    all.push(r.total);
    for (const [k, v] of Object.entries(partsOf(p))) (parts[k] ??= []).push(v);
    birds.push(p.hedge.filter(Boolean).length);
    linkCounts.push(links(p).length);
    away.push(p.hedge.filter((t) => t?.away).length);
    hand.push(p.hand.length);
    left.push(Object.values(p.forage).reduce((a, b) => a + b, 0));
    for (const t of p.hedge) if (t) {
      played[t.id] = (played[t.id] ?? 0) + 1;
      if (r === st[0]) won[t.id] = (won[t.id] ?? 0) + 1;
      (value[t.id] ??= []).push(r.total);
    }
  }
}

console.log(`${N} games, ${players} players, ${level}: ${((performance.now() - t0) / N).toFixed(0)} ms a game, slowest move ${slowest.toFixed(0)} ms, largest state ${(bytes / 1000).toFixed(0)} kB`);
console.log(`winner ${spread(winner)}, everyone ${spread(all)}, margin ${f1(mean(margins))}, ties ${pct(tie / N)}`);
console.log(`parts: ${Object.entries(parts).map(([k, v]) => `${k} ${f1(mean(v))}`).join(', ')}`);
console.log(`birds ${spread(birds)}, links ${spread(linkCounts)}`);
console.log(`winter costs ${spread(winter)}, birds flown ${f1(mean(away))}`);
console.log(`left over: ${f1(mean(hand))} cards, ${f1(mean(left))} forage, ${f1(mean(deck))} in the deck and discards; reshuffles ${f1(dry / N)} a game`);
console.log(`${f1(mean(steps))} actions a game; a player makes ${f1(asked / N / players)} choices and ${f1(trims / N / players)} discards, and answers ${f1(answered / N / players)} calls`);
const by = (x: Record<string, number>) => Object.entries(x).map(([k, v]) => `${k} ${f1(v / N / players)}`).join(', ');
console.log(`forage a player: ${by(income)}; spent ${f1(spent.reduce((a, b) => a + b, 0) / N / players)} (${f1(mean(spent))} a bird)`);
console.log(`stored: ${by(storedBy)}; cards: ${by(cardsBy)}; songs a call ${f1(mean(songs))}`);
console.log(`calls ${f1(totalCalls / N / players)} a player: ${HOURS.map((h) => `${h} ${pct(calls[h] / totalCalls)}`).join(', ')}`);
console.log(`by season: ${bySeason.map((x) => `lure ${f1(x.lure / N / players)} dawn ${f1(x.dawn / N / players)} day ${f1(x.day / N / players)} dusk ${f1(x.dusk / N / players)}`).join(' | ')}`);
console.log(`wins by turn order: ${seat.map((x) => pct(x / N)).join(', ')}`);
console.log(`players sharing 1st in each tally: ${Object.keys(TALLIES).map((id) => `${id} ${f1(mean(tallyTies[id] ?? []))}`).join(', ')}`);

const rows = Object.keys(BIRDS).map((id) => ({ id, n: played[id] ?? 0, rate: ((won[id] ?? 0) / Math.max(1, played[id] ?? 0)) * players, pts: mean(value[id] ?? []) - mean(all) })).sort((a, b) => b.rate - a.rate);
const seen = rows.filter((r) => r.n >= 20);
const out = seen.filter((r) => r.rate < 0.7 || r.rate > 1.35);
console.log(`win rate when played: ${seen[0]?.rate.toFixed(2)}x (${seen[0]?.id}) to ${seen.at(-1)?.rate.toFixed(2)}x (${seen.at(-1)?.id}); outside 0.70-1.35x: ${out.map((r) => `${r.id} ${r.rate.toFixed(2)}`).join(', ') || 'none'}`);
if (table) for (const r of rows) {
  const c = BIRDS[r.id];
  console.log(`${r.rate.toFixed(2)}x ${(r.pts >= 0 ? '+' : '') + r.pts.toFixed(1)}`.padEnd(13), `in ${pct(r.n / N).padStart(6)} of games  ${r.id.padEnd(26)}${c.hour.padEnd(5)} ${c.kin.padEnd(8)}${c.points} pts, cost ${Object.values(c.cost).reduce((a, b) => a + b, 0)}, ${c.ability.on} ${c.ability.on === 'end' ? c.ability.rule.k : c.ability.do.k}`);
}
