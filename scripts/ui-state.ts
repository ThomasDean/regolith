// Plays a CPU game to a given generation and prints the state as JSON, with the first seat handed
// to a human at the start of their turn, for screenshots and UI checks.
// Usage: npx tsx scripts/ui-state.ts [generation] [map] [prelude,venus,colonies,turmoil] [seed]
import { createGame, applyAction } from '../src/engine/game';
import { cpuAction } from '../src/engine/ai/cpu';
import type { BoardId } from '../src/engine/board';
import type { Expansion } from '../src/engine/types';

const gen = Number(process.argv[2] ?? 6);
const board = (process.argv[3] ?? 'tharsis') as BoardId;
const expansions = Object.fromEntries((process.argv[4] ?? '').split(',').filter(Boolean).map((e) => [e, true])) as Partial<Record<Expansion, boolean>>;
let s = createGame([
  { name: 'You', color: '#e4574a', cpu: 'normal' },
  { name: 'Vesta', color: '#4a9fe4', cpu: 'normal' },
  { name: 'Ceres', color: '#5fc07a', cpu: 'normal' },
], { seed: Number(process.argv[5] ?? 42), board, expansions });
for (let i = 0; i < 6000 && s.phase !== 'over'; i++) {
  if (s.generation >= gen && s.phase === 'action' && !s.prompt && s.active === 0 && s.actionsThisTurn === 0) break;
  s = applyAction(s, cpuAction(s, 'normal'));
}
s.players[0].cpu = null;
process.stdout.write(JSON.stringify(s));
