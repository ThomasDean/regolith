// Learns the weights Hard uses to judge an unfinished hedge (WEIGHTS in src/hedgerow/engine/ai/worth.ts).
// Plays games, notes what each position looked like after each turn and what the player went on to
// score, and prints one row per position for scripts/hedgerow-fit.py to fit.
//   npx tsx --tsconfig tsconfig.app.json scripts/hedgerow-fit.ts 300 normal,easy,hard > rows.csv && python3 scripts/hedgerow-fit.py rows.csv
import { engine } from '../src/hedgerow/engine';
import { decider, turnsAhead } from '../src/hedgerow/engine/game';
import { simOf, setMeanCard, tableOf, unseenBy } from '../src/hedgerow/engine/ai/look';
import { F, features } from '../src/hedgerow/engine/ai/worth';
import type { Level } from '../src/kit/engine';

const games = Number(process.argv[2] ?? 200), levels = (process.argv[3] ?? 'normal,normal,normal').split(',') as Level[];
for (let g = 0; g < games; g++) {
  const n = 2 + (g % 3), s = engine.create(Array.from({ length: n }, (_, i) => ({ name: `P${i}`, color: '#000', cpu: levels[(i + g) % levels.length] })), { gentle: false }, 70000 + g);
  const rows: { pid: number; row: number[]; sure: number }[] = [];
  while (s.phase !== 'over') {
    const pid = decider(s), turns = turnsAhead(s);
    engine.applyMut(s, engine.cpu(s, s.players[pid].cpu!));
    // once the turn is over: what's left for this player, and how things look
    if (s.phase === 'over' || (s.active === pid && (s.choice || turnsAhead(s) === turns))) continue;
    const ahead = turns - 1;
    if (ahead < 1) continue;
    const seen = engine.view(s, pid), t = tableOf(seen, pid), sim = simOf(seen, pid, ahead);
    sim.lane = null;
    setMeanCard(t, sim, unseenBy(seen, pid));
    const sure = features(sim, t);
    rows.push({ pid, row: [ahead, ...F], sure });
  }
  for (const r of rows) {
    const mine = engine.standings(s).find((x) => x.pid === r.pid)!.total;
    console.log([...r.row, mine - r.sure].map((x) => Number(x.toFixed(4))).join(','));
  }
}
