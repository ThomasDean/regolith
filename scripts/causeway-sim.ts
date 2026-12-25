// Plays CPU games of Causeway and prints what they were like: how long, how the points came in,
// which country got built, what was gathered and whether charters were finished.
//   npx tsx scripts/causeway-sim.ts hard,hard,hard 100 [weather]
// A seat may also be played by a one-track strategy, to see whether any of them beats sound play:
//   rush (long links, as fast as possible)   mail (mailbags only)   charters (charters only)   prospector (charters, and always more)
import { LEVELS, type Level } from '../src/kit/engine';
import { cpuAction } from '../src/causeway/engine/cpu';
import { hardAction } from '../src/causeway/engine/ai/hard';
import { BALANCED, type Style } from '../src/causeway/engine/ai/plan';
import { applyMut, cleanOptions, createGame, decider, standings } from '../src/causeway/engine/game';
import { LINK, LINKS } from '../src/causeway/engine/map';
import { network } from '../src/causeway/engine/network';
import { PARTS, TERRAINS, type CAction, type CState } from '../src/causeway/engine/types';

const NARROW: Record<string, Partial<Style>> = {
  rush: { charters: 0.05, mail: 0, regions: 0, line: 0, future: 0, later: 0, prospect: 0 },
  mail: { charters: 0.05, mail: 1.3, regions: 0, line: 0, future: 2, later: 0, prospect: 0 },
  charters: { charters: 1.2, mail: 0, regions: 0, line: 0, future: 0 },
  prospector: { charters: 1.2, mail: 0.5, regions: 0.5, line: 0.5, future: 0, later: 3, prospect: 2 },
};
const levels = (process.argv[2] ?? 'normal,normal,normal').split(',');
if (levels.some((l) => !(LEVELS as string[]).includes(l) && !NARROW[l])) throw new Error(`Seats are ${[...LEVELS, ...Object.keys(NARROW)].join(', ')}`);
const play = (s: CState, who: string): CAction => (NARROW[who] ? hardAction(s, { ...BALANCED, ...NARROW[who] }) : cpuAction(s, who as Level));
const games = Number(process.argv[3] ?? 50), weather = process.argv[4] === 'weather';

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const f = (n: number, d = 1) => n.toFixed(d);
const pct = (a: number, b: number) => `${f((100 * a) / (b || 1), 0)}%`;
const days: number[] = [], winners: number[] = [], margins: number[] = [], places = levels.map(() => 0);
const parts: Record<string, number[]> = Object.fromEntries(PARTS.map((k) => [k, []]));
const byLevel = levels.map(() => ({ wins: 0, totals: [] as number[], bags: [] as number[], done: 0, kept: 0 }));
const built: Record<string, number> = {}, lengths: Record<number, number> = {}, doneByPoints: Record<string, [number, number]> = {};
const acts: Record<string, number> = {}, loads: Record<number, number> = {}, linkUse: Record<string, number> = {};
let worst = 0, reshuffles = 0, tolls = 0, unspent = 0, size = 0;

for (let g = 0; g < games; g++) {
  const seat = levels.map((_, i) => (i + g) % levels.length); // rotate, so going first evens out
  const s = createGame(seat.map((i) => ({ name: `P${i}`, color: '#888', cpu: 'hard' as const })), cleanOptions({ weather }), 5000 + g);
  for (let guard = 0; s.phase !== 'over'; guard++) {
    if (guard > 3000) throw new Error(`game ${g} never ends`);
    const who = levels[seat[decider(s)]], t = performance.now(), a = play(s, who);
    let ms = performance.now() - t;
    // a slow one is timed again: the machine may have been busy with something else
    if (ms > worst) for (let i = 0; i < 2; i++) { const u = performance.now(); play(s, who); ms = Math.min(ms, performance.now() - u); }
    worst = Math.max(worst, ms);
    const key = a.t === 'gather' ? (a.from === 'deck' ? 'deck' : 'wagon') : a.t;
    acts[key] = (acts[key] ?? 0) + 1;
    if (a.t === 'gather' && a.from !== 'deck') loads[s.wagons[a.from].length] = (loads[s.wagons[a.from].length] ?? 0) + 1;
    applyMut(s, a);
    reshuffles += s.events.filter((e) => e.t === 'reshuffle').length;
    tolls += s.events.filter((e) => e.t === 'mail' && e.toll).length;
  }
  size = Math.max(size, JSON.stringify(s).length);
  days.push(s.round);
  const st = standings(s);
  winners.push(st[0].total);
  margins.push(st[0].total - st[1].total);
  places[(st[0].pid - s.first + levels.length) % levels.length]++;
  byLevel[seat[st[0].pid]].wins++;
  for (const r of st) {
    const L = byLevel[seat[r.pid]], p = s.players[r.pid];
    for (const k of PARTS) parts[k].push(r.parts[k]);
    L.totals.push(r.total);
    L.bags.push(p.bags.length);
    unspent += p.pieces;
    for (const id of network(s, p.id).links) { const l = LINK[id]; built[l.terrain] = (built[l.terrain] ?? 0) + l.length; lengths[l.length] = (lengths[l.length] ?? 0) + 1; linkUse[id] = (linkUse[id] ?? 0) + 1; }
  }
  for (const e of s.events) if (e.t === 'charter') {
    const L = byLevel[seat[e.pid]], worthIt = Math.abs(e.points) * (e.done ? 1 : 2), band = worthIt < 10 ? 'short' : worthIt < 14 ? 'middling' : 'long';
    L.kept++; L.done += Number(e.done);
    (doneByPoints[band] ??= [0, 0])[e.done ? 0 : 1]++;
  }
}

const seats = games * levels.length, sections = LINKS.reduce((n, l) => n + l.length * l.slots, 0), laid = Object.values(built).reduce((a, b) => a + b, 0);
const gathers = (acts.deck ?? 0) + (acts.wagon ?? 0);
console.log(`${games} games of ${levels.join(', ')}${weather ? ', with weather' : ''}`);
console.log(`days ${f(avg(days))} (${Math.min(...days)}-${Math.max(...days)})   winner ${f(avg(winners))} (${Math.min(...winners)}-${Math.max(...winners)})   margin ${f(avg(margins))}   wins in turn order ${places.map((n) => pct(n, games)).join(' ')}`);
console.log(`points: ${PARTS.map((k) => `${k} ${f(avg(parts[k]))}`).join('   ')}`);
levels.forEach((l, i) => { const L = byLevel[i]; console.log(`  seat ${i + 1} ${l}: wins ${L.wins}   average ${f(avg(L.totals))}   bags ${f(avg(L.bags))}   charters ${f(L.kept / games)} kept, ${pct(L.done, L.kept)} finished`); });
console.log(`charters finished: ${Object.entries(doneByPoints).map(([k, [y, n]]) => `${k} ${pct(y, y + n)} of ${y + n}`).join('   ')}`);
console.log(`turns each: ${Object.entries(acts).map(([k, v]) => `${k} ${f(v / seats)}`).join('   ')}   (gathers: deck ${pct(acts.deck ?? 0, gathers)}, wagons ${pct(acts.wagon ?? 0, gathers)}; wagon loads ${Object.entries(loads).map(([k, v]) => `${k}:${pct(v, acts.wagon)}`).join(' ')})`);
console.log(`track laid by country (share of what's laid / share of the map):`);
for (const t of [...TERRAINS, 'open']) console.log(`  ${t.padEnd(8)} ${pct(built[t] ?? 0, laid).padStart(4)} / ${pct(LINKS.filter((l) => l.terrain === t).reduce((n, l) => n + l.length * l.slots, 0), sections)}`);
console.log(`links by length: ${[1, 2, 3, 4, 5].map((n) => `${n}: ${f((lengths[n] ?? 0) / seats)} each`).join('   ')}`);
const use = LINKS.map((l) => [l.id, (linkUse[l.id] ?? 0) / games / l.slots] as const).sort((a, b) => b[1] - a[1]);
console.log(`busiest ${use.slice(0, 6).map(([k, v]) => `${k} ${f(v, 2)}`).join(', ')}\nquietest ${use.slice(-8).map(([k, v]) => `${k} ${f(v, 2)}`).join(', ')}`);
console.log(`tolls ${f(tolls / games)} a game   reshuffles ${f(reshuffles / games)} a game   pieces left ${f(unspent / seats)}   slowest decision ${f(worst)} ms   biggest state ${f(size / 1000)} kB`);
