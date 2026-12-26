import { describe, expect, it } from 'vitest';
import { apply, type Level } from '../src/kit/engine';
import { engine } from '../src/leadlight/engine';
import { COMMISSIONS, COMMISSION_IDS, DEAL, TIER_POINTS } from '../src/leadlight/engine/commissions';
import { countGlass, legal, noGlass, scoreOf, shardsInPlay, sayGlass } from '../src/leadlight/engine/game';
import {
  ALL_SHARDS, BIN_SIZE, COLOURS, EMBER, FIELD_BONUS, FIRINGS, GLASS, KEEP, PARTS, PRISM, SHARDS_EACH, SYMBOL, binFill, kilnsFor,
  type Colour, type Counts, type Glass, type LAction, type LEvent, type LState,
} from '../src/leadlight/engine/types';
import {
  CORNERS, JOINTS, JOINTS_OF, LINES, MIRROR, NEIGHBOURS, PANES, RIM, RING, fieldPoints, fields, jointKind, jointKinds, openPanes, paneAt, paneCount, paneName, preview,
} from '../src/leadlight/engine/window';

const seats = (n: number, cpu: Level | null = null) => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, color: '#000', cpu }));
const game = (n = 2, seed = 1, commissions = false) => engine.create(seats(n), { commissions }, seed);
const rack = (g: Partial<Counts>): Counts => ({ ...noGlass(), ...g });
const kinds = (s: LState) => s.events.map((e) => e.k);
const event = <K extends LEvent['k']>(s: LState, k: K) => s.events.filter((e): e is Extract<LEvent, { k: K }> => e.k === k);
const go = (s: LState, a: LAction) => apply(engine, s, a);

/**
 * A table set out by hand with player 0 to move: no commissions, an empty bin, and empty kilns
 * unless given. Racks and bin are taken from thin air, so only games played from `create` count shards.
 */
function table(o: { n?: number; kilns?: Glass[][]; bin?: Glass[]; racks?: Partial<Counts>[]; windows?: Partial<Record<number, Colour>>[]; round?: number; commissions?: string[] } = {}): LState {
  const s = game(o.n ?? 2);
  s.active = 0; s.first = 0; s.emptied = 0; s.round = o.round ?? 1;
  s.kilns = s.kilns.map((_, i) => o.kilns?.[i] ?? []);
  s.bin = o.bin ?? [];
  s.commissions = (o.commissions ?? []).map((id) => ({ id, doneBy: [] }));
  for (const p of s.players) {
    p.glass = rack(o.racks?.[p.id] ?? {});
    for (const [i, c] of Object.entries(o.windows?.[p.id] ?? {})) p.window[Number(i)] = c!;
  }
  return s;
}
const wash = (c: Colour, ...panes: number[]) => Object.fromEntries(panes.map((i) => [i, c]));

describe('the window', () => {
  it('has 19 panes weighing 40, with the rim alternating 1 and 2', () => {
    expect(PANES.map((p) => p.id)).toEqual(Array.from({ length: 19 }, (_, i) => i));
    expect(PANES[0].weight).toBe(4);
    expect(RING.every((i) => PANES[i].weight === 3)).toBe(true);
    expect(RIM.map((i) => PANES[i].weight)).toEqual([1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2]);
    expect(CORNERS).toEqual([7, 9, 11, 13, 15, 17]);
    // going round the rim, each pane touches the next
    RIM.forEach((i, k) => expect(NEIGHBOURS[i]).toContain(RIM[(k + 1) % 12]));
  });

  it('has 24 joints of three panes that all touch', () => {
    expect(JOINTS).toHaveLength(24);
    expect(new Set(JOINTS.map(String)).size).toBe(24);
    for (const [a, b, c] of JOINTS) {
      expect(NEIGHBOURS[a]).toContain(b); expect(NEIGHBOURS[b]).toContain(c); expect(NEIGHBOURS[a]).toContain(c);
    }
    expect(PANES.map((p) => JOINTS_OF[p.id].length)).toEqual([6, 6, 6, 6, 6, 6, 6, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3]);
  });

  it('agrees with itself about neighbours, mirrors, lines and names', () => {
    for (const p of PANES) {
      expect(paneAt(p.q, p.r)).toBe(p.id);
      for (const j of NEIGHBOURS[p.id]) expect(NEIGHBOURS[j]).toContain(p.id);
      const m = PANES[MIRROR[p.id]];
      expect(MIRROR[m.id]).toBe(p.id);
      expect(m.x).toBeCloseTo(-p.x); expect(m.y).toBeCloseTo(p.y);
      expect(m.weight).toBe(p.weight);
    }
    expect(LINES).toHaveLength(3);
    for (const l of LINES) { expect(l).toHaveLength(5); expect(l[2]).toBe(0); }
    expect(paneAt(3, 0)).toBe(-1);
    expect(paneName(0)).toBe('the centre');
    expect(paneName(12)).toBe('the rim pane at five o’clock');
    expect(paneName(2)).toBe('the inner pane at two o’clock');
  });
});

describe('setting out', () => {
  it.each([2, 3, 4])('fills the kilns evenly and stocks the bin for %i players', (n) => {
    const s = game(n, 5, true);
    expect(s.kilns).toHaveLength(kilnsFor(n));
    expect(s.kilns.flat()).toHaveLength(SHARDS_EACH * n);
    const sizes = s.kilns.map((k) => k.length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    expect(s.bin).toHaveLength(binFill(n));
    expect(shardsInPlay(s)).toBe(ALL_SHARDS);
    expect(kinds(s)).toEqual(['firing']);
    expect(event(s, 'firing')[0]).toMatchObject({ round: 1, first: s.first, kilns: s.kilns, bin: s.bin, refilled: false });
    expect(engine.decider(s)).toBe(s.first);
  });

  it('gives everyone but the first player a clear shard', () => {
    const s = game(4, 11);
    for (const p of s.players) expect(p.glass).toEqual(rack({ clear: p.id === s.first ? 0 : 1 }));
  });

  it('lets anyone go first', () => {
    expect(new Set(Array.from({ length: 30 }, (_, i) => game(4, i).first)).size).toBe(4);
  });

  it('deals four different commissions in a fixed mix of tiers, or none', () => {
    for (let seed = 0; seed < 20; seed++) {
      const ids = game(3, seed, true).commissions.map((c) => c.id);
      expect(new Set(ids).size).toBe(4);
      expect(ids.map((id) => COMMISSIONS[id].tier)).toEqual(DEAL);
    }
    expect(game(3, 1, false).commissions).toEqual([]);
  });

  it('takes 2 to 4 players, and has a symbol for every glass', () => {
    expect(() => game(1)).toThrow(/2 to 4/);
    expect(() => game(5)).toThrow(/2 to 4/);
    expect(new Set(GLASS.map((g) => SYMBOL[g])).size).toBe(GLASS.length);
  });
});

describe('drawing glass', () => {
  it('takes every shard of the colour and any clear, and leaves the rest where it is', () => {
    const s = go(table({ kilns: [['rose', 'amber', 'rose', 'clear'], ['moss']] }), { t: 'draw', kiln: 0, colour: 'rose' });
    expect(s.players[0].glass).toEqual(rack({ rose: 2, clear: 1 }));
    expect(s.kilns[0]).toEqual(['amber']);
    expect(s.kilns[1]).toEqual(['moss']);
    expect(s.events).toEqual([{ k: 'draw', pid: 0, kiln: 0, colour: 'rose', glass: ['rose', 'rose', 'clear'], left: 1 }]);
    expect(s.active).toBe(1);
    expect(s.turn).toBe(1);
  });

  it('allows clear on its own only when nothing else is there', () => {
    const s = table({ kilns: [['clear', 'clear'], ['moss', 'clear']] });
    expect(() => go(s, { t: 'draw', kiln: 1, colour: 'clear' })).toThrow(/comes along with a colour/);
    expect(go(s, { t: 'draw', kiln: 0, colour: 'clear' }).players[0].glass.clear).toBe(2);
    expect(legal(s).filter((a) => a.t === 'draw')).toEqual([{ t: 'draw', kiln: 0, colour: 'clear' }, { t: 'draw', kiln: 1, colour: 'moss' }]);
  });

  it('pays an offcut of your choice for emptying a kiln', () => {
    const s = go(table({ kilns: [['rose', 'clear'], ['moss']], bin: ['amber', 'violet', 'amber'] }), { t: 'draw', kiln: 0, colour: 'rose' });
    expect(s.choice).toEqual({ kind: 'offcut', pid: 0, left: 1 });
    expect(engine.decider(s)).toBe(0);
    expect(legal(s)).toEqual([{ t: 'offcut', glass: 'amber' }, { t: 'offcut', glass: 'violet' }]);
    expect(() => go(s, { t: 'draw', kiln: 1, colour: 'moss' })).toThrow(/First take a shard/);
    expect(() => go(s, { t: 'offcut', glass: 'cobalt' })).toThrow(/isn’t in the offcuts bin/);
    const t = go(s, { t: 'offcut', glass: 'violet' });
    expect(t.players[0].glass).toEqual(rack({ rose: 1, clear: 1, violet: 1 }));
    expect(t.bin).toEqual(['amber', 'amber']);
    expect(t.events).toEqual([{ k: 'offcut', pid: 0, glass: 'violet', at: 1, auto: false }]);
    expect(t.choice).toBeNull();
    expect(t.active).toBe(1);
  });

  it('takes the offcut by itself when all the shards are alike, and goes without when there are none', () => {
    const s = go(table({ kilns: [['rose'], ['moss']], bin: ['amber', 'amber'] }), { t: 'draw', kiln: 0, colour: 'rose' });
    expect(kinds(s)).toEqual(['draw', 'offcut']);
    expect(event(s, 'offcut')[0].auto).toBe(true);
    expect(s.players[0].glass).toEqual(rack({ rose: 1, amber: 1 }));
    expect(s.active).toBe(1);
    expect(kinds(go(table({ kilns: [['rose'], ['moss']] }), { t: 'draw', kiln: 0, colour: 'rose' }))).toEqual(['draw']);
  });

  it('refuses what isn’t there, in plain words', () => {
    const s = table({ kilns: [['rose', 'amber']] });
    expect(() => go(s, { t: 'draw', kiln: 1, colour: 'rose' })).toThrow('That kiln is empty');
    expect(() => go(s, { t: 'draw', kiln: 0, colour: 'moss' })).toThrow(/no moss glass/);
    expect(() => go(s, { t: 'draw', kiln: 4, colour: 'rose' })).toThrow(/Pick one of the kilns/); // two players light four
    expect(() => go(s, { t: 'draw', kiln: 0.5, colour: 'rose' })).toThrow(/Pick one of the kilns/);
    expect(() => go(s, { t: 'draw', kiln: 0, colour: '__proto__' as Glass })).toThrow(/Pick a colour/);
    expect(() => go(table({ racks: [{ rose: 1 }] }), { t: 'draw', kiln: 0, colour: 'rose' })).toThrow(/kilns are empty/);
  });
});

describe('glazing', () => {
  const lit: Glass[][] = [['moss', 'amber']]; // something in a kiln, so nobody passes

  it('pays the weight, scores it, and sends the shards to spent glass', () => {
    const before = table({ kilns: lit, racks: [{ rose: 4 }] });
    const s = go(before, { t: 'glaze', pane: 1, colour: 'rose', clear: 0 });
    expect(s.players[0].window[1]).toBe('rose');
    expect(s.players[0].glass).toEqual(rack({ rose: 1 }));
    expect(s.spent.rose).toBe(before.spent.rose + 3);
    expect(s.players[0].points.panes).toBe(3);
    expect(s.events).toEqual([{ k: 'glaze', pid: 0, pane: 1, colour: 'rose', paid: ['rose', 'rose', 'rose'], points: 3, finish: 0 }]);
    expect(s.active).toBe(1);
  });

  it('lets clear pay for any of it but the last shard', () => {
    const s = table({ kilns: lit, racks: [{ rose: 2, clear: 3 }] });
    expect(go(s, { t: 'glaze', pane: 1, colour: 'rose', clear: 1 }).players[0].glass).toEqual(rack({ clear: 2 }));
    expect(go(s, { t: 'glaze', pane: 1, colour: 'rose', clear: 2 }).players[0].glass).toEqual(rack({ rose: 1, clear: 1 }));
    expect(() => go(s, { t: 'glaze', pane: 1, colour: 'rose', clear: 3 })).toThrow(/At least 1 of the shards must be rose/);
    expect(() => go(s, { t: 'glaze', pane: 1, colour: 'rose', clear: 0 })).toThrow(/only 2 rose: use more clear/);
    expect(() => go(s, { t: 'glaze', pane: 1, colour: 'rose', clear: -1 })).toThrow(/how many clear/);
    expect(() => go(s, { t: 'glaze', pane: 7, colour: 'moss', clear: 0 })).toThrow(/at least 1 moss/);
    // the listed payment spends as little clear as it can
    expect(legal(s)).toContainEqual({ t: 'glaze', pane: 1, colour: 'rose', clear: 1 });
    expect(legal(s).filter((a) => a.t === 'glaze' && a.pane === 1)).toHaveLength(1);
  });

  it('can start anywhere, then must touch glazed glass', () => {
    const s = table({ kilns: lit, racks: [{ rose: 9 }, {}] });
    expect(openPanes(s.players[0].window)).toHaveLength(19);
    s.players[0].window[7] = 'moss';
    expect(openPanes(s.players[0].window)).toEqual([1, 8, 18]);
    expect(() => go(s, { t: 'glaze', pane: 13, colour: 'rose', clear: 0 })).toThrow(/must touch/);
    expect(() => go(s, { t: 'glaze', pane: 7, colour: 'rose', clear: 0 })).toThrow(/already glazed/);
    expect(() => go(s, { t: 'glaze', pane: 19, colour: 'rose', clear: 0 })).toThrow(/Pick a pane/);
    expect(() => go(s, { t: 'glaze', pane: 1, colour: 'clear' as Colour, clear: 0 })).toThrow(/five colours/);
  });

  it('says what is missing when a pane is too heavy', () => {
    const s = table({ kilns: lit, racks: [{ rose: 1, clear: 1 }] });
    expect(() => go(s, { t: 'glaze', pane: 0, colour: 'rose', clear: 1 })).toThrow('That pane takes 4 shards; you have 1 rose and 1 clear');
    expect(preview(s, 0, 0, 'rose')).toMatchObject({ ok: false, short: 2, cost: { colour: 1, clear: 1 } });
  });

  it('makes an ember of three alike, a prism of three different, and nothing of two and one', () => {
    const joint = JOINTS.findIndex((j) => String(j) === '1,7,8');
    const three = (a: Colour, b: Colour, c: Colour) => go(table({ kilns: lit, racks: [{ [c]: 2 }], windows: [{ 1: a, 7: b }] }), { t: 'glaze', pane: 8, colour: c, clear: 0 });
    const ember = three('rose', 'rose', 'rose'), prism = three('rose', 'moss', 'cobalt'), dull = three('rose', 'moss', 'moss');
    expect(event(ember, 'joint')).toEqual([{ k: 'joint', pid: 0, joint, pane: 8, kind: 'ember', points: EMBER }]);
    expect(ember.players[0].points).toMatchObject({ embers: EMBER, prisms: 0, panes: 2 });
    expect(event(prism, 'joint')).toEqual([{ k: 'joint', pid: 0, joint, pane: 8, kind: 'prism', points: PRISM }]);
    expect(prism.players[0].points).toMatchObject({ embers: 0, prisms: PRISM });
    expect(event(dull, 'joint')).toEqual([{ k: 'joint', pid: 0, joint, pane: 8, kind: 'dull', points: 0 }]);
    expect(dull.players[0].points).toMatchObject({ embers: 0, prisms: 0 });
    expect(kinds(dull)).not.toContain('offcut'); // the bin was empty
  });

  it('scores every joint one pane completes', () => {
    // the centre closes six joints between ring panes: 2 embers, 2 dull, 2 prisms here
    const s = go(table({ kilns: lit, racks: [{ rose: 4 }], windows: [{ 1: 'rose', 2: 'rose', 3: 'rose', 4: 'moss', 5: 'amber', 6: 'cobalt' }] }), { t: 'glaze', pane: 0, colour: 'rose', clear: 0 });
    const by = (k: string) => event(s, 'joint').filter((e) => e.kind === k).length;
    expect([by('ember'), by('prism'), by('dull')]).toEqual([2, 2, 2]);
    expect(s.players[0].points).toMatchObject({ panes: 4, embers: 2 * EMBER, prisms: 2 * PRISM });
  });

  describe('dull joints and the offcuts bin', () => {
    const two = (bin: Glass[]) => table({ kilns: lit, bin, racks: [{ moss: 3 }], windows: [{ 0: 'rose', 2: 'moss', 6: 'moss', 7: 'cobalt' }] });
    // pane 1 closes 0-1-2 and 0-1-6, both two moss and a rose: two dull joints
    const lay: LAction = { t: 'glaze', pane: 1, colour: 'moss', clear: 0 };

    it('asks for each shard while there’s a choice', () => {
      let s = go(two(['amber', 'violet', 'cobalt']), lay);
      expect(event(s, 'joint').map((e) => e.kind)).toEqual(['dull', 'dull']);
      expect(s.choice).toEqual({ kind: 'offcut', pid: 0, left: 2 });
      expect(preview(two(['amber', 'violet', 'cobalt']), 0, 1, 'moss').offcuts).toBe(2);
      s = go(s, { t: 'offcut', glass: 'cobalt' });
      expect(s.choice).toEqual({ kind: 'offcut', pid: 0, left: 1 });
      s = go(s, { t: 'offcut', glass: 'amber' });
      expect(s.choice).toBeNull();
      expect(s.bin).toEqual(['violet']);
      expect(s.players[0].glass).toEqual(rack({ amber: 1, cobalt: 1 }));
      expect(s.active).toBe(1);
    });

    it('takes them all when there are no more than it is owed', () => {
      const s = go(two(['amber', 'violet']), lay);
      expect(event(s, 'offcut').map((e) => [e.glass, e.auto])).toEqual([['amber', true], ['violet', true]]);
      expect(s.choice).toBeNull();
      expect(s.bin).toEqual([]);
      expect(go(two(['amber']), lay).players[0].glass.amber).toBe(1);
    });

    it('stops asking once what’s left is all alike', () => {
      const s = go(go(two(['amber', 'violet', 'violet']), lay), { t: 'offcut', glass: 'amber' });
      expect(event(s, 'offcut').map((e) => e.auto)).toEqual([false, true]);
      expect(s.players[0].glass).toEqual(rack({ amber: 1, violet: 1 }));
      expect(s.choice).toBeNull();
    });
  });

  it('counts one more point for each pane beyond the twelfth', () => {
    const w = Object.fromEntries([7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map((i, k) => [i, COLOURS[k % 5]]));
    let s = table({ kilns: lit, racks: [{ rose: 9 }], windows: [w] });
    s = go(s, { t: 'glaze', pane: 18, colour: 'rose', clear: 0 }); // the 12th
    expect(s.players[0].points.finish).toBe(0);
    s.active = 0;
    s = go(s, { t: 'glaze', pane: 1, colour: 'rose', clear: 0 }); // the 13th
    expect(s.players[0].points.finish).toBe(1);
    expect(event(s, 'glaze')[0].finish).toBe(1);
  });
});

describe('fields', () => {
  it('score a point a pane from three touching panes of a colour up, and only the largest', () => {
    let s = table({ kilns: [['moss', 'amber']], racks: [{ rose: 9 }], windows: [wash('rose', 7, 8)] });
    expect(fields(s.players[0].window)).toEqual([]);
    s = go(s, { t: 'glaze', pane: 9, colour: 'rose', clear: 0 });
    expect(s.players[0].points.fields).toBe(3);
    expect(event(s, 'field')).toEqual([{ k: 'field', pid: 0, colour: 'rose', panes: [7, 8, 9], points: 3 }]);
    s.active = 0;
    s = go(s, { t: 'glaze', pane: 10, colour: 'rose', clear: 0 });
    expect(event(s, 'field')).toEqual([{ k: 'field', pid: 0, colour: 'rose', panes: [7, 8, 9, 10], points: 1 }]);
    expect(s.players[0].points.fields).toBe(4);
    // a second, smaller group adds nothing
    s.players[0].window = s.players[0].window.map((c, i) => c ?? (i === 14 || i === 15 ? 'rose' : i === 13 ? 'moss' : i === 12 ? 'moss' : i === 11 ? 'moss' : null));
    s.active = 0;
    s = go(s, { t: 'glaze', pane: 16, colour: 'rose', clear: 0 });
    expect(kinds(s)).not.toContain('field');
    expect(s.players[0].points.fields).toBe(4);
  });

  it('jump when a pane joins two groups', () => {
    const s = go(table({ kilns: [['moss', 'amber']], racks: [{ rose: 1 }], windows: [wash('rose', 7, 8, 10, 11)] }), { t: 'glaze', pane: 9, colour: 'rose', clear: 0 });
    expect(event(s, 'field')[0]).toMatchObject({ panes: [7, 8, 9, 10, 11], points: 5 });
  });

  it('bring a bonus once, for four colours', () => {
    const w = { ...wash('amber', 7, 8, 9), ...wash('moss', 10, 11, 12), ...wash('violet', 13, 14, 15), ...wash('rose', 16, 17), ...wash('cobalt', 1, 2) };
    const before = table({ kilns: [['moss', 'amber']], racks: [{ rose: 2, cobalt: 4 }], windows: [w] });
    let s = go(before, { t: 'glaze', pane: 18, colour: 'rose', clear: 0 });
    expect(event(s, 'fourFields')).toEqual([{ k: 'fourFields', pid: 0, colours: ['amber', 'rose', 'moss', 'violet'], points: FIELD_BONUS }]);
    expect(event(s, 'field')[0].points).toBe(3);
    expect(preview(before, 0, 18, 'rose')).toMatchObject({ fourFields: FIELD_BONUS, points: { fields: 3 + FIELD_BONUS } });
    const had = s.players[0].points.fields;
    s.active = 0;
    s = go(s, { t: 'glaze', pane: 0, colour: 'cobalt', clear: 0 }); // a fifth field: its panes only
    expect(kinds(s)).not.toContain('fourFields');
    expect(s.players[0].points.fields - had).toBe(3);
    expect(fieldPoints(s.players[0].window)).toBe(15 + FIELD_BONUS);
  });
});

describe('commissions', () => {
  it('are sixteen, named and worded apart, with points by tier', () => {
    expect(COMMISSION_IDS).toHaveLength(16);
    const all = COMMISSION_IDS.map((id) => COMMISSIONS[id]);
    expect(new Set(all.map((c) => c.name)).size).toBe(16);
    expect(new Set(all.map((c) => c.text)).size).toBe(16);
    for (const c of all) { expect(c.points).toEqual(TIER_POINTS[c.tier]); expect(c.name).toMatch(/^The .+’s? /); }
  });

  // for each: a window that just meets it, and a pane whose loss undoes it
  const R: Colour = 'rose', M: Colour = 'moss', A: Colour = 'amber', C: Colour = 'cobalt', V: Colour = 'violet';
  const rim = (...cs: Colour[]) => Object.fromEntries(cs.map((c, i) => [7 + i, c]));
  const cases: Record<string, [Partial<Record<number, Colour>>, number]> = {
    ladder: [wash(R, 7, 1, 0, 4, 13), 13],
    dial: [wash(R, 7, 10, 13, 16), 10],
    awning: [rim(R, R, M, M, A, A, C, C), 7],
    corners: [wash(R, ...CORNERS), 9],
    arch: [wash(R, 16, 17, 18, 7, 8, 9, 10, 11), 7], // across twelve o'clock
    scales: [{ ...rim(R, R), 1: R, 18: R, 9: M, 2: A, 10: C }, 18],
    lantern: [wash(R, 0, ...RING), 0],
    sampler: [rim(R, R, M, M, A, A, C, C, V, V), 16],
    forge: [wash(R, 0, 1, 2, 3, 4, 5), 5],
    river: [wash(R, 7, 8, 9, 10, 11, 12), 9],
    almanac: [{ 0: R, 1: M, 2: A, 3: M, 4: A, 5: M, 6: A, 7: C, 18: V }, 18],
    wheel: [wash(R, ...RIM), 12],
    hive: [wash(R, 0, 1, 3, 5, 7, 9, 13, 15), 0],
    twins: [{ ...rim(R, M, A, C), 6: V, 18: M, 17: A, 16: C, 2: V }, 2],
    ribbon: [{ 17: R, 18: M, 7: A, 8: C, 9: V }, 7],
    candle: [wash(R, 0, 1, 2, 3), 0],
  };
  it.each(COMMISSION_IDS)('%s is met exactly when its text says', (id) => {
    const [win, key] = cases[id], w = PANES.map((p) => win[p.id] ?? null), c = COMMISSIONS[id];
    expect(c.check(w)).toBe(true);
    expect(c.progress(w)).toBe(c.need);
    w[key] = null;
    expect(c.check(w)).toBe(false);
    expect(c.progress(w)).toBeLessThan(c.need);
    expect(c.check(PANES.map(() => null))).toBe(false);
  });

  it('colours matter where they should', () => {
    const w = PANES.map((p) => (p.zone === 'rim' ? COLOURS[p.id % 2] : null));
    expect(COMMISSIONS.ribbon.check(w)).toBe(false);
    expect(COMMISSIONS.awning.check(w)).toBe(false);
    expect(COMMISSIONS.wheel.check(w)).toBe(true);
    expect(COMMISSIONS.candle.check(PANES.map((p) => (p.id === 0 ? M : R)))).toBe(false);
    // the five panes on the mirror line are nobody's twins
    expect(COMMISSIONS.twins.progress(PANES.map((p) => (p.x === 0 ? R : null)))).toBe(0);
  });

  it('pay the first player more, the rest less, and each only once', () => {
    const near = wash('rose', 7, 1, 0, 4), last: LAction = { t: 'glaze', pane: 13, colour: 'moss', clear: 0 };
    let s = table({ n: 3, kilns: [['moss', 'amber']], racks: [{ moss: 3 }, { moss: 3 }, {}], windows: [near, near], commissions: ['wheel', 'ladder'] });
    expect(preview(s, 0, 13, 'moss').commissions).toEqual([{ slot: 1, id: 'ladder', first: true, points: TIER_POINTS.modest[0] }]);
    s = go(s, last);
    expect(event(s, 'commission')).toEqual([{ k: 'commission', pid: 0, slot: 1, id: 'ladder', first: true, points: TIER_POINTS.modest[0] }]);
    s = go(s, last);
    expect(event(s, 'commission')).toMatchObject([{ pid: 1, first: false, points: TIER_POINTS.modest[1] }]);
    expect(s.commissions[1].doneBy).toEqual([0, 1]);
    expect(s.players.map((p) => p.points.commissions)).toEqual([TIER_POINTS.modest[0], TIER_POINTS.modest[1], 0]);
    s.active = 0;
    s = go(s, { t: 'glaze', pane: 14, colour: 'moss', clear: 0 });
    expect(kinds(s)).not.toContain('commission');
  });

  it('can be met two at a time', () => {
    const s = go(table({ kilns: [['moss', 'amber']], racks: [{ rose: 1 }], windows: [wash('rose', 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18)], commissions: ['corners', 'wheel'] }), { t: 'glaze', pane: 17, colour: 'rose', clear: 0 });
    expect(event(s, 'commission').map((e) => e.id)).toEqual(['corners', 'wheel']);
    expect(s.players[0].points.commissions).toBe(TIER_POINTS.modest[0] + TIER_POINTS.grand[0]);
  });
});

describe('banking the fires', () => {
  it('waits until every kiln is empty', () => {
    const s = table({ kilns: [['rose']], racks: [{ moss: 1 }] });
    expect(() => go(s, { t: 'pass' })).toThrow(/glass in the kilns/);
    expect(legal(s)).not.toContainEqual({ t: 'pass' });
  });

  it('puts a player out while the others carry on', () => {
    let s = table({ n: 3, racks: [{ rose: 1 }, { moss: 3 }, { amber: 1 }] });
    s = go(s, { t: 'pass' });
    expect(s.players[0].passed).toBe(true);
    expect(s.active).toBe(1);
    s = go(s, { t: 'glaze', pane: 7, colour: 'moss', clear: 0 });
    s = go(s, { t: 'glaze', pane: 7, colour: 'amber', clear: 0 });
    // player 0 is skipped; player 2 has nothing left, and is passed for when their turn comes
    expect(event(s, 'pass')).toEqual([]);
    expect(s.active).toBe(1);
    s = go(s, { t: 'pass' });
    expect(event(s, 'pass')).toEqual([{ k: 'pass', pid: 1, auto: false }, { k: 'pass', pid: 2, auto: true }]);
    expect(s.round).toBe(2);
  });

  it('is done for a player who can’t do anything', () => {
    const s = go(table({ kilns: [['rose', 'rose']], racks: [{}, {}] }), { t: 'draw', kiln: 0, colour: 'rose' });
    expect(event(s, 'pass')).toEqual([{ k: 'pass', pid: 1, auto: true }]);
    expect(s.active).toBe(0); // they still have two rose to glaze with
    expect(s.round).toBe(1);
  });

  it('lets a player keep four shards of their choice and cracks the rest, a point each', () => {
    let s = table({ racks: [{ rose: 3, moss: 2, clear: 1 }, { amber: 1 }] });
    s.players[0].points.panes = 10;
    s = go(s, { t: 'pass' });
    expect(s.choice).toEqual({ kind: 'keep', pid: 0, left: KEEP });
    expect(engine.decider(s)).toBe(0);
    expect(() => go(s, { t: 'keep', glass: ['rose'] })).toThrow(/exactly 4 shards/);
    expect(() => go(s, { t: 'keep', glass: ['moss', 'moss', 'moss', 'rose'] })).toThrow(/don’t have all/);
    expect(() => go(s, { t: 'keep', glass: ['moss', 'moss', 'moss', 'nope'] as Glass[] })).toThrow(/exactly 4/);
    expect(() => go(s, { t: 'glaze', pane: 0, colour: 'rose', clear: 0 })).toThrow(/First choose the 4/);
    // 3 rose, 2 moss, 1 clear: every different set of four once
    const sets = legal(s);
    expect(sets).toHaveLength(5);
    expect(new Set(sets.map((a) => JSON.stringify(a))).size).toBe(5);
    const spent = countGlass(s.spent);
    s = go(s, { t: 'keep', glass: ['clear', 'rose', 'rose', 'rose'] });
    expect(s.players[0].glass).toEqual(rack({ rose: 3, clear: 1 }));
    expect(s.players[0].points.cracks).toBe(-2);
    expect(event(s, 'crack')).toEqual([{ k: 'crack', pid: 0, glass: ['moss', 'moss'], points: -2 }]);
    expect(countGlass(s.spent)).toBe(spent + 2);
    expect(s.active).toBe(1);
  });

  it('doesn’t ask when the extras are all alike, nor take a score below zero', () => {
    const s = table({ racks: [{ rose: 7 }, { amber: 1 }] });
    s.players[0].points.panes = 1;
    const t = go(s, { t: 'pass' });
    expect(t.choice).toBeNull();
    expect(t.players[0].glass).toEqual(rack({ rose: 4 }));
    expect(t.players[0].points.cracks).toBe(-1);
    expect(scoreOf(t.players[0])).toBe(0);
  });

  it('doesn’t ask in the last firing, when nothing kept will be used', () => {
    const t = go(table({ round: FIRINGS, racks: [{ rose: 3, moss: 3 }, { amber: 1 }] }), { t: 'pass' });
    expect(t.choice).toBeNull();
    expect(countGlass(t.players[0].glass)).toBe(KEEP);
  });

  it('refuses answers to questions nobody asked', () => {
    const s = table({ racks: [{}, {}] });
    expect(() => go(s, { t: 'keep', glass: [] })).toThrow(/don’t need to give up/);
    expect(() => go(s, { t: 'offcut', glass: 'rose' })).toThrow(/nothing to take/);
  });
});

describe('from firing to firing', () => {
  it('starts with the player who emptied the last kiln', () => {
    let s = table({ n: 3, kilns: [['rose'], ['moss']] });
    s.first = 0;
    s = go(s, { t: 'draw', kiln: 0, colour: 'rose' });
    s = go(s, { t: 'draw', kiln: 1, colour: 'moss' });
    expect(s.emptied).toBe(1);
    while (s.round === 1) s = go(s, { t: 'pass' });
    expect(s.first).toBe(1);
    expect(s.active).toBe(1);
    expect(s.emptied).toBeNull();
    expect(s.players.some((p) => p.passed)).toBe(false);
    expect(event(s, 'firing')[0]).toMatchObject({ round: 2, first: 1 });
  });

  it('tops the bin up, never past its size', () => {
    const s = go(table({ n: 2, bin: ['rose', 'rose', 'moss', 'moss', 'amber'], racks: [{ rose: 1 }] }), { t: 'pass' });
    expect(s.round).toBe(2);
    expect(s.bin).toHaveLength(BIN_SIZE);
    expect(event(s, 'firing')[0].bin).toEqual(s.bin.slice(5));
  });

  it('refills the bag from spent glass when it runs short, and makes do when there’s none', () => {
    const s = table({ racks: [{ rose: 1 }] });
    s.bag = rack({ amber: 4 });
    s.spent = rack({ moss: 30 });
    const t = go(s, { t: 'pass' });
    expect(t.kilns.flat().filter((g) => g === 'amber')).toHaveLength(4);
    expect(t.kilns.flat().filter((g) => g === 'moss')).toHaveLength(SHARDS_EACH * 2 - 4);
    expect(event(t, 'firing')[0].refilled).toBe(true);
    expect(t.spent).toEqual(noGlass());
    s.spent = noGlass();
    const u = go(s, { t: 'pass' });
    expect(u.kilns.flat()).toEqual(['amber', 'amber', 'amber', 'amber']);
    expect(u.bin).toEqual([]);
    expect(u.phase).toBe('play');
  });

  it('ends after the fifth firing', () => {
    const s = go(table({ round: FIRINGS, racks: [{ rose: 1 }] }), { t: 'pass' });
    expect(s.phase).toBe('over');
    expect(s.events.at(-1)).toMatchObject({ k: 'end' });
    expect(legal(s)).toEqual([]);
    expect(() => go(s, { t: 'pass' })).toThrow(/over/);
  });

  it('ends early, with the firing, when someone finishes their window', () => {
    const full = Object.fromEntries(PANES.slice(0, 18).map((p) => [p.id, COLOURS[p.id % 5]]));
    let s = table({ n: 3, kilns: [['rose', 'moss', 'amber']], racks: [{ rose: 2 }, {}, {}], windows: [full] });
    s = go(s, { t: 'glaze', pane: 18, colour: 'rose', clear: 0 });
    expect(event(s, 'finished')).toEqual([{ k: 'finished', pid: 0 }]);
    expect(s.phase).toBe('play');
    s = go(s, { t: 'draw', kiln: 0, colour: 'rose' });
    s = go(s, { t: 'draw', kiln: 0, colour: 'moss' });
    // the finished player is passed for, though there's still glass in the kiln
    expect(s.kilns[0]).toEqual(['amber']);
    expect(event(s, 'pass')).toEqual([{ k: 'pass', pid: 0, auto: true }]);
    expect(s.active).toBe(1);
    s = go(s, { t: 'draw', kiln: 0, colour: 'amber' });
    while (s.phase !== 'over') s = go(s, { t: 'pass' });
    expect(s.round).toBe(1);
  });
});

describe('standings', () => {
  it('rank by points, then fewer shards, then turn order; forfeited seats last', () => {
    const s = table({ n: 4, racks: [{ rose: 2 }, { rose: 1 }, { moss: 1 }, {}] });
    s.first = 2;
    s.players.forEach((p) => { p.points.panes = 20; });
    expect(engine.standings(s).map((x) => x.pid)).toEqual([3, 2, 1, 0]);
    s.players[0].points.embers = 1;
    expect(engine.standings(s)[0]).toMatchObject({ pid: 0, total: 21 });
    engine.forfeitMut(s, 0);
    expect(engine.standings(s).at(-1)!.pid).toBe(0);
    expect(s.phase).toBe('play');
    expect(s.events).toEqual([]);
  });

  it('are final when a forfeit leaves one player', () => {
    const s = game(2, 4);
    engine.forfeitMut(s, 0);
    expect(s).toMatchObject({ phase: 'over', endedBy: 'forfeit' });
    expect(s.events).toEqual([{ k: 'end', order: [1, 0] }]);
  });
});

describe('what players may see', () => {
  it('hides only the seed', () => {
    const s = game(3, 424242, true);
    const v = engine.view(s, 1);
    expect(v).toEqual({ ...s, rng: 0 });
    v.players[0].glass.rose = 99;
    expect(s.players[0].glass.rose).toBe(0);
  });

  it('counts a new firing as news, and nothing else', () => {
    const s = table({ kilns: [['rose', 'moss']], bin: ['amber', 'violet'], racks: [{ amber: 3 }, { amber: 1 }] });
    expect(engine.reveals(s, go(s, { t: 'draw', kiln: 0, colour: 'rose' }))).toBe(false);
    const end = table({ racks: [{ rose: 1 }] });
    expect(engine.reveals(end, go(end, { t: 'pass' }))).toBe(true);
  });
});

describe('previews', () => {
  it('match what glazing then does, across whole games', () => {
    for (let g = 0; g < 6; g++) {
      let s = game(2 + (g % 3), 60 + g, true), k = g + 1, seen = 0;
      while (s.phase !== 'over') {
        const moves = legal(s);
        k = (k * 48271) % 2147483647;
        const a = moves.filter((m) => m.t === 'glaze')[k % 3] ?? moves[k % moves.length];
        const pid = engine.decider(s), before = s;
        s = go(s, a);
        if (a.t !== 'glaze') continue;
        seen++;
        const pre = preview(before, pid, a.pane, a.colour), p = s.players[pid], cracked = event(s, 'crack').filter((e) => e.pid === pid).reduce((n, e) => n + e.points, 0);
        expect(pre).toMatchObject({ ok: true, why: null, short: 0, cost: { clear: a.clear } });
        expect(scoreOf(p) - scoreOf(before.players[pid]) - cracked).toBe(pre.points.total);
        expect(event(s, 'joint').map(({ joint, kind, points }) => ({ joint, kind, points }))).toEqual(pre.joints);
        expect(event(s, 'commission').map(({ slot, id, first, points }) => ({ slot, id, first, points }))).toEqual(pre.commissions);
      }
      expect(seen).toBeGreaterThan(10);
    }
  });
});

describe('whole games', () => {
  /** what must hold after every move */
  function check(s: LState) {
    expect(shardsInPlay(s)).toBe(ALL_SHARDS);
    expect(s.bin.length).toBeLessThanOrEqual(BIN_SIZE);
    for (const g of [s.bag, s.spent, ...s.players.map((p) => p.glass)]) for (const k of GLASS) expect(g[k]).toBeGreaterThanOrEqual(0);
    for (const p of s.players) {
      const w = p.window, made = jointKinds(w);
      expect(p.points.panes).toBe(PANES.reduce((n, x) => n + (w[x.id] ? x.weight : 0), 0));
      expect(p.points.embers).toBe(EMBER * made.filter((x) => x === 'ember').length);
      expect(p.points.prisms).toBe(PRISM * made.filter((x) => x === 'prism').length);
      expect(p.points.fields).toBe(fieldPoints(w));
      expect(p.points.finish).toBe(Math.max(0, paneCount(w) - 12));
      expect(p.points.commissions).toBe(s.commissions.reduce((n, c) => n + (c.doneBy.includes(p.id) ? COMMISSIONS[c.id].points[c.doneBy[0] === p.id ? 0 : 1] : 0), 0));
      expect(scoreOf(p)).toBeGreaterThanOrEqual(0);
      for (const c of s.commissions) expect(COMMISSIONS[c.id].check(w)).toBe(c.doneBy.includes(p.id));
    }
    expect(s).toEqual(JSON.parse(JSON.stringify(s)));
  }

  it('lose no shard and miscount no point in random play', () => {
    for (const n of [2, 3, 4]) for (let g = 0; g < 8; g++) {
      const s = game(n, 1000 * n + g, g % 4 !== 0);
      let k = g + 1;
      check(s);
      while (s.phase !== 'over') {
        const moves = legal(s);
        expect(moves.length).toBeGreaterThan(0);
        k = (k * 48271) % 2147483647;
        const turn = s.turn, a = moves[k % moves.length];
        engine.applyMut(s, a);
        expect(s.turn).toBe(turn + 1);
        expect(s.events.length).toBeGreaterThan(0);
        check(s);
      }
      expect(s.round).toBeLessThanOrEqual(FIRINGS);
      expect(JSON.stringify(s).length).toBeLessThan(60000);
      for (const p of s.players) expect(countGlass(p.glass)).toBeLessThanOrEqual(KEEP);
    }
  }, 60000);

  it('are played to the end by the CPU at every level, legally and the same way each time', () => {
    for (const level of ['easy', 'normal', 'hard'] as Level[]) {
      const s = engine.create(seats(3, level), { commissions: true }, 77);
      while (s.phase !== 'over') {
        const a = engine.cpu(s, level);
        expect(engine.cpu(engine.view(s, engine.decider(s)), level)).toEqual(a); // the hidden seed makes no difference
        expect(legal(s)).toContainEqual(a);
        engine.applyMut(s, a);
      }
      check(s);
    }
  }, 60000);

  it('reject a bad move without changing anything', () => {
    const s = game(3, 8, true), before = JSON.stringify(s);
    const bad = [{ t: 'glaze', pane: 0, colour: 'rose', clear: 0 }, { t: 'pass' }, { t: 'keep', glass: [] }, { t: 'offcut', glass: 'rose' }, { t: 'draw', kiln: 9, colour: 'rose' }, { t: 'draw' }, { t: 'glaze' }, { t: 'constructor' }, {}];
    for (const a of bad) expect(() => engine.applyMut(s, a as LAction)).toThrow(/\S/);
    expect(JSON.stringify(s)).toBe(before);
  });

  it('list their parts for the score sheet', () => {
    const [top] = engine.standings(game(2));
    expect(Object.keys(top.parts)).toEqual([...PARTS]);
    expect(jointKind(PANES.map(() => null), 0)).toBeNull();
    expect(sayGlass(['rose', 'clear', 'rose', 'amber'])).toBe('1 amber, 2 rose and 1 clear');
    expect(engine.cleanOptions({ commissions: false })).toEqual({ commissions: false });
    expect(engine.cleanOptions(3)).toEqual({ commissions: true });
  });
});
