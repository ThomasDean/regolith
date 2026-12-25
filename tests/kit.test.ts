// Every kit game against the contract shared code relies on, and through the online referee.
import { describe, expect, it } from 'vitest';
import { LEVELS, type BaseAction, type BaseState, type GameEngine, type Level } from '../src/kit/engine';
import { KIT_LABELS } from '../src/kit/labels';
import { makeReferee, type SavePatch, type Store } from '../src/kit/referee';
import type { KitRoom } from '../src/kit/protocol';
import { engine as leadlight } from '../src/leadlight/engine';
import { engine as hedgerow } from '../src/hedgerow/engine';
import { engine as causeway } from '../src/causeway/engine';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = GameEngine<any, any, any>;
const GAMES: [keyof typeof KIT_LABELS, Any][] = [['leadlight', leadlight], ['hedgerow', hedgerow], ['causeway', causeway]];
const seats = (n: number, cpu: (i: number) => Level | null) => Array.from({ length: n }, (_, i) => ({ name: `P${i + 1}`, color: '#888', cpu: cpu(i) }));

describe.each(GAMES)('%s keeps the kit contract', (id, e) => {
  it('is named for its folder, and plays the same game from the same seed', () => {
    expect(e.id).toBe(id);
    const a = e.create(seats(3, () => null), e.cleanOptions({}), 42), b = e.create(seats(3, () => null), e.cleanOptions({}), 42);
    expect(a).toEqual(b);
    expect(a).toEqual(JSON.parse(JSON.stringify(a)));
    expect(e.cleanOptions(null)).toEqual(e.cleanOptions({}));
    expect(() => e.cleanOptions({ junk: [1], map: 7, __proto__: null })).not.toThrow();
  });

  it('finishes random games at every size, with every listed move legal', () => {
    for (let n = e.minSeats; n <= e.maxSeats; n++) for (let g = 0; g < 6; g++) {
      const s = e.create(seats(n, () => null), e.cleanOptions({}), 100 * n + g) as BaseState;
      let k = g + 1, steps = 0;
      while (s.phase !== 'over') {
        const moves = e.legal(s) as BaseAction[];
        expect(moves.length).toBeGreaterThan(0);
        k = (k * 48271) % 2147483647;
        const turn = s.turn;
        if (steps % 25 === 0) for (const m of moves.slice(0, 12)) expect(() => e.applyMut(structuredClone(s), m)).not.toThrow();
        e.applyMut(s, moves[k % moves.length]);
        expect(s.turn).toBeGreaterThan(turn);
        expect(++steps).toBeLessThan(3000);
      }
      const st = e.standings(s);
      expect(st).toHaveLength(n);
      for (const r of st) expect(Object.values(r.parts).reduce((x, y) => x + y, 0)).toBe(r.total);
      expect(() => e.applyMut(s, { t: 'anything' })).toThrow();
    }
  }, 60000);

  it('plays whole CPU games at every level, quickly', () => {
    let worst = 0;
    for (const level of LEVELS) {
      const s = e.create(seats(3, () => level), e.cleanOptions({}), 7) as BaseState;
      for (let steps = 0; s.phase !== 'over'; steps++) {
        const before = JSON.stringify(s), t = performance.now();
        const a = e.cpu(s, level);
        worst = Math.max(worst, performance.now() - t);
        expect(JSON.stringify(s)).toBe(before); // thinking changes nothing
        e.applyMut(s, a);
        expect(steps).toBeLessThan(3000);
      }
    }
    expect(worst).toBeLessThan(1500);
  }, 120000);

  it('rejects nonsense with a message, and leaves the state alone', () => {
    const s = e.create(seats(2, () => null), e.cleanOptions({}), 5);
    const before = JSON.stringify(s);
    for (const a of [{ t: 'nope' }, { t: '' }, {}, { t: '__proto__' }]) {
      const c = structuredClone(s);
      expect(() => e.applyMut(c, a)).toThrow(/\S/);
    }
    expect(JSON.stringify(s)).toBe(before);
  });

  it('hides the seed from every seat, and shows the same game on a second look', () => {
    const s = e.create(seats(3, () => null), e.cleanOptions({}), 987654321);
    for (const seat of [-1, 0, 1, 2]) {
      const v = e.view(s, seat);
      expect(v.rng).toBe(0);
      expect(JSON.stringify(v)).not.toContain('987654321');
      expect(e.view(v, seat)).toEqual(v);
    }
  });

  it('ranks a forfeited seat last, and ends when one player is left', () => {
    const three = e.create(seats(3, () => null), e.cleanOptions({}), 3);
    e.forfeitMut(three, 0);
    expect(three.phase).toBe('play');
    expect(three.players[0].cpu).toBe('normal');
    expect(e.standings(three).at(-1)!.pid).toBe(0);
    const two = e.create(seats(2, () => null), e.cleanOptions({}), 3);
    e.forfeitMut(two, 1);
    expect(two.phase).toBe('over');
    expect(e.standings(two)[0].pid).toBe(0);
  });

  it('plays a whole online game from the players’ own views', async () => {
    const ref = makeReferee(e, KIT_LABELS[id]);
    const notices: string[] = [];
    const store: Store<BaseState, BaseAction> & { room: KitRoom; state: BaseState | null } = {
      room: {
        id: '00000000-0000-4000-8000-000000000001', code: 'ABC234', host: 'a', status: 'lobby', members: ['a', 'b'], settings: {}, version: 0, phase: null, round: null, decider: null, waiting: [], updated_at: '',
        seats: [{ kind: 'human', name: 'Ann', color: '#111', user: 'a' }, { kind: 'human', name: 'Bob', color: '#222', user: 'b' }, { kind: 'easy', name: 'Cy', color: '#333', user: null }],
      },
      state: null,
      async load() { return structuredClone({ room: this.room, state: this.state }); },
      async save(_r, v, p: SavePatch<BaseState, BaseAction>) {
        if (v !== this.room.version) return null;
        this.room = { ...this.room, version: v + 1, status: p.status, phase: p.phase, round: p.round, decider: p.decider, waiting: p.waiting, seats: p.seats ?? this.room.seats };
        this.state = structuredClone(p.state);
        return v + 1;
      },
      notify(n) { notices.push(n.title); },
    };
    const room = store.room.id;
    await expect(ref.handle({ op: 'start', room }, 'b', store)).rejects.toThrow(/host/);
    await expect(ref.handle({ op: 'view', room }, 'z', store)).rejects.toThrow(/not in this game/);
    await ref.handle({ op: 'start', room }, 'a', store);
    for (let i = 0; store.room.status !== 'over'; i++) {
      expect(i).toBeLessThan(3000);
      const d = store.room.decider!;
      if (d === 2) { await ref.handle({ op: 'advance', room, version: store.room.version }, 'b', store); continue; }
      const uid = 'ab'[d];
      if (i < 6) await expect(ref.handle({ op: 'act', room, action: { t: 'x' } }, 'ba'[d], store)).rejects.toThrow(/turn/);
      const { view } = await ref.handle({ op: 'view', room }, uid, store);
      // a seat can find and choose its moves from its own view alone
      const moves = e.legal(view!) as BaseAction[];
      await ref.handle({ op: 'act', room, action: i % 3 ? e.cpu(view!, 'easy') : moves[i % moves.length] }, uid, store);
    }
    expect(notices.some((x) => /your turn/.test(x))).toBe(true);
    expect(notices.at(-1)).toMatch(/game over/);
  }, 60000);
});
