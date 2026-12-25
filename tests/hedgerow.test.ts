import { beforeAll, describe, expect, it } from 'vitest';
import { apply, HIDDEN, LEVELS } from '../src/kit/engine';
import {
  abilityText, answerTo, autoPay, BIRDS, costText, DECK, endPoints, engine, FORAGE, HAND_LIMIT, hasBoth, HOURS, hungerAt, KINS, LANE, LAYERS, links, linksAt, mustDiscard,
  nameOf, partsOf, PLANTS, previewLure, scoreOf, shortfall, songsAt, spaceAt, SPACES, STATIONS, TALLIES, tallyRows, TURNS, whyNot, winterPlan,
  type Ability, type Bird, type Effect, type EndRule, type Forage, type HAction, type HEvent, type Hour, type HPlayer, type HState, type Kin, type Layer, type Purse,
} from '../src/hedgerow/engine';

const seats = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, color: '#000', cpu: null }));
const make = (n = 3, seed = 1, gentle = false) => engine.create(seats(n), { gentle }, seed);
const act = (s: HState, a: HAction) => apply(engine, s, a);
const events = <K extends HEvent['e']>(s: HState, e: K) => s.events.filter((x): x is Extract<HEvent, { e: K }> => x.e === e);

// Made-up birds, so the rules are tested by themselves and never break when a real card is retuned.
// Unless told otherwise they eat berries, like nobody and do nothing.
const T = (id: string, x: Partial<Bird> & { ability?: Ability } = {}) => {
  BIRDS[id] = { id, name: id, kin: 'singer', hour: 'dawn', layers: [...LAYERS], cost: {}, points: 2, food: 'berry', company: null, ability: { on: 'end', rule: { k: 'links', per: 99 } }, note: '', ...x };
  return id;
};
const song = (e: Effect): Ability => ({ on: 'wake', do: e });
const real = [...DECK];

/** A bare table: player 0 to move, plants berry seed grub berry seed for everyone, empty hands and purses. */
function bare(n = 3, over: Partial<HState> = {}): HState {
  const s = make(n);
  s.first = s.active = 0;
  for (const p of s.players) { p.plants = ['bramble', 'hazel', 'nettle', 'hawthorn', 'teasel']; p.hand = []; p.forage = { berry: 0, seed: 0, grub: 0 }; }
  return Object.assign(s, over);
}
const put = (p: HPlayer, layer: Layer, station: number, id: string, stored = 0) => { const i = spaceAt(layer, station); p.hedge[i] = { id, stored }; return i; };
const purse = (berry: number, seed: number, grub: number) => ({ berry, seed, grub });
/** Answers every choice with the first option until the turn passes. */
function finishTurn(s: HState): HState {
  const { active, round } = s;
  while (s.phase === 'play' && s.active === active && s.round === round && (s.choice || mustDiscard(s))) s = act(s, engine.legal(s)[0]);
  return s;
}

beforeAll(() => {
  T('plain'); T('dud-dusk', { hour: 'dusk' });
  T('singer', { kin: 'singer' }); T('finch', { kin: 'finch' }); T('hunter', { kin: 'hunter' });
  T('grubby', { food: 'grub' });
});

// ---------------------------------------------------------------- setup and data

describe('setup', () => {
  it('deals five birds each, a little forage (a berry more for all but the first player), a lane of four and three different tallies', () => {
    const s = make(4, 9);
    for (const p of s.players) {
      expect(p.hand).toHaveLength(5);
      expect(p.forage).toEqual(p.id === s.first ? purse(1, 1, 1) : purse(2, 1, 1));
      expect(p.hedge).toEqual(Array(SPACES).fill(null));
      expect([...p.plants].sort()).toEqual([...s.players[0].plants].sort()); // the same five plants for everyone
      expect(new Set(p.plants).size).toBe(STATIONS);
      for (const f of FORAGE) expect([1, 2]).toContain(p.plants.filter((x) => PLANTS[x].grows === f).length);
    }
    expect(s.lane).toHaveLength(LANE);
    expect(new Set(s.tallies).size).toBe(3);
    expect(new Set([...s.deck, ...s.lane, ...s.players.flatMap((p) => p.hand)]).size).toBe(60);
    expect(s.lastHour).toBeNull();
    expect(s.events.map((e) => e.e)).toEqual(['season', 'turn']);
  });

  it('takes 2 to 4 players and cleans untrusted options', () => {
    expect(() => make(1)).toThrow(/2 to 4/);
    expect(() => make(5)).toThrow(/2 to 4/);
    expect(engine.cleanOptions({ gentle: 'yes' })).toEqual({ gentle: false });
    expect(engine.cleanOptions({ gentle: true, x: 1 })).toEqual({ gentle: true });
  });
});

describe('the birds and plants', () => {
  const birds = () => real.map((id) => BIRDS[id]);

  it('are 60 birds with their own ids, names and notes, and nothing out of range', () => {
    expect(real).toHaveLength(60);
    for (const key of ['id', 'name', 'note'] as const) expect(new Set(birds().map((c) => c[key])).size).toBe(60);
    for (const c of birds()) {
      expect(c.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(c.id).toBe(c.name.toLowerCase().replaceAll(' ', '-'));
      expect(c.layers.length === 1 || c.layers.length === 2).toBe(true);
      expect(c.points).toBeGreaterThanOrEqual(0);
      expect(c.points).toBeLessThanOrEqual(7);
      expect(Object.values(c.cost).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(4);
      expect(c.note.length, c.id).toBeLessThanOrEqual(90);
      expect(c.note, c.id).toMatch(/[.!]$/);
      const text = abilityText(c.id);
      expect(text.length, `${c.id}: ${text}`).toBeLessThanOrEqual(80);
      expect(text).not.toMatch(/undefined|NaN|\ba [aeiou]/);
    }
  });

  it('are spread evenly over hours, kins and layers', () => {
    for (const h of HOURS) {
      expect(birds().filter((c) => c.hour === h)).toHaveLength(20);
      expect(birds().filter((c) => c.hour === h && c.ability.on === 'wake').length).toBeGreaterThanOrEqual(5);
    }
    for (const k of KINS) expect(birds().filter((c) => c.kin === k).length).toBeGreaterThanOrEqual(11);
    for (const l of LAYERS) expect(birds().filter((c) => c.layers.includes(l)).length).toBeGreaterThanOrEqual(20);
  });

  it('can all be linked: some plant feeds each one, and its company can live beside it', () => {
    const near = (a: Layer, b: Layer) => Math.abs(LAYERS.indexOf(a) - LAYERS.indexOf(b)) <= 1;
    for (const c of birds()) {
      expect(Object.values(PLANTS).some((p) => p.grows === c.food), c.id).toBe(true);
      if (c.company) expect(birds().some((d) => d !== c && d.kin === c.company && d.layers.some((l) => c.layers.some((m) => near(l, m)))), c.id).toBe(true);
    }
  });

  it('use every ability verb and end rule', () => {
    const verbs = new Set(birds().flatMap((c) => (c.ability.on === 'end' ? [] : [c.ability.do.k])));
    expect([...verbs].sort()).toEqual(['all', 'copy', 'draw', 'gain', 'near', 'perLink', 'store', 'swap']);
    const rules = new Set(birds().flatMap((c) => (c.ability.on === 'end' ? [c.ability.rule.k] : [])));
    expect([...rules].sort()).toEqual(['beside', 'both', 'hour', 'kin', 'kins', 'layer', 'links']);
  });

  it('grow three plants for each forage, each with a note', () => {
    for (const f of FORAGE) expect(Object.values(PLANTS).filter((p) => p.grows === f)).toHaveLength(3);
    for (const p of Object.values(PLANTS)) expect(p.note.length).toBeLessThanOrEqual(90);
  });
});

// ---------------------------------------------------------------- luring

describe('paying', () => {
  it('takes any kind for "any", and any two for one that’s missing', () => {
    const cost = { berry: 1, any: 1 };
    expect(shortfall(cost, { berry: 1, seed: 1 })).toBe(0);
    expect(shortfall(cost, { berry: 2 })).toBe(0);
    expect(shortfall(cost, { seed: 2, grub: 1 })).toBe(0); // two stand in for the berry, one is the any
    expect(shortfall(cost, { seed: 2 })).toBe(1);
    expect(shortfall(cost, { berry: 2, seed: 1 })).toBe(-1);
    expect(shortfall({ grub: 2 }, { berry: 2, seed: 2 })).toBe(0);
  });

  it('spends exactly the payment sent, and refuses anything short, over or made up', () => {
    const s = bare();
    const card = T('pricey', { cost: { berry: 1, any: 1 } });
    s.players[0].hand = [card];
    s.players[0].forage = purse(1, 2, 1);
    const lure = (pay: unknown) => act(s, { t: 'lure', card, space: 0, pay: pay as Purse });
    expect(lure({ berry: 1, grub: 1 }).players[0].forage).toEqual(purse(0, 2, 0));
    expect(lure({ seed: 2, grub: 1 }).players[0].forage).toEqual(purse(1, 0, 0));
    expect(() => lure({ seed: 2 })).toThrow(/isn’t enough/);
    expect(() => lure({ berry: 1, seed: 2 })).toThrow(/too much/);
    expect(() => lure({ berry: 2 })).toThrow(/don’t have that much berry/);
    expect(() => lure({ berry: 1, leaf: 1 })).toThrow(/berries, seeds or grubs/);
    expect(() => lure({ berry: 0.5, seed: 1.5 })).toThrow(/whole/);
    expect(() => lure({ berry: -1, seed: 3 })).toThrow(/whole/);
    for (const junk of [null, undefined, 3, []]) expect(() => lure(junk)).toThrow(/Choose the forage/);
  });

  it('autoPay is exact whenever the bird can be afforded, and keeps what the hand needs', () => {
    const s = make();
    const p = s.players[0];
    for (let k = 0; k < 400; k++) {
      p.forage = purse(k % 5, Math.floor(k / 5) % 5, Math.floor(k / 25) % 5);
      const card = real[k % 60], pay = autoPay(p, card);
      if (!pay) { expect(shortfall(BIRDS[card].cost, p.forage)).toBeGreaterThan(0); continue; }
      expect(shortfall(BIRDS[card].cost, pay)).toBe(0);
      for (const f of FORAGE) expect(pay[f] ?? 0).toBeLessThanOrEqual(p.forage[f]);
    }
    T('any-one', { cost: { any: 1 } });
    T('needs-seeds', { cost: { seed: 2 } });
    p.hand = ['any-one', 'needs-seeds'];
    p.forage = purse(2, 2, 0);
    expect(autoPay(p, 'any-one')).toEqual({ berry: 1 });
  });
});

describe('luring', () => {
  it('puts the bird in an empty space of its layers and says why not otherwise', () => {
    const s = bare(), p = s.players[0];
    const card = T('crown-only', { layers: ['crown'], cost: { seed: 1 } });
    p.hand = [card];
    p.forage = purse(0, 1, 0);
    put(p, 'crown', 0, 'plain');
    const lure = (space: number, c = card) => act(s, { t: 'lure', card: c, space, pay: { seed: 1 } });
    expect(() => lure(spaceAt('bank', 1))).toThrow(/lives only in the crown/);
    expect(() => lure(0)).toThrow(/plain already lives there/);
    expect(() => lure(99)).toThrow(/isn’t a space/);
    expect(() => lure(1.5)).toThrow(/isn’t a space/);
    expect(() => lure(1, 'wren')).toThrow(/isn’t in your hand/);
    expect(() => lure(1, 'toString')).toThrow(/isn’t in your hand/);
    const t = lure(1);
    expect(t.players[0].hedge[1]).toEqual({ id: card, stored: 0 });
    expect(t.players[0].hand).toEqual([]);
    expect(t.active).toBe(1);
    expect(events(t, 'lure')[0]).toMatchObject({ pid: 0, card, space: 1, pay: { seed: 1 } });
    p.forage.seed = 0;
    expect(whyNot(p, card)).toMatch(/costs 1 seed, and you’re 2 forage short/);
    for (let i = 1; i < STATIONS; i++) put(p, 'crown', i, 'plain');
    expect(whyNot(p, card)).toMatch(/No empty space left in the crown/);
  });

  it('does an arrival at once, and never again', () => {
    const s = bare(), p = s.players[0];
    const card = T('arriver', { ability: { on: 'arrive', do: { k: 'store', n: 3 } } });
    p.hand = [card];
    const t = act(s, { t: 'lure', card, space: 7, pay: {} });
    expect(t.players[0].hedge[7]!.stored).toBe(3);
    expect(events(t, 'store')).toEqual([{ e: 'store', pid: 0, space: 7, n: 3, why: 'arrive' }]);
    expect(songsAt(t.players[0], 'dawn')).toEqual([]);
  });
});

// ---------------------------------------------------------------- links

describe('links', () => {
  it('feeds a bird from its own station’s plant, in every layer', () => {
    for (const layer of LAYERS) for (let station = 0; station < STATIONS; station++) {
      const p = bare().players[0], i = put(p, layer, station, 'plain');
      const fed = PLANTS[p.plants[station]].grows === 'berry';
      expect(links(p)).toEqual(fed ? [{ space: i, why: 'food', from: 'plant' }] : []);
    }
  });

  it('counts company up, down, left and right, never diagonally or around the ends', () => {
    const fan = T('finch-fan', { food: 'grub', company: 'finch' });
    const at = (dl: number, ds: number) => {
      const p = bare().players[0];
      put(p, 'thicket', 1, fan);
      const n = put(p, LAYERS[1 + dl], 1 + ds, 'finch');
      return { got: linksAt(p, spaceAt('thicket', 1)), n };
    };
    for (const [dl, ds] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const { got, n } = at(dl, ds); expect(got).toEqual([{ space: 6, why: 'company', from: n }]); }
    for (const [dl, ds] of [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, 2]]) expect(at(dl, ds).got).toEqual([]);
    const p = bare().players[0];
    put(p, 'crown', 4, fan);
    put(p, 'thicket', 0, 'finch'); // next in the list, but not beside it
    expect(linksAt(p, 4)).toEqual([]);
  });

  it('gives at most one of each, however much company there is', () => {
    const p = bare().players[0];
    const i = put(p, 'thicket', 2, T('both-fan', { food: 'grub', company: 'finch' }));
    for (const [l, st] of [['crown', 2], ['bank', 2], ['thicket', 1], ['thicket', 3]] as [Layer, number][]) put(p, l, st, 'finch');
    expect(linksAt(p, i).map((l) => l.why)).toEqual(['food', 'company']);
    expect(hasBoth(p, i)).toBe(true);
    expect(partsOf(p).links).toBe(2 * links(p).length);
  });

  it('previews exactly what luring does, for the bird and its neighbours', () => {
    const s = bare(), p = s.players[0];
    const fan = T('hunter-fan', { food: 'grub', company: 'hunter', ability: song({ k: 'draw', n: 1 }) });
    put(p, 'thicket', 1, fan);
    put(p, 'thicket', 2, fan); // fed by the nettle: a hunter gives it both
    T('proud', { kin: 'hunter', points: 4, food: 'seed', company: 'singer', ability: { on: 'end', rule: { k: 'beside', pts: 1 } } });
    p.hand = ['proud'];
    const look = previewLure(s, 0, 'proud', spaceAt('crown', 1));
    expect(look.links).toEqual([{ space: 1, why: 'food', from: 'plant' }, { space: 1, why: 'company', from: 6 }, { space: 6, why: 'company', from: 1 }]);
    expect(look).toMatchObject({ own: 2, points: 4 + 6 + 1, twice: [] });
    expect(previewLure(s, 0, 'proud', spaceAt('crown', 2)).twice).toEqual([7]);
    const t = act(s, { t: 'lure', card: 'proud', space: 1, pay: {} });
    expect(events(t, 'link').map(({ space, why, from }) => ({ space, why, from }))).toEqual(look.links);
    expect(scoreOf(t.players[0]) - scoreOf(p)).toBe(look.points);
    expect(events(t, 'lure')[0].points).toBe(look.points);
    expect(previewLure(s, 0, 'proud', 6)).toEqual({ links: [], own: 0, points: 0, twice: [] }); // taken
  });
});

// ---------------------------------------------------------------- calling

describe('calling an hour', () => {
  it('dawn: two birds, each from the lane or the deck, and the lane fills up again', () => {
    const s = bare(), [a, b, c, d] = s.lane, next = s.deck.at(-1)!;
    let t = act(s, { t: 'call', hour: 'dawn' });
    expect(t.lastHour).toBe('dawn');
    expect(t.choice).toMatchObject({ kind: 'draw', pid: 0, optional: false, space: null });
    expect(t.choice!.options.map((o) => o.draw)).toEqual([0, 1, 2, 3, 'deck']);
    t = act(t, { t: 'answer', choice: 1 });
    expect(t.players[0].hand).toEqual([b]);
    expect(t.lane).toEqual([a, next, c, d]);
    expect(events(t, 'refill')).toEqual([{ e: 'refill', slot: 1, card: next }]);
    const top = t.deck.at(-1)!;
    t = act(t, { t: 'answer', choice: 4 });
    expect(t.players[0].hand).toEqual([b, top]);
    expect(t.active).toBe(1);
  });

  it('makes a new deck from the discards, and gives forage for birds that can’t be drawn', () => {
    const dawn = (over: Partial<HState>) => act(bare(3, over), { t: 'call', hour: 'dawn' });
    let t = dawn({ deck: [], lane: ['wren'], discard: ['robin', 'jay'] });
    t = act(t, { t: 'answer', choice: 0 });
    expect(events(t, 'shuffle')).toEqual([{ e: 'shuffle', cards: 2 }]);
    expect([...t.lane, ...t.deck].sort()).toEqual(['jay', 'robin']);
    // one bird left: it's drawn, and the other is a forage of your choice
    t = dawn({ deck: [], lane: ['wren'], discard: [] });
    expect(t.players[0].hand).toEqual(['wren']);
    expect(t.choice).toMatchObject({ kind: 'gain', why: 'gift', pick: { n: 1 } });
    expect(dawn({ deck: [], lane: [], discard: [] }).choice).toMatchObject({ kind: 'gain', pick: { of: FORAGE, n: 2 } });
  });

  it('day: three forage of any mix, chosen in one go', () => {
    const s = bare();
    let t = act(s, { t: 'call', hour: 'day' });
    expect(t.choice!.pick).toEqual({ of: FORAGE, n: 3 });
    expect(t.choice!.options).toHaveLength(10);
    expect(new Set(t.choice!.options.map((o) => o.label)).size).toBe(10);
    for (const o of t.choice!.options) expect(Object.values(o.gain!).reduce((x, y) => x + y, 0)).toBe(3);
    t = act(t, { t: 'answer', choice: t.choice!.options.findIndex((o) => o.gain!.berry === 2 && o.gain!.grub === 1) });
    expect(t.players[0].forage).toEqual(purse(2, 0, 1));
  });

  it('dusk: one forage, and one stored on each of two different birds', () => {
    const s = bare(), p = s.players[0];
    const [i, j, k] = [put(p, 'crown', 0, 'plain'), put(p, 'thicket', 3, 'plain'), put(p, 'bank', 4, 'plain')];
    let t = act(s, { t: 'call', hour: 'dusk' });
    t = act(t, { t: 'answer', choice: 0 });
    expect(t.choice).toMatchObject({ kind: 'store', optional: false });
    expect(t.choice!.options.map((o) => o.space)).toEqual([i, j, k]);
    t = act(t, { t: 'answer', choice: 1 });
    expect(t.choice!.options.map((o) => o.space)).toEqual([i, k]); // not the same bird twice
    t = act(t, { t: 'answer', choice: 1 });
    expect([i, j, k].map((x) => t.players[0].hedge[x]!.stored)).toEqual([0, 1, 1]);
    // with two birds or fewer there's nothing to choose
    p.hedge[k] = null;
    t = act(act(s, { t: 'call', hour: 'dusk' }), { t: 'answer', choice: 2 });
    expect([i, j].map((x) => t.players[0].hedge[x]!.stored)).toEqual([1, 1]);
    expect(t.active).toBe(1);
  });

  it('any hour may be called, even the last one again', () => {
    let s = bare(2);
    for (let i = 0; i < 4; i++) { s = finishTurn(act(s, { t: 'call', hour: 'day' })); expect(s.lastHour).toBe('day'); }
    expect(() => act(s, { t: 'call', hour: 'night' as Hour })).toThrow(/dawn, day or dusk/);
  });

  it('wakes only that hour’s birds, left to right and top to bottom, twice with both links', () => {
    const s = bare(), p = s.players[0];
    const saver = T('saver', { ability: song({ k: 'store', n: 1 }) });
    const pair = T('pair', { company: 'finch', ability: song({ k: 'store', n: 1 }) }); // eats berries
    const both = put(p, 'thicket', 0, pair), foodOnly = put(p, 'crown', 3, pair), companyOnly = put(p, 'thicket', 2, pair), alone = put(p, 'bank', 4, saver);
    put(p, 'thicket', 1, 'finch'); // beside both the first and the third
    put(p, 'bank', 0, T('duskling', { hour: 'dusk', ability: song({ k: 'store', n: 1 }) }));
    expect(songsAt(p, 'dawn')).toEqual([foodOnly, both, both, companyOnly, alone]);
    let t = act(s, { t: 'call', hour: 'dawn' });
    expect(events(t, 'call')[0]).toEqual({ e: 'call', pid: 0, hour: 'dawn', was: null, songs: [3, 5, 5, 7, 14] });
    t = act(act(t, { t: 'answer', choice: 0 }), { t: 'answer', choice: 0 });
    expect(events(t, 'sing').map((e) => [e.space, e.again])).toEqual([[3, false], [5, false], [5, true], [7, false], [14, false]]);
    expect([3, 5, 7, 14, 10].map((i) => t.players[0].hedge[i]!.stored)).toEqual([1, 2, 1, 1, 0]);
  });

  it('rivals answer with their first bird of that hour, whatever its ability, taking what grows under it', () => {
    const s = bare(4);
    put(s.players[1], 'bank', 0, 'dud-dusk'); // berry, but lower down
    put(s.players[1], 'crown', 2, 'dud-dusk'); // first in reading order: grub
    put(s.players[2], 'crown', 1, 'plain'); // a dawn bird
    put(s.players[3], 'thicket', 4, 'dud-dusk'); // seed
    put(s.players[0], 'crown', 0, 'dud-dusk'); // the caller doesn't answer
    expect(answerTo(s.players[1], 'dusk')).toEqual({ space: 2, forage: 'grub' });
    expect(answerTo(s.players[2], 'dusk')).toBeNull();
    const t = act(act(s, { t: 'call', hour: 'dusk' }), { t: 'answer', choice: 0 });
    expect(t.players.map((p) => p.forage)).toEqual([purse(1, 0, 0), purse(0, 0, 1), purse(0, 0, 0), purse(0, 1, 0)]);
    expect(events(t, 'gain').filter((e) => e.why === 'answer').map((e) => [e.pid, e.space])).toEqual([[1, 2], [3, 9]]);
  });
});

// ---------------------------------------------------------------- abilities

describe('every ability verb', () => {
  /** player 0 calls day with one bird in the middle of the thicket; stops after the hour's gift */
  function singing(e: Effect, set: (s: HState, p: HPlayer) => void = () => {}, extra: Partial<Bird> = {}) {
    const s = bare();
    T('subject', { hour: 'day', food: 'seed', ability: song(e), ...extra });
    put(s.players[0], 'thicket', 2, 'subject');
    set(s, s.players[0]);
    const t = act(s, { t: 'call', hour: 'day' });
    return act(t, { t: 'answer', choice: t.choice!.options.findIndex((o) => o.gain!.berry === 3) });
  }
  const mine = (s: HState) => s.players[0];
  const beside: [Layer, number][] = [['crown', 2], ['thicket', 1], ['thicket', 3], ['bank', 2]];

  it('gain: a fixed kind at once, or a choice', () => {
    expect(mine(singing({ k: 'gain', of: ['grub'], n: 2 })).forage).toEqual(purse(3, 0, 2));
    const t = singing({ k: 'gain', of: ['seed', 'grub'], n: 2 });
    expect(t.choice).toMatchObject({ kind: 'gain', why: 'wake', space: 7, pick: { of: ['seed', 'grub'], n: 2 } });
    expect(t.choice!.options.map((o) => o.gain)).toEqual([{ seed: 2 }, { seed: 1, grub: 1 }, { grub: 2 }]);
    expect(mine(act(t, { t: 'answer', choice: 1 })).forage).toEqual(purse(3, 1, 1));
  });

  it('draw', () => {
    let t = singing({ k: 'draw', n: 2 });
    expect(t.choice).toMatchObject({ kind: 'draw', why: 'wake', space: 7 });
    t = act(act(t, { t: 'answer', choice: 0 }), { t: 'answer', choice: 4 });
    expect(mine(t).hand).toHaveLength(2);
    expect(events(t, 'draw')[0]).toMatchObject({ from: 'deck', why: 'wake', space: 7 });
  });

  it('store', () => {
    const t = singing({ k: 'store', n: 2 });
    expect(mine(t).hedge[7]!.stored).toBe(2);
    expect(partsOf(mine(t)).stores).toBe(2 + 1); // and 3 berries make a point
  });

  it('near: one for each neighbour of the kin', () => {
    const t = singing({ k: 'near', kin: 'finch', of: ['seed'] }, (_, p) => { put(p, ...beside[0], 'finch'); put(p, ...beside[1], 'finch'); put(p, ...beside[2], 'hunter'); put(p, 'crown', 1, 'finch'); });
    expect(mine(t).forage).toEqual(purse(3, 2, 0));
    expect(mine(singing({ k: 'near', kin: 'finch', of: ['seed'] })).forage).toEqual(purse(3, 0, 0));
  });

  it('perLink: one for each link', () => {
    expect(mine(singing({ k: 'perLink', of: ['seed'] })).forage.seed).toBe(0);
    expect(mine(singing({ k: 'perLink', of: ['seed'] }, undefined, { food: 'grub' })).forage.seed).toBe(1);
    // both links: two each time, and it sings twice
    expect(mine(singing({ k: 'perLink', of: ['seed'] }, (_, p) => { put(p, ...beside[0], 'finch'); }, { food: 'grub', company: 'finch' })).forage.seed).toBe(4);
  });

  it('swap: one for two, or skip it; nothing to give, nothing asked', () => {
    const t = singing({ k: 'swap', to: 'grub' });
    expect(t.choice).toMatchObject({ kind: 'swap', optional: true, gets: { grub: 2 } });
    expect(t.choice!.options.map((o) => o.give)).toEqual(['berry']);
    const u = act(t, { t: 'answer', choice: 0 });
    expect(mine(u).forage).toEqual(purse(2, 0, 2));
    expect(events(u, 'give')[0]).toEqual({ e: 'give', pid: 0, gave: { berry: 1 }, space: 7 });
    expect(mine(act(t, { t: 'answer', choice: null })).forage).toEqual(purse(3, 0, 0));
    const s = bare();
    put(s.players[0], 'crown', 0, T('swapper', { ability: song({ k: 'swap', to: 'grub' }) }));
    expect(finishTurn(act(s, { t: 'call', hour: 'dawn' })).active).toBe(1);
  });

  it('copy: a neighbour’s song as its own, whatever its hour; never another copier’s', () => {
    const saver = T('dawn-saver', { ability: song({ k: 'store', n: 1 }) }), grubber = T('dusk-grubber', { hour: 'dusk', ability: song({ k: 'gain', of: ['grub'], n: 1 }) });
    const one = singing({ k: 'copy' }, (_, p) => { put(p, ...beside[0], saver); put(p, ...beside[1], T('copier', { ability: song({ k: 'copy' }) })); });
    expect(mine(one).hedge[7]!.stored).toBe(1); // on the copier, not the saver
    expect(mine(one).hedge[2]!.stored).toBe(0);
    expect(events(one, 'copy')).toEqual([{ e: 'copy', pid: 0, space: 7, from: 2 }]);
    const two = singing({ k: 'copy' }, (_, p) => { put(p, ...beside[0], saver); put(p, ...beside[1], grubber); put(p, ...beside[2], saver); });
    expect(two.choice!.options.map((o) => o.space)).toEqual([2, 6]); // the same song is offered once
    expect(mine(act(two, { t: 'answer', choice: 1 })).forage.grub).toBe(1);
    expect(singing({ k: 'copy' }).active).toBe(1); // nobody to copy
  });

  it('all: everyone gains, you gain one more; rivals’ cards come unseen from the deck', () => {
    const t = singing({ k: 'all', what: 'seed' });
    expect(t.players.map((p) => p.forage.seed)).toEqual([2, 1, 1]);
    let u = singing({ k: 'all', what: 'card' });
    expect(u.players.map((p) => p.hand.length)).toEqual([0, 1, 1]);
    u = act(act(u, { t: 'answer', choice: 0 }), { t: 'answer', choice: 0 });
    expect(u.players.map((p) => p.hand.length)).toEqual([2, 1, 1]);
  });
});

describe('year’s end rules', () => {
  const worth = (rule: EndRule, set: (p: HPlayer) => void) => {
    const p = bare().players[0];
    put(p, 'thicket', 2, T('ender', { kin: 'finch', hour: 'day', food: 'seed', ability: { on: 'end', rule } }));
    set(p);
    return endPoints(p, 7);
  };
  it('count what they say, leaving the bird itself out where they say "other"', () => {
    const crowd = (p: HPlayer) => { put(p, 'thicket', 0, 'finch'); put(p, 'thicket', 1, 'finch'); put(p, 'crown', 2, 'hunter'); put(p, 'bank', 0, 'dud-dusk'); };
    expect(worth({ k: 'kin', kin: 'finch', pts: 2 }, crowd)).toBe(4);
    expect(worth({ k: 'hour', hour: 'dawn', pts: 1 }, crowd)).toBe(3);
    expect(worth({ k: 'hour', hour: 'day', pts: 1 }, crowd)).toBe(0);
    expect(worth({ k: 'layer', layer: 'thicket', pts: 1 }, crowd)).toBe(3);
    expect(worth({ k: 'beside', pts: 1 }, crowd)).toBe(2);
    expect(worth({ k: 'kins', pts: 1 }, crowd)).toBe(3);
    expect(worth({ k: 'links', per: 2 }, crowd)).toBe(1); // two berry eaters on the bramble
    expect(worth({ k: 'both', pts: 3 }, (p) => { put(p, 'crown', 0, T('paired', { company: 'finch' })); put(p, 'crown', 1, 'finch'); })).toBe(3);
  });
});

// ---------------------------------------------------------------- seasons

describe('the year', () => {
  it('gives 6, 6, 5 and 4 turns each, passing the first turn on every season, with a new lane', () => {
    let s = make(3, 5);
    const first = s.first, turns: number[][] = [];
    while (s.phase === 'play') {
      const { round, active } = s;
      (turns[round - 1] ??= [0, 0, 0])[active]++;
      const lane = [...s.lane];
      s = finishTurn(act(s, { t: 'call', hour: 'day' }));
      if (s.round > round) {
        expect(s.first).toBe((first + round) % 3);
        expect(s.active).toBe(s.first);
        expect(s.turnsLeft).toBe(TURNS[round]);
        expect(events(s, 'sweep')[0]).toEqual({ e: 'sweep', gone: lane, lane: s.lane });
        expect(s.events.map((e) => e.e).slice(-4)).toEqual(['tally', 'season', 'sweep', 'turn']);
      }
    }
    expect(turns).toEqual(TURNS.map((n) => [n, n, n]));
    expect(s.players.every((p) => p.tallyPoints.length === 3)).toBe(true);
  });

  it('ends your last turn of a season at eight cards, on your own turn', () => {
    const s = bare(3, { turnsLeft: 1 });
    s.players[0].hand = s.deck.splice(-HAND_LIMIT - 2);
    let t = act(act(s, { t: 'call', hour: 'day' }), { t: 'answer', choice: 0 });
    expect(mustDiscard(t)).toBe(2);
    expect(t.active).toBe(0);
    expect(() => act(t, { t: 'call', hour: 'day' })).toThrow(/Discard 2 cards first/);
    expect(() => act(t, { t: 'discard', card: t.lane[0] })).toThrow(/isn’t in your hand/);
    expect(engine.legal(t)).toHaveLength(HAND_LIMIT + 2);
    const gone = t.players[0].hand.slice(0, 2);
    for (const card of gone) t = act(t, { t: 'discard', card });
    expect(t.players[0].hand).toHaveLength(HAND_LIMIT);
    expect(t.discard).toEqual(gone);
    expect(t.active).toBe(1);
    expect(() => act(t, { t: 'discard', card: 'wren' })).toThrow(/don’t need to discard/);
    // not in the middle of a season, and not in winter
    for (const over of [{ turnsLeft: 2 }, { turnsLeft: 1, round: 4 }]) {
      const u = act(act({ ...structuredClone(s), ...over }, { t: 'call', hour: 'day' }), { t: 'answer', choice: 0 });
      expect(u.active).toBe(1);
    }
  });

  it('scores tallies 5/3/1, 6/3/1 and 7/4/2, tied players sharing the higher place', () => {
    const s = bare(4);
    const birds = (...n: number[]) => s.players.forEach((p, i) => { p.hedge = p.hedge.map((_, j) => (j < n[i] ? { id: 'plain', stored: 0 } : null)); });
    const got = (round: number) => tallyRows(s, 'full-hedge', round).sort((a, b) => a.pid - b.pid).map((r) => r.points);
    birds(4, 3, 2, 1);
    expect([1, 2, 3].map(got)).toEqual([[5, 3, 1, 0], [6, 3, 1, 0], [7, 4, 2, 0]]);
    birds(4, 4, 2, 1);
    expect(got(1)).toEqual([5, 5, 1, 0]); // nobody is second
    birds(4, 3, 3, 0);
    expect(got(3)).toEqual([7, 4, 4, 0]);
    birds(2, 0, 0, 0);
    expect(got(1)).toEqual([5, 0, 0, 0]); // nothing for having none
    expect(tallyRows(s, 'full-hedge', 1).map((r) => r.place)).toEqual([1, 0, 0, 0]);
  });

  it('counts each tally from the hedge', () => {
    const p = bare().players[0];
    put(p, 'crown', 0, T('late-finch', { kin: 'finch', hour: 'dusk', points: 5, company: 'hunter' }), 2);
    put(p, 'crown', 1, 'hunter');
    put(p, 'bank', 1, 'singer');
    p.forage = purse(1, 1, 0);
    expect(Object.fromEntries(Object.values(TALLIES).map((t) => [t.id, t.metric(p)]))).toEqual({
      threads: 2, 'well-seated': 1, 'full-hedge': 3, songsters: 1, 'small-bills': 1, 'dawn-chorus': 2, evensong: 1, 'fine-feathers': 9, larder: 4, 'high-crown': 2,
    });
  });
});

// ---------------------------------------------------------------- winter

describe('winter', () => {
  const lastTurn = (s: HState) => { Object.assign(s, { round: 4, turnsLeft: 1, first: 1, active: 0 }); return finishTurn(act(s, { t: 'call', hour: 'dawn' })); };

  it('asks 2 forage of each bird, less one for each link', () => {
    const p = bare().players[0];
    const lone = put(p, 'crown', 1, 'plain'), fed = put(p, 'crown', 3, 'plain'), both = put(p, 'thicket', 0, T('paired', { company: 'finch' }));
    put(p, 'thicket', 1, 'finch');
    expect([lone, fed, both, 14].map((i) => hungerAt(p, i))).toEqual([2, 1, 0, 0]);
  });

  it('feeds from stores and the supply, and sends the rest south at half points, rounded down', () => {
    const s = bare(), p = s.players[0];
    T('five', { points: 5 }); T('one', { points: 1 }); // berry eaters, on seed and grub stations: 2 forage each
    const a = put(p, 'crown', 1, 'five'), b = put(p, 'crown', 2, 'one'), c = put(p, 'crown', 4, 'five', 2), d = put(p, 'bank', 0, 'five');
    p.forage = purse(1, 1, 1);
    const plan = winterPlan(p);
    expect(plan.meals).toEqual([
      { space: a, need: 2, store: 0, supply: 2, away: false, lost: 0 },
      { space: b, need: 2, store: 0, supply: 0, away: true, lost: 1 },
      { space: c, need: 2, store: 2, supply: 0, away: false, lost: 0 },
      { space: d, need: 1, store: 0, supply: 1, away: false, lost: 0 },
    ]);
    expect(plan).toMatchObject({ supply: 3, cost: 1 + 1 + 2 });
    const t = lastTurn(s), q = t.players[0];
    expect(t.phase).toBe('over');
    expect(q.forage).toEqual(purse(0, 0, 0));
    expect(q.hedge.map((x) => !!x?.away).flatMap((x, i) => (x ? [i] : []))).toEqual([b]);
    expect(partsOf(q)).toMatchObject({ birds: 15, stores: 0 });
    expect(events(t, 'feed').filter((e) => e.pid === 0).map((e) => [e.space, e.store, e.supply])).toEqual([[a, 0, 2], [c, 2, 0], [d, 0, 1]]);
    expect(events(t, 'away')).toEqual([{ e: 'away', pid: 0, space: b, card: 'one', lost: 1 }]);
    expect(t.events.at(-1)).toEqual({ e: 'end' });
  });

  it('always finds the feeding that keeps most points', () => {
    let k = 7;
    const r = (n: number) => { k = (k * 48271) % 2147483647; return k % n; };
    for (let pts = 0; pts <= 7; pts++) T(`w${pts}`, { points: pts });
    for (let game = 0; game < 150; game++) {
      const p = bare().players[0];
      for (let i = 0, n = 1 + r(6); i < n; i++) p.hedge[r(SPACES)] = { id: `w${r(8)}`, stored: r(3) };
      p.forage = purse(r(4), r(3), r(2));
      const have = Object.values(p.forage).reduce((a, b) => a + b, 0);
      const before = scoreOf(p), plan = winterPlan(p);
      // try every way: each bird flies, or eats 0..need from its own store and the rest from the supply
      const list = p.hedge.flatMap((t, i) => (t && hungerAt(p, i) ? [{ t, need: hungerAt(p, i) }] : []));
      let best = Infinity;
      const walk = (i: number, used: number, lost: number) => {
        if (used > have) return;
        if (i === list.length) { best = Math.min(best, lost + Math.floor(have / 3) - Math.floor((have - used) / 3)); return; }
        const { t, need } = list[i], pts = BIRDS[t.id].points;
        walk(i + 1, used, lost + pts - Math.floor(pts / 2));
        for (let own = 0; own <= Math.min(need, t.stored); own++) walk(i + 1, used + need - own, lost + own);
      };
      walk(0, 0, 0);
      expect(plan.cost).toBe(best);
      const after = structuredClone(p);
      let left = plan.supply;
      for (const f of FORAGE) { const n = Math.min(left, after.forage[f]); after.forage[f] -= n; left -= n; }
      for (const m of plan.meals) { after.hedge[m.space]!.stored -= m.store; if (m.away) after.hedge[m.space]!.away = true; }
      expect(before - scoreOf(after)).toBe(plan.cost);
    }
  });

  it('a gentle game leaves every bird and every forage alone', () => {
    const s = bare();
    s.options.gentle = true;
    put(s.players[0], 'crown', 1, T('five', { points: 5 }), 1);
    s.players[0].forage = purse(0, 0, 3);
    const t = lastTurn(s);
    expect(t.phase).toBe('over');
    expect(events(t, 'feed').length + events(t, 'away').length).toBe(0);
    expect(t.players[0].hedge[1]).toEqual({ id: 'five', stored: 1 });
    expect(t.players[0].forage.grub).toBe(3);
  });
});

describe('the final order', () => {
  it('is points, then links, then birds', () => {
    const s = bare();
    T('two', { points: 2 }); T('four', { points: 4 }); T('zero', { points: 0 });
    const [a, b, c] = s.players;
    put(a, 'crown', 1, 'four'); // 4 points, no links
    put(b, 'crown', 0, 'two'); // 2 points and a link
    put(c, 'crown', 1, 'four'); put(c, 'crown', 2, 'zero'); // 4 points, no links, two birds
    expect(engine.standings(s).map((r) => [r.pid, r.total])).toEqual([[1, 4], [2, 4], [0, 4]]);
    a.tallyPoints = [5];
    a.hedge[1]!.stored = 1;
    a.forage = purse(3, 3, 1);
    expect(engine.standings(s)[0]).toEqual({ pid: 0, total: 12, parts: { birds: 4, links: 0, stores: 3, tallies: 5, endings: 0 } });
  });
});

// ---------------------------------------------------------------- what is hidden, and what isn't allowed

describe('secrets', () => {
  it('hides the deck and rivals’ hands, and nothing the seat should see', () => {
    const s = make(3, 77);
    for (const seat of [-1, 0, 1, 2]) {
      const v = engine.view(s, seat);
      expect(v.deck).toEqual(s.deck.map(() => HIDDEN));
      v.players.forEach((p, i) => expect(p.hand).toEqual(i === seat ? s.players[i].hand : s.players[i].hand.map(() => HIDDEN)));
      expect(v.lane).toEqual(s.lane);
      const shown = JSON.stringify(v);
      for (const id of [...s.deck, ...s.players.flatMap((p) => (p.id === seat ? [] : p.hand))]) expect(shown).not.toContain(`"${id}"`);
    }
  });

  it('shows a card drawn from the deck only to whoever drew it, and one from the lane to all', () => {
    const s = bare();
    let t = act(s, { t: 'call', hour: 'dawn' });
    t = act(t, { t: 'answer', choice: 4 });
    const card = t.players[0].hand[0];
    expect(events(engine.view(t, 0), 'draw')[0].card).toBe(card);
    expect(events(engine.view(t, 1), 'draw')[0].card).toBe(HIDDEN);
    expect(JSON.stringify(engine.view(t, -1))).not.toContain(`"${card}"`);
    expect(JSON.stringify(t.log)).not.toContain(nameOf(card).toLowerCase());
    const u = act(t, { t: 'answer', choice: 0 });
    expect(events(engine.view(u, 1), 'draw')[0].card).toBe(s.lane[0]);
  });

  it('can only be undone while no new card has been seen', () => {
    const s = bare(), p = s.players[0];
    p.hand = ['plain'];
    expect(engine.reveals(s, act(s, { t: 'lure', card: 'plain', space: 0, pay: {} }))).toBe(false);
    const day = act(s, { t: 'call', hour: 'day' });
    expect(engine.reveals(s, act(day, { t: 'answer', choice: 0 }))).toBe(false);
    const dawn = act(s, { t: 'call', hour: 'dawn' });
    expect(engine.reveals(s, dawn)).toBe(false); // nothing drawn yet
    for (const choice of [0, 4]) {
      const t = act(dawn, { t: 'answer', choice });
      expect(engine.reveals(s, t)).toBe(true);
      expect(engine.reveals(engine.view(s, 0), engine.view(t, 0))).toBe(true);
    }
  });
});

describe('moves that aren’t allowed', () => {
  it('say what to do instead, and change nothing', () => {
    const s = bare(), p = s.players[0];
    p.hand = ['plain'];
    const asking = act(s, { t: 'call', hour: 'day' });
    const refuse = (at: HState, a: unknown, why: RegExp) => {
      const c = structuredClone(at);
      expect(() => engine.applyMut(c, a as HAction)).toThrow(why);
      expect(c).toEqual(at);
    };
    refuse(asking, { t: 'call', hour: 'dawn' }, /Finish this first: Choose 3 forage/);
    refuse(asking, { t: 'lure', card: 'plain', space: 0, pay: {} }, /Finish this first/);
    refuse(asking, { t: 'answer', choice: null }, /have to choose/);
    for (const choice of [10, -1, 0.5, '0', undefined, 'constructor']) refuse(asking, { t: 'answer', choice }, /isn’t one of the choices/);
    refuse(s, { t: 'answer', choice: 0 }, /nothing to choose/);
    refuse(s, { t: 'lure', space: 0, pay: {} }, /Choose a bird/);
    refuse(s, { t: 'lure', card: 'plain', pay: {} }, /Choose a space/);
    refuse(s, { t: 'call' }, /dawn, day or dusk/);
    refuse(s, { t: 'migrate' }, /isn’t a move/);
    refuse(s, null, /isn’t a move/);
    refuse({ ...s, phase: 'over' }, { t: 'call', hour: 'day' }, /over/);
  });
});

// ---------------------------------------------------------------- whole games

describe('whole games', () => {
  it('keep every card and count straight, in the real state and in every seat’s view', () => {
    for (let seed = 1; seed <= 16; seed++) {
      let s = make(2 + (seed % 3), seed), k = seed;
      const pick = (n: number) => { k = (k * 48271) % 2147483647; return k % n; };
      for (let steps = 0; s.phase === 'play'; steps++) {
        expect(steps).toBeLessThan(2000);
        const moves = engine.legal(s), turn = s.turn;
        // lure often, so hedges fill up and songs get tangled
        const lures = moves.filter((m) => m.t === 'lure');
        s = act(s, lures.length && pick(3) ? lures[pick(lures.length)] : moves[pick(moves.length)]);
        expect(s.turn).toBe(turn + 1);
        const cards = [...s.deck, ...s.discard, ...s.lane, ...s.players.flatMap((p) => [...p.hand, ...p.hedge.flatMap((t) => (t ? [t.id] : []))])];
        expect([...cards].sort()).toEqual([...real].sort());
        for (const p of s.players) for (const f of FORAGE) expect(Number.isInteger(p.forage[f]) && p.forage[f] >= 0).toBe(true);
        if (steps % 10 === 0) {
          expect(JSON.parse(JSON.stringify(s))).toEqual(s);
          expect(JSON.stringify(s).length).toBeLessThan(60000);
          // the player's own view offers the very same moves
          expect(engine.legal(engine.view(s, s.active))).toEqual(engine.legal(s));
        }
      }
      expect(events(s, 'end')).toHaveLength(1);
    }
  });

  it('CPUs play from what they can see: hidden cards never change their minds', () => {
    let s = engine.create(seats(3), { gentle: false }, 12);
    for (let i = 0; i < 60 && s.phase === 'play'; i++) {
      for (const level of LEVELS) expect(engine.cpu(engine.view(s, s.active), level)).toEqual(engine.cpu(s, level));
      s = act(s, engine.cpu(s, LEVELS[i % 3]));
    }
  });

  it('go on without someone who gives up, who comes last', () => {
    let s = make(3, 8);
    s = act(s, { t: 'call', hour: 'dawn' }); // in the middle of a choice
    const quitter = s.active;
    engine.forfeitMut(s, quitter);
    expect(s.phase).toBe('play');
    s.players[quitter].tallyPoints = [500];
    while (s.phase === 'play') s = act(s, s.players[s.active].cpu ? engine.cpu(s, 'normal') : engine.legal(s)[0]);
    expect(engine.standings(s).at(-1)!.pid).toBe(quitter);
  });

  it('describes costs plainly', () => {
    expect(costText({ berry: 2, any: 1 })).toBe('2 berries and 1 of any kind');
    expect(costText({})).toBe('nothing');
    const kin: Kin = 'finch', of: Forage[] = ['seed'];
    expect(abilityText({ on: 'wake', do: { k: 'near', kin, of } })).toBe('Song: Gain a seed for each finch beside it');
  });
});
