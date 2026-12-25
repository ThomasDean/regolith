import { describe, expect, it } from 'vitest';
import { applyAction, applyActionMut, createGame, decider, goalPoints, GOAL_IDS, GOALS, legalSlots } from '../src/fathom/engine/game';
import { autoPay, cpuAction } from '../src/fathom/engine/cpu';
import { COLS, type FState } from '../src/fathom/engine/types';
import { freshSnapshot, GAIN_ORDER, goalGain, goalSlots, marksFor, midMove, planDive, releaseOutcome, seatOrder, snapshot, storyFor, sumGains, tablePoints } from '../src/fathom/ui/phone/story';

const seats = (n: number) => ['Tom', 'Marina', 'Coral', 'Brook', 'Pearl'].slice(0, n).map((name) => ({ name, color: '#fff', cpu: 'normal' as const }));
const free = (s: FState) => !s.prompt && s.acting === null && s.phase !== 'over';
/** every state at the start of a turn in a CPU game */
function* turns(n: number, seed: number) {
  let s = createGame(seats(n), { seed, variable: true });
  while (s.phase !== 'over') { if (free(s)) yield s; s = applyAction(s, cpuAction(s, 'normal')); }
}

describe('the dive preview', () => {
  it('counts what the engine then pays, taking every offer', () => {
    let checked = 0;
    for (const seed of [1, 2, 3, 4]) for (const s of turns(2 + (seed % 3), seed)) for (let col = 0; col < COLS; col++) {
      const pid = s.active, plan = planDive(s.players[pid], col), t = structuredClone(s), at = t.log.length;
      if (at > 330) continue; // the log is trimmed at 400
      applyActionMut(t, { t: 'dive', col });
      while (t.prompt && t.turn === s.turn) applyActionMut(t, { t: 'answer', choice: 0 });
      const story = storyFor(t.log.slice(at), null).turns[0];
      // which egg hatches first can change how many later stops find a target, so compare the kinds
      // that don't depend on the choices, and the rest within one
      for (const k of GAIN_ORDER) {
        const got = story.gains[k] ?? 0, want = plan.total[k] ?? 0;
        if (k === 'card' || k === 'fry') expect(got, `${k} seed ${seed} turn ${s.turn} col ${col}`).toBe(want);
        else expect(Math.abs(got - want), `${k} seed ${seed} turn ${s.turn} col ${col}`).toBeLessThanOrEqual(1);
      }
      checked++;
    }
    expect(checked).toBeGreaterThan(400);
  });
});

describe('the story since your turn', () => {
  it('holds one turn for everyone who has moved, with the right points', () => {
    let seen = 0;
    for (const seed of [5, 6]) {
      let snap = null, before: FState | null = null, mine = 0;
      for (const s of turns(4, seed)) {
        if (before && before.active === 0) { snap = snapshot(s, 0); mine = before.turn; }
        before = s;
        const story = storyFor(s.log, 0), ok = freshSnapshot(snap, s, 0);
        if (!ok || s.active !== 0) continue;
        const who = story.turns.map((t) => t.pid);
        expect(who.length).toBe(s.turn - mine - 1);
        expect(who).not.toContain(0);
        for (const t of story.turns) if (t.head.t === 'release') expect(s.players[t.pid].ocean[t.head.slot].fish).toContain(t.head.card);
        for (const p of [1, 2, 3]) {
          expect(Number.isFinite(tablePoints(s, p) - ok.points[p])).toBe(true);
          for (const i of marksFor(s, story, ok, p, 0).keys()) expect(i).toBeLessThan(18);
        }
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(20);
  });
  it('ignores a snapshot that is not from your last turn', () => {
    const s = createGame(seats(2), { seed: 3 });
    const snap = snapshot(s, 0);
    expect(freshSnapshot(snap, s, 0)).toBe(snap);
    expect(freshSnapshot({ ...snap, moves: 4 }, s, 0)).toBeNull();
    expect(freshSnapshot(null, s, 0)).toBeNull();
  });
  it('stays up while you are partway through your own move', () => {
    let seen = 0;
    for (const s of turns(3, 21)) {
      if (s.active !== 0 || s.turn < 6) continue;
      const before = storyFor(s.log, 0);
      for (let col = 0; col < COLS; col++) {
        const t = applyAction(s, { t: 'dive', col });
        if (t.acting !== 0) continue;
        expect(midMove(t, 0)).toBe(true);
        expect(storyFor(t.log, 0, true)).toEqual(before);
        expect(storyFor(t.log, 0).turns).toEqual([]);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(5);
  });
  it('adds up gains and puts you first', () => {
    expect(sumGains([{ gains: { card: 1 } }, { gains: { card: 2, egg: 1 } }])).toEqual({ card: 3, egg: 1 });
    expect(seatOrder(createGame(seats(4), { seed: 1 }), 2)).toEqual([2, 3, 0, 1]);
  });
});

describe('releasing and goals', () => {
  it('says what a release does to your points before you confirm it', () => {
    let checked = 0;
    for (const s of turns(3, 9)) {
      const pid = s.active, p = s.players[pid];
      for (const card of p.hand) for (const slot of legalSlots(p, card).slice(0, 2)) {
        const pay = autoPay(s, pid, card, slot);
        if (!pay || p.divers <= 0) continue;
        const out = releaseOutcome(s, pid, card, slot, pay), t = applyAction(s, { t: 'release', card, slot, pay });
        // only when nothing else has happened since (no ability went off, the turn did not end the tide)
        if (t.tide !== s.tide || t.phase === 'over' || t.log.length !== s.log.length + 1) continue;
        expect(tablePoints(t, pid) - tablePoints(s, pid)).toBe(out.points);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(20);
  });
  it('lights as many slots as a goal counts', () => {
    for (const s of turns(3, 12)) for (const p of s.players) for (const g of GOAL_IDS) {
      const lit = goalSlots(p, g).size, n = GOALS[g].metric(p);
      if (g === 'deep' || g === 'sunlit' || g === 'giants' || g === 'schools') expect(lit).toBe(n);
      if (g === 'rows') expect(lit).toBe(n * 3);
      expect(lit > 0).toBe(goalPoints(p, g) > 0);
    }
  });
  it('knows a fish that adds to the goal', () => {
    const s = createGame(seats(2), { seed: 4 });
    s.goals = ['sunlit', 'rows', 'schools'];
    s.players[0].hand = ['pinfish'];
    expect(goalGain(s, 0, 'pinfish', 0)).toBe(1);
    expect(decider(s)).toBeTypeOf('number');
  });
});
