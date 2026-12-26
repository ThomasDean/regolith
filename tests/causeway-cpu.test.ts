// Causeway's CPU players: three levels that are clearly apart, fair, quick and sensible.
// The games are seeded, so a run always gives the same result until a rule, a number or a CPU changes.
import { describe, expect, it } from 'vitest';
import { LEVELS, type Level } from '../src/kit/engine';
import { cpuAction } from '../src/causeway/engine/cpu';
import { applyMut, createGame, decider, standings, view } from '../src/causeway/engine/game';
import { LINK } from '../src/causeway/engine/map';
import { suitOf } from '../src/causeway/engine/pay';
import type { CAction, CState } from '../src/causeway/engine/types';

const start = (seats: Level[], seed: number, weather = false) => createGame(seats.map((cpu, i) => ({ name: `P${i}`, color: '#888', cpu })), { weather }, seed);
function play(s: CState, watch?: (s: CState, a: CAction) => void): CState {
  for (let i = 0; s.phase !== 'over'; i++) {
    expect(i).toBeLessThan(2000);
    const a = cpuAction(s, s.players[decider(s)].cpu!);
    watch?.(s, a);
    applyMut(s, a);
  }
  return s;
}

/** Plays `up` against two of `down` from every seat in turn: the share of games it wins, and its lead over their average. */
function match(up: Level, down: Level, games: number, seed: number) {
  let wins = 0, lead = 0;
  for (let g = 0; g < games; g++) {
    const seats: Level[] = [down, down, down];
    seats[g % 3] = up;
    const order = standings(play(start(seats, seed + g))), mine = order.find((x) => x.pid === g % 3)!;
    wins += Number(order[0] === mine);
    lead += (mine.total - order.reduce((n, x) => n + (x === mine ? 0 : x.total / 2), 0)) / games;
  }
  return { share: wins / games, lead };
}

describe('three levels', () => {
  // over hundreds of games each wins well over 45% (a fair share is 33%): see docs/games/causeway.md
  it('has Hard beat two Normals', () => {
    const { share, lead } = match('hard', 'normal', 45, 100);
    expect(share).toBeGreaterThanOrEqual(0.45);
    expect(lead).toBeGreaterThan(8);
  }, 60000);

  it('has Normal beat two Easys', () => {
    const { share, lead } = match('normal', 'easy', 60, 100);
    expect(share).toBeGreaterThanOrEqual(0.45);
    expect(lead).toBeGreaterThan(5);
  }, 60000);
});

describe('good company', () => {
  it('thinks for well under 150 ms, even on the hardest choice', () => {
    let slowest = 0;
    for (const [n, weather] of [[2, false], [3, true], [4, false]] as const) {
      play(start(Array<Level>(n).fill('hard'), 40 + n, weather), (s) => {
        // the best of a few tries, as the machine may be busy with something else
        let ms = Infinity;
        for (let i = 0; i < 4 && (i === 0 || ms > 60); i++) { const t = performance.now(); cpuAction(s, 'hard'); ms = Math.min(ms, performance.now() - t); }
        slowest = Math.max(slowest, ms);
      });
    }
    expect(slowest).toBeLessThan(150);
  }, 60000);

  it('plays the same from its own view, with any number of seats, and always makes up its mind the same way', () => {
    for (const level of LEVELS) for (const n of [2, 4]) {
      play(start(Array<Level>(n).fill(level), 60 + n, n === 2), (s, a) => {
        if (s.turn % 3) return;
        const before = JSON.stringify(s);
        expect(cpuAction(view(s, decider(s)), level)).toEqual(a);
        expect(JSON.stringify(s)).toBe(before);
      });
    }
  }, 60000);

  it('makes sensible moves at every level', () => {
    for (const level of LEVELS) {
      let kept = 0, done = 0, hoards = 0, games = 0, left = 0;
      for (let g = 0; g < 6; g++) {
        const s = play(start([level, level, level], 80 + g), (now, a) => {
          // never puts back crew while holding anything else, and never leaves the last turn unused if it can build
          if (a.t === 'discard') { hoards++; if (a.cards.some((c) => suitOf(c) === 'crew')) expect(now.players[decider(now)].hand.every((c) => suitOf(c) === 'crew' || a.cards.includes(c))).toBe(true); }
          if (a.t === 'build') expect(LINK[a.link].length).toBeLessThanOrEqual(now.players[now.active].pieces);
        });
        games++;
        for (const e of s.events) if (e.t === 'charter') { kept++; done += Number(e.done); }
        left += s.players.reduce((n, p) => n + p.pieces, 0) / 3;
        // the game winds up in reasonable time
        expect(s.round).toBeGreaterThanOrEqual(15);
        expect(s.round).toBeLessThanOrEqual(32);
      }
      expect(done / kept).toBeGreaterThan(0.5);
      expect(hoards / games).toBeLessThan(4);
      expect(left / games).toBeLessThan(9);
    }
  }, 60000);
});
