// Plays CPU games of Leadlight and prints averages: npx tsx scripts/leadlight-sim.ts normal,normal,normal 100 [plain]
// "plain" leaves the commissions out. The balance targets are in docs/games/leadlight.md.
import { LEVELS, type Level } from '../src/kit/engine';
import { engine } from '../src/leadlight/engine';
import { COMMISSIONS } from '../src/leadlight/engine/commissions';
import { shardsInPlay } from '../src/leadlight/engine/game';
import { ALL_SHARDS, PARTS } from '../src/leadlight/engine/types';
import { jointKinds, paneCount } from '../src/leadlight/engine/window';

const levels = (process.argv[2] ?? 'normal,normal,normal').split(',') as Level[];
const games = Number(process.argv[3] ?? 100);
const options = { commissions: process.argv[4] !== 'plain' };
if (levels.some((l) => !LEVELS.includes(l))) throw new Error(`Levels are ${LEVELS.join(', ')}`);

const seats = levels.map(() => ({ wins: 0, total: 0, panes: 0, shards: 0, parts: Object.fromEntries(PARTS.map((k) => [k, 0])) as Record<string, number>, joints: { ember: 0, prism: 0, dull: 0 } }));
const winners: number[] = [], margins: number[] = [], turns: number[] = [], firstWins: number[] = [];
const acts: Record<string, number> = {}, events: Record<string, number> = {}, met: Record<string, { seen: number; first: number; later: number }> = {};
const best = Object.fromEntries(PARTS.map((k) => [k, 0])) as Record<string, number>;
let early = 0, ms = 0, worst = 0, dulls = 0, dullsPaid = 0, emptied = 0, emptiedPaid = 0, draws = 0, drawn = 0, chosenPasses = 0;

for (let g = 0; g < games; g++) {
  // rotate the seats, so going first evens out
  const order = levels.map((_, i) => (i + g) % levels.length);
  const s = engine.create(order.map((i) => ({ name: `P${i}`, color: '#000', cpu: levels[i] })), options, 1000 + g);
  const opener = s.first;
  let owed = '';
  while (s.phase !== 'over') {
    const t = performance.now(), a = engine.cpu(s, s.players[engine.decider(s)].cpu!);
    const took = performance.now() - t;
    ms += took; worst = Math.max(worst, took);
    engine.applyMut(s, a);
    if (shardsInPlay(s) !== ALL_SHARDS) throw new Error(`Game ${g} lost a shard on turn ${s.turn}`);
    acts[a.t] = (acts[a.t] ?? 0) + 1;
    if (a.t === 'pass') chosenPasses++;
    // a choice's answer is paid for whatever opened it
    if (a.t === 'draw' || a.t === 'glaze') owed = a.t;
    for (const e of s.events) {
      events[e.k] = (events[e.k] ?? 0) + 1;
      if (e.k === 'draw') { draws++; drawn += e.glass.length; if (!e.left) emptied++; }
      if (e.k === 'offcut' && owed === 'glaze') dullsPaid++;
      if (e.k === 'offcut' && owed === 'draw') emptiedPaid++;
      if (e.k === 'joint' && e.kind === 'dull') dulls++;
    }
  }
  const st = engine.standings(s);
  turns.push(s.turn);
  winners.push(st[0].total);
  for (const k of PARTS) best[k] += st[0].parts[k];
  margins.push(st[0].total - st[1].total);
  firstWins.push(st[0].pid === opener ? 1 : 0);
  if (s.round < 5) early++;
  seats[order[st[0].pid]].wins++;
  for (const r of st) {
    const x = seats[order[r.pid]], w = s.players[r.pid].window;
    x.total += r.total;
    x.panes += paneCount(w);
    x.shards += Object.values(s.players[r.pid].glass).reduce((n, y) => n + y, 0);
    for (const k of PARTS) x.parts[k] += r.parts[k];
    for (const k of jointKinds(w)) if (k) x.joints[k]++;
  }
  for (const c of s.commissions) {
    const m = (met[c.id] ??= { seen: 0, first: 0, later: 0 });
    m.seen++; m.first += Math.min(1, c.doneBy.length); m.later += Math.max(0, c.doneBy.length - 1);
  }
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const f = (n: number) => n.toFixed(1);
const at = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.floor(q * (xs.length - 1))];
levels.forEach((l, i) => {
  const x = seats[i], per = (n: number) => f(n / games);
  console.log(`${l.padEnd(6)} wins ${f((100 * x.wins) / games)}%  total ${per(x.total)}  panes glazed ${per(x.panes)}  ${PARTS.map((k) => `${k} ${per(x.parts[k])}`).join('  ')}  | made: ember ${per(x.joints.ember)} prism ${per(x.joints.prism)} dull ${per(x.joints.dull)}  shards left ${per(x.shards)}`);
});
console.log(`winner ${f(mean(winners))} (10%-90%: ${at(winners, 0.1)}-${at(winners, 0.9)}), margin ${f(mean(margins))}, opener wins ${f(100 * mean(firstWins))}%`);
console.log(`length ${f(mean(turns))} actions a game, ${f(mean(turns) / levels.length)} a player; ended early ${early}/${games}`);
console.log(`per game: ${Object.entries(acts).map(([k, v]) => `${k} ${f(v / games)}`).join('  ')}  automatic passes ${f(((events.pass ?? 0) - chosenPasses) / games)}  shards a draw ${f(drawn / draws)}`);
console.log(`dull joints ${f(dulls / games)}, of which paid an offcut ${f((100 * dullsPaid) / Math.max(1, dulls))}%; kilns emptied ${f(emptied / games)}, paid ${f((100 * emptiedPaid) / Math.max(1, emptied))}%`);
const won = mean(winners);
console.log(`share of a winning score: ${PARTS.map((k) => `${k} ${f((100 * best[k]) / games / won)}%`).join('  ')}`);
for (const [id, m] of Object.entries(met).sort(([a], [b]) => Object.keys(COMMISSIONS).indexOf(a) - Object.keys(COMMISSIONS).indexOf(b))) {
  console.log(`  ${COMMISSIONS[id].tier.padEnd(6)} ${COMMISSIONS[id].name.padEnd(30)} in ${m.seen} games: met by someone ${f((100 * m.first) / m.seen)}%, by each player ${f((100 * (m.first + m.later)) / m.seen / levels.length)}%`);
}
console.log(`thinking: ${f(ms / turns.reduce((a, b) => a + b, 0))} ms a move, worst ${f(worst)} ms`);
