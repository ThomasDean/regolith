// Leadlight's screen: the pure helpers behind its animations and its words.
import { beforeAll, describe, expect, it } from 'vitest';
import { apply, type Level } from '../src/kit/engine';
import { engine } from '../src/leadlight/engine';
import { legal } from '../src/leadlight/engine/game';
import type { LState } from '../src/leadlight/engine/types';
import { clearRange, bestKeep, bankCost } from '../src/leadlight/ui/moves';
import { playedOut, script, type Shown } from '../src/leadlight/ui/playback';
import { missedLine, prompt, sinceLastTurn, tell } from '../src/leadlight/ui/words';

const seats = (n: number, cpu: Level | null = null) => Array.from({ length: n }, (_, i) => ({ name: ['Ana', 'Bert', 'Cleo', 'Dov'][i], color: '#888', cpu }));
const shown = (s: Shown) => ({ players: s.players.map(({ glass, window, points, passed }) => ({ glass, window, points, passed })), kilns: s.kilns, bin: s.bin, commissions: s.commissions, round: s.round });

/** Every step of nine games played with a mix of sensible and random moves. */
const STEPS: [LState, LState][] = [];
const games = (see: (before: LState, after: LState) => void) => STEPS.forEach(([a, b]) => see(a, b));
beforeAll(() => {
  for (let n = 2; n <= 4; n++) for (let g = 0; g < 3; g++) {
    let s = engine.create(seats(n), { commissions: g % 3 !== 0 }, 40 * n + g), k = g + 7;
    while (s.phase !== 'over') {
      const moves = legal(s);
      k = (k * 48271) % 2147483647;
      const next = apply(engine, s, k % 5 ? engine.cpu(s, 'normal') : moves[k % moves.length]);
      STEPS.push([s, next]);
      s = next;
    }
  }
}, 30_000);

describe('playback', () => {
  it('always ends on the real table, inside a couple of seconds', () => {
    let steps = 0;
    games((a, b) => {
      expect(shown(playedOut(a, b.events))).toEqual(shown(b));
      const { beats, ms } = script(b.events);
      expect(ms).toBeLessThan(2600);
      expect(beats.every((x, i) => i === 0 || x.at >= beats[i - 1].at)).toBe(true);
      steps++;
    });
    expect(steps).toBeGreaterThan(500);
  });

  it('leaves the state it starts from alone', () => {
    const a = engine.create(seats(3), { commissions: true }, 5), before = structuredClone(a);
    playedOut(a, apply(engine, a, legal(a)[0]).events);
    expect(a).toEqual(before);
  });
});

describe('words', () => {
  it('says something short about every move, and never leaks a gap', () => {
    games((_, b) => {
      const text = tell(b, 0);
      expect(text.length).toBeGreaterThan(8);
      expect(text.length).toBeLessThan(125); // three lines of the bar on a small phone
      expect(text).not.toMatch(/undefined|null|NaN|\.\./);
      expect(prompt(b).length).toBeLessThan(28);
    });
  });

  it('knows what a player missed since their own last move', () => {
    const wrong: string[] = [];
    let panes = 0, checked = 0;
    // what player 0 last saw, to check the log's story against
    let seen: LState | null = null;
    games((a, b) => {
      if (a.turn === 0) seen = null;
      // banking isn't told apart from being banked, so the story then starts at the move before it
      if (engine.decider(a) === 0) { if (b.events[0].k !== 'pass' && b.events[0].k !== 'crack') seen = b; return; }
      if (!seen) return;
      const m = sinceLastTurn(b, 0);
      if (!m) { wrong.push(tell(b, 0)); return; }
      for (const p of m.players) {
        const now = b.players[p.pid].window, then = seen.players[p.pid].window;
        expect(p.panes).toEqual(now.flatMap((c, i) => (c && !then[i] ? [i] : [])));
        panes += p.panes.length;
      }
      expect(missedLine(b, m)).not.toMatch(/undefined|NaN/);
      expect(missedLine(b, m).length).toBeLessThan(90);
      expect(missedLine(b, m)).not.toBe('');
      checked++;
    });
    expect(wrong).toEqual([]);
    expect(checked).toBeGreaterThan(300);
    expect(panes).toBeGreaterThan(300);
  });
});

describe('moves', () => {
  it('offers only payments the rules accept', () => {
    games((a) => {
      if (a.turn % 6) return;
      for (const m of legal(a)) {
        if (m.t !== 'glaze') continue;
        const [least, most] = clearRange(a.players[engine.decider(a)].glass, m.pane, m.colour);
        expect(m.clear).toBe(least);
        for (let clear = least; clear <= most; clear++) expect(() => apply(engine, a, { ...m, clear })).not.toThrow();
        expect(() => apply(engine, a, { ...m, clear: most + 1 })).toThrow();
      }
    });
  });

  it('says what banking will crack before it happens, and suggests a legal set to keep', () => {
    let cracked = 0;
    games((a) => {
      const pid = engine.decider(a);
      if (a.choice || a.kilns.some((k) => k.length)) return;
      const cost = bankCost(a, pid), keep = bestKeep(a, pid);
      let next = apply(engine, a, { t: 'pass' });
      if (next.choice?.kind === 'keep' && next.choice.pid === pid) {
        expect(cost.choose).toBe(true);
        expect(keep).toHaveLength(next.choice.left);
        next = apply(engine, next, { t: 'keep', glass: keep });
      } else expect(cost.choose).toBe(false);
      const e = next.events.find((x) => x.k === 'crack' && x.pid === pid);
      expect(e?.k === 'crack' ? [e.glass.length, 0 - e.points] : [0, 0]).toEqual([cost.crack, cost.points]);
      cracked += cost.crack;
    });
    expect(cracked).toBeGreaterThan(20);
  });
});
