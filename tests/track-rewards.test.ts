import { describe, expect, it } from 'vitest';
import { applyAction, createGame } from '../src/engine/game';
import { BOARD_IDS, params, type BoardId } from '../src/engine/board';
import type { GameState } from '../src/engine/types';
import { nextRewards, trackRewards } from '../src/ui/trackRewards';

/** Two players in the action phase, 100 M€ each. */
function ready(board: BoardId, venus = false): GameState {
  let s = createGame([{ name: 'A', color: '#000', cpu: null }, { name: 'B', color: '#000', cpu: null }], { seed: 1, board, expansions: { prelude: false, venus, colonies: false, turmoil: false } });
  while (s.phase === 'setup') s = applyAction(s, { t: 'setup', corp: 'beginner-corporation', keep: [] });
  s = structuredClone(s);
  for (const p of s.players) { p.corp = 'beginner-corporation'; p.firstActionDone = true; p.res.mc = 100; p.hand = []; }
  s.active = 0; s.actionsThisTurn = 0;
  return s;
}

describe('track rewards shown on the gauges', () => {
  it.each(BOARD_IDS)('lists every bonus on %s, inside its track', (board) => {
    const s = ready(board), all = trackRewards(s);
    expect(all.filter((r) => r.track === 'temp').map((r) => r.kind)).toEqual(params(s).temp.map((b) => b.bonus));
    expect(all.filter((r) => r.track === 'oxy').map((r) => r.kind)).toEqual(params(s).oxy.map((b) => b.bonus));
    expect(all.some((r) => r.track === 'venus')).toBe(false);
    for (const r of all) { expect(r.p).toBeGreaterThan(0); expect(r.p).toBeLessThanOrEqual(1); expect(r.got).toBe(false); }
  });

  it('counts the steps to go and moves on once a bonus is reached', () => {
    const s = ready('tharsis');
    expect(nextRewards(s).map((r) => [r.track, r.at, r.steps])).toEqual([['temp', '-24°C', 3], ['oxy', '8%', 8]]);
    s.temperature = -24;
    expect(nextRewards(s)[0]).toMatchObject({ kind: 'heatProd', at: '-20°C', steps: 2 });
    s.temperature = 8;
    expect(nextRewards(s).map((r) => r.track)).toEqual(['oxy']);
  });

  it('promises what the engine pays on the Venus track', () => {
    const raise = (from: number) => {
      const s = ready('tharsis', true); s.venus = from;
      const next = nextRewards(s).find((r) => r.track === 'venus');
      const after = applyAction(s, { t: 'sp', id: 'venus' });
      return { next, cards: after.players[0].hand.length, tr: after.players[0].tr - s.players[0].tr };
    };
    expect(raise(6)).toMatchObject({ next: { kind: 'card', steps: 1 }, cards: 1, tr: 1 });
    expect(raise(14)).toMatchObject({ next: { kind: 'tr', steps: 1 }, cards: 0, tr: 2 });
    expect(raise(10)).toMatchObject({ next: { kind: 'tr', steps: 3 }, cards: 0, tr: 1 });
  });
});
