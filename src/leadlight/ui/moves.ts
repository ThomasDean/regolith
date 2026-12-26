// Small sums the controls need, all taken from the engine's own rules.
import { apply } from '../../kit/engine';
import { engine } from '../engine';
import { countGlass, lastFiring, scoreOf } from '../engine/game';
import { GLASS, KEEP, type Colour, type Counts, type Glass, type LState } from '../engine/types';
import { PANES } from '../engine/window';

/** The fewest and most clear shards that could go into a pane this rack can pay for. */
export function clearRange(glass: Counts, pane: number, colour: Colour): [least: number, most: number] {
  const w = PANES[pane].weight;
  return [Math.max(0, w - glass[colour]), Math.min(glass.clear, w - 1)];
}

export interface BankCost {
  /** shards that will crack, and the points that costs */
  crack: number;
  points: number;
  /** the player gets to say which ones */
  choose: boolean;
}

/** What banking the fires now would cost this player. */
export function bankCost(s: LState, pid: number): BankCost {
  const p = s.players[pid], held = countGlass(p.glass), crack = Math.max(0, held - KEEP);
  return { crack, points: Math.min(crack, Math.max(0, scoreOf(p))), choose: crack > 0 && !lastFiring(s) && GLASS.filter((g) => p.glass[g]).length > 1 };
}

/** A sensible set to keep, to start from: what a decent CPU would hold on to. */
export function bestKeep(s: LState, pid: number): Glass[] {
  try {
    const at = s.choice?.kind === 'keep' ? s : apply(engine, s, { t: 'pass' });
    if (at.choice?.kind === 'keep' && at.choice.pid === pid) {
      const a = engine.cpu(at, 'normal');
      if (a.t === 'keep') return a.glass;
    }
  } catch { /* not this player's to bank yet */ }
  return [];
}
