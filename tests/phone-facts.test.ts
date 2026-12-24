import { describe, expect, it } from 'vitest';
import { applyAction, createGame } from '../src/engine/game';
import { cpuAction } from '../src/engine/ai/cpu';
import { BOARDS, type BoardId } from '../src/engine/board';
import { CARDS } from '../src/engine/cards';
import { COLONIES } from '../src/engine/colonies';
import { AWARDS, MILESTONES } from '../src/engine/ma';
import { EVENTS } from '../src/engine/turmoil';
import type { Expansions, GameState } from '../src/engine/types';
import { bestTrade, cardGroups, changes, effectText, EVENT_ART, eventGains, GOAL_ART, goalArt, opGains, preview, seatOrder, tabFacts, tagList, towers, tradeStep, twoColumns } from '../src/ui/phone/facts';
import { trackRewards } from '../src/ui/trackRewards';

const ALL: Expansions = { prelude: true, venus: true, colonies: true, turmoil: true };
/** A CPU game some way in, stopped at a free choice of action. */
function midgame(gen: number, expansions: Expansions = ALL, seed = 5, board: BoardId = 'tharsis'): GameState {
  let s = createGame([0, 1, 2].map((i) => ({ name: `P${i}`, color: '#888', cpu: 'easy' as const })), { seed, expansions, board });
  for (let i = 0; i < 4000 && s.phase !== 'over'; i++) {
    if (s.generation >= gen && s.phase === 'action' && !s.prompt && !s.pendingAction && s.actionsThisTurn === 0) break;
    s = applyAction(s, cpuAction(s, 'easy'));
  }
  return s;
}
const mid = midgame(6);
const PIC = /^(tr|card|temp|oxy|ocean|venus|colony|delegate|any|card-(green|blue|event|req|10|20)|tag-(building|space|science|power|earth|jovian|venus|plant|microbe|animal|city|event|wild)|(res|prod)-(mc|steel|titanium|plants|energy|heat)|prod-any|cres-(microbe|animal|floater)|tile-(city|greenery|special|coast|inland|south|edge|volcano|group|near))$/;

describe('pictures', () => {
  it('stand for every milestone and award, with a few words that fit a phone', () => {
    for (const g of [...MILESTONES, ...AWARDS]) {
      expect(Object.hasOwn(GOAL_ART, g.id), g.id).toBe(true);
      const { pics, short } = goalArt(g.id);
      expect(pics.length).toBeGreaterThan(0);
      expect(pics.length).toBeLessThanOrEqual(3);
      for (const p of pics) expect(p, g.id).toMatch(PIC);
      expect(short.length, short).toBeLessThanOrEqual(19);
    }
    expect(goalArt('toString').pics).toEqual(['any']);
  });
  it('stand for every global event', () => {
    for (const e of EVENTS) expect(EVENT_ART[e.id], e.id).toMatch(PIC);
  });
  it('stand for every step of every colony', () => {
    for (const c of COLONIES) for (let i = 0; i < 7; i++) expect(tradeStep(c.id, i).pic, c.id).toMatch(/^(res|prod|cres|card)/);
  });
});

describe('effects in short', () => {
  it('adds up the same kind and keeps losses negative', () => {
    expect(opGains([{ k: 'res', r: 'mc', n: 2 }, { k: 'res', r: 'mc', n: 3 }, { k: 'tr', n: -1 }]).map((g) => [g.pic, g.n])).toEqual([['res-mc', 5], ['tr', -1]]);
  });
  it('works out every event for every player', () => {
    for (const e of EVENTS) for (const p of mid.players) for (const g of eventGains(mid, e.id, p.id)) {
      expect(Number.isFinite(g.n)).toBe(true);
      expect(g.pic, e.id).toMatch(PIC);
    }
  });
  it('says what a corporation keeps doing, not what it starts with', () => {
    for (const c of Object.values(CARDS)) if (c.type === 'corp') expect(effectText(c.id), c.id).not.toMatch(/^Start with|First action/);
  });
});

describe('a mat', () => {
  it('shows each card in play once', () => {
    for (const p of mid.players) {
      const g = cardGroups(mid, p.id);
      expect([...g.actions, ...g.effects, ...g.once].sort()).toEqual([p.corp!, ...p.played].sort());
      const [a, b] = twoColumns([...g.actions, ...g.effects, ...g.once]);
      expect(a.length + b.length).toBe(p.played.length + 1);
    }
  });
  it('counts every tag, events too', () => {
    for (const p of mid.players) {
      const cards = [p.corp!, ...p.played].map((id) => CARDS[id]);
      const events = cards.filter((c) => c.type === 'event').length;
      const tags = cards.filter((c) => c.type !== 'event').flatMap((c) => c.tags).length;
      expect(tagList(mid, p.id).reduce((a, t) => a + t.n, 0)).toBe(tags + events);
    }
  });
  it('starts from you and goes round the table', () => {
    expect(seatOrder(mid, 1)).toEqual([1, 2, 0]);
    expect(seatOrder(mid, null)).toEqual([0, 1, 2]);
  });
});

describe('the tracks', () => {
  it('have a step for every space, with bonuses standing on the right ones, on every map', () => {
    for (const board of Object.keys(BOARDS) as BoardId[]) {
      const s = midgame(3, ALL, 9, board);
      const list = towers(s, 0);
      expect(list.map((t) => t.id)).toEqual(['temp', 'oxy', 'ocean', 'venus']);
      for (const t of list) {
        expect(t.labels.length).toBe(t.count);
        expect(t.done).toBeGreaterThanOrEqual(0);
        expect(t.done).toBeLessThanOrEqual(t.count);
      }
      for (const r of trackRewards(s)) {
        const t = list.find((x) => x.id === r.track)!;
        const i = Object.keys(t.bonus).map(Number).find((k) => t.labels[k].replace('−', '-').replace('+', '') === r.at.replace(/[°C%+]/g, ''));
        expect(i, `${board} ${r.track} ${r.at}`).toBeDefined();
        expect(t.bonus[i!]).toBe(r.kind);
        expect(i! < t.done).toBe(r.got);
      }
    }
  });
});

describe('the tabs', () => {
  it('only appear for the expansions in play', () => {
    expect(tabFacts(midgame(3, {}), 0).map((t) => t.id)).toEqual(['map', 'tracks', 'goals']);
    expect(tabFacts(mid, 0).map((t) => t.id)).toEqual(['map', 'tracks', 'goals', 'colonies', 'turmoil']);
    expect(tabFacts(mid, null).every((t) => t.text.length > 0)).toBe(true);
  });
  it('offer no trade without a free fleet', () => {
    const s = structuredClone(mid);
    s.players[0].fleetsUsed = s.players[0].fleets;
    expect(bestTrade(s, 0)).toBeNull();
  });
});

describe('trying a move', () => {
  const s = structuredClone(midgame(4, {}));
  s.players[s.active].res.mc = 60;
  const pid = s.active;
  it('says what it changes and leaves the game alone', () => {
    const before = JSON.stringify(s);
    const p = preview(s, { t: 'sp', id: 'power' }, pid)!;
    expect(p.changes.map((c) => [c.pic, c.to - c.from])).toEqual([['res-mc', s.players[pid].corp === 'thorgate' ? -8 : -11], ['prod-energy', 1]]);
    expect(JSON.stringify(s)).toBe(before);
    expect(changes(s, s, pid)).toEqual([]);
  });
  it('keeps quiet about moves that would show hidden cards, and about impossible ones', () => {
    const t = structuredClone(s);
    const draws = Object.values(CARDS).find((c) => c.type === 'automated' && !c.req && !c.tags.length && c.play && c.play(t, pid, c.id).some((o) => o.k === 'draw'))
      ?? Object.values(CARDS).find((c) => !c.req && c.type !== 'corp' && c.type !== 'prelude' && c.play && c.play(t, pid, c.id).every((o) => o.k === 'draw'))!;
    t.players[pid].hand.push(draws.id);
    t.players[pid].res.mc = 99;
    expect(preview(t, { t: 'play', card: draws.id, pay: {} }, pid)).toBeNull();
    expect(preview(t, { t: 'play', card: 'nothing' }, pid)).toBeNull();
  });
});
