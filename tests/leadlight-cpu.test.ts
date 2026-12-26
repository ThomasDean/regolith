// Leadlight's CPU players: three levels that are clearly apart, fair, quick and steady. The games are
// seeded, so a run always gives the same result until a rule, a number or a CPU changes.
import { describe, expect, it } from 'vitest';
import { LEVELS, type Level } from '../src/kit/engine';
import { engine } from '../src/leadlight/engine';

const start = (seats: Level[], seed: number) => engine.create(seats.map((cpu, i) => ({ name: `P${i}`, color: '#888', cpu })), engine.cleanOptions({}), seed);
type S = ReturnType<typeof start>;
function play(s: S, watch?: (s: S, level: Level) => void): S {
  for (let i = 0; s.phase !== 'over'; i++) {
    expect(i).toBeLessThan(2000);
    const level = s.players[engine.decider(s)].cpu!;
    watch?.(s, level);
    engine.applyMut(s, engine.cpu(s, level));
  }
  return s;
}
/** `up` against two of `down`, from every seat in turn: the share of games it wins (a fair share is a third), and its lead over their average. */
function match(up: Level, down: Level, games: number) {
  let wins = 0, lead = 0;
  for (let g = 0; g < games; g++) {
    const seats: Level[] = [down, down, down];
    seats[g % 3] = up;
    const order = engine.standings(play(start(seats, 100 + g))), mine = order.find((x) => x.pid === g % 3)!;
    wins += Number(order[0] === mine);
    lead += (mine.total - order.reduce((n, x) => n + (x === mine ? 0 : x.total / 2), 0)) / games;
  }
  return { share: wins / games, lead };
}

describe('three levels', () => {
  for (const [up, down, games] of [['hard', 'normal', 60], ['normal', 'easy', 120]] as const) {
    it(`has ${up} beat two of ${down}`, () => {
      const { share, lead } = match(up, down, games);
      expect(share).toBeGreaterThanOrEqual(0.45);
      expect(lead).toBeGreaterThan(4);
    }, 120000);
  }
});

describe('good company', () => {
  it('thinks for well under 150 ms, even on the hardest choice', () => {
    let slowest = 0;
    for (const n of [2, 4]) play(start(Array<Level>(n).fill('hard'), 40 + n), (s) => {
      // the best of a few tries, as the machine may be busy with something else
      let ms = Infinity;
      for (let i = 0; i < 4 && (i === 0 || ms > 60); i++) { const t = performance.now(); engine.cpu(s, 'hard'); ms = Math.min(ms, performance.now() - t); }
      slowest = Math.max(slowest, ms);
    });
    expect(slowest).toBeLessThan(150);
  }, 60000);

  it('chooses the same from its own view, without touching the game', () => {
    for (const level of LEVELS) for (const n of [2, 4]) play(start(Array<Level>(n).fill(level), 60 + n), (s) => {
      if (s.turn % 3) return;
      const before = JSON.stringify(s), a = engine.cpu(s, level);
      expect(engine.cpu(engine.view(s, engine.decider(s)), level)).toEqual(a);
      expect(JSON.stringify(s)).toBe(before);
    });
  }, 60000);
});
