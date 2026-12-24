// Plays a CPU game to a given generation and prints the state as JSON, with the first seat handed
// to a human at the start of their turn, for screenshots and UI checks.
// Usage: npx tsx scripts/ui-state.ts [generation] [map] [prelude,venus,colonies,turmoil] [seed] [players]
import { createGame, applyAction } from '../src/engine/game';
import { cpuAction } from '../src/engine/ai/cpu';
import type { BoardId } from '../src/engine/board';
import type { Expansion } from '../src/engine/types';

const gen = Number(process.argv[2] ?? 6);
const board = (process.argv[3] ?? 'tharsis') as BoardId;
const expansions = Object.fromEntries((process.argv[4] ?? '').split(',').filter(Boolean).map((e) => [e, true])) as Partial<Record<Expansion, boolean>>;
const seats = [['You', '#e4574a'], ['Vesta', '#4a9fe4'], ['Ceres', '#5fc07a'], ['Pallas', '#e8c547'], ['Hygiea', '#b077e0']] as const;
let s = createGame(seats.slice(0, Number(process.argv[6] ?? 3)).map(([name, color]) => ({ name, color, cpu: 'normal' as const })), { seed: Number(process.argv[5] ?? 42), board, expansions });
for (let i = 0; i < 6000 && s.phase !== 'over'; i++) {
  if (s.generation >= gen && s.phase === 'action' && !s.prompt && s.active === 0 && s.actionsThisTurn === 0) break;
  s = applyAction(s, cpuAction(s, 'normal'));
}
s.players[0].cpu = null;
process.stdout.write(JSON.stringify(s));
