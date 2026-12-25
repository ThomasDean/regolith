// Hedgerow's screen: the pure helpers behind its layout, its words and its suggestions, over whole games.
import { beforeAll, describe, expect, it } from 'vitest';
import { apply } from '../src/kit/engine';
import {
  autoPay, BIRDS, engine, FORAGE, forageTotal, HOURS, layerOf, linksAt, links, previewLure, shortfall, songsAt, spacesFor, STATIONS, TURNS, type HAction, type HState, type Purse,
} from '../src/hedgerow/engine';
import {
  bestSpot, clear, example, freshLinks, giftParts, layout, movesOf, nudge, panelRoom, payments, placeOf, samePurse, singers, sinceYou, suggestGain, suggestGive, suggestStore, sum, threadsOf, turnsLeftFor,
} from '../src/hedgerow/ui/facts';

const seats = (n: number) => Array.from({ length: n }, (_, i) => ({ name: ['Ana', 'Bert', 'Cleo', 'Dov'][i], color: '#888', cpu: null }));

/** Every step of six games played with a mix of sensible and random moves. */
const GAMES: { before: HState; after: HState; action: HAction }[][] = [];
const steps = (see: (before: HState, after: HState, action: HAction) => void) => GAMES.forEach((g) => g.forEach((x) => see(x.before, x.after, x.action)));
beforeAll(() => {
  for (let n = 2; n <= 4; n++) for (let g = 0; g < 2; g++) {
    let s = engine.create(seats(n), { gentle: g === 1 }, 90 * n + g), k = n * 10 + g + 3;
    const game: typeof GAMES[number] = [];
    while (s.phase !== 'over') {
      const moves = engine.legal(s);
      k = (k * 48271) % 2147483647;
      const action = k % 4 ? engine.cpu(s, 'easy') : moves[k % moves.length], after = apply(engine, s, action);
      game.push({ before: s, after, action });
      s = after;
    }
    GAMES.push(game);
  }
}, 60_000);

describe('the hedge on the screen', () => {
  // the stage at 360x640, 390x844, 430x932 and 1280x800
  const STAGES = [[360, 322], [390, 474], [430, 560], [849, 748]];
  it('fits, with spaces big enough to tap', () => {
    for (const [W, H] of STAGES) {
      const g = layout(W, H), first = placeOf(g, 0), last = placeOf(g, 14);
      expect(first.x).toBeGreaterThanOrEqual(0);
      expect(first.y).toBeGreaterThanOrEqual(20);
      expect(last.x + g.cw).toBeLessThanOrEqual(W);
      expect(last.y + g.ch).toBeLessThanOrEqual(H - g.foot + 1);
      expect(Math.min(g.cw, g.ch)).toBeGreaterThanOrEqual(56);
    }
  });
  it('stays whole above the tallest panel, still big enough to tap', () => {
    for (const [W, H] of STAGES.slice(0, 3)) for (const free of [120, 160, 190]) {
      const g = layout(W, H), cover = panelRoom(g, free) - free;
      for (const c of [0, 40, cover * 0.7, cover]) {
        const { up, scale } = clear(g, c), top = placeOf(g, 0).y * scale - up, foot = (placeOf(g, 14).y + g.ch) * scale - up;
        expect(top).toBeGreaterThanOrEqual(3);
        expect(foot).toBeLessThanOrEqual(H - c + 1);
        expect(Math.min(g.cw, g.ch) * scale).toBeGreaterThanOrEqual(44);
      }
    }
  });
  it('has one thread for every link, all inside the stage', () => {
    const g = layout(390, 474);
    steps((_, s) => s.players.forEach((p) => {
      const ts = threadsOf(p, g);
      expect(ts.map((t) => t.key).sort()).toEqual(links(p).map((l) => `${l.space}:${l.why}`).sort());
      for (const { from, to } of ts) for (const at of [from, to]) { expect(at.x).toBeGreaterThanOrEqual(0); expect(at.x).toBeLessThanOrEqual(g.W); expect(at.y).toBeGreaterThan(0); expect(at.y).toBeLessThan(g.H); }
    }));
  });
  it('knows which threads are new', () => {
    steps((before, s, a) => {
      if (a.t !== 'lure') return;
      const pid = before.active, had = new Set(links(before.players[pid]).map((l) => `${l.space}:${l.why}`));
      expect([...freshLinks(s.events, pid)].sort()).toEqual(links(s.players[pid]).map((l) => `${l.space}:${l.why}`).filter((k) => !had.has(k)).sort());
    });
  });
});

describe('what it says', () => {
  it('reads every move out of the log, with its bird or its hour', () => {
    steps((before, s, a) => {
      const moves = movesOf(s, before.log.length, null);
      if (a.t === 'lure') expect(moves[0]).toMatchObject({ kind: 'lure', pid: before.active, card: a.card });
      if (a.t === 'call') expect(moves[0]).toMatchObject({ kind: 'call', pid: before.active, hour: a.hour });
    });
  });
  it('says exactly what each rival’s move brought you', () => {
    for (const game of GAMES) {
      const n = game[0].before.players.length, got = Array.from({ length: n }, () => ({ forage: {} as Purse, cards: 0 }));
      let passes = 0;
      for (const { before, after } of game) {
        if (before.active !== after.active && !before.choice) passes++;
        for (const e of after.events) {
          if ((e.e === 'gain' || e.e === 'draw') && e.pid !== before.active) {
            if (e.e === 'draw') got[e.pid].cards++;
            else FORAGE.forEach((f) => { if (e.got[f]) got[e.pid].forage[f] = (got[e.pid].forage[f] ?? 0) + e.got[f]!; });
          }
        }
        if (after.phase === 'over' || after.active === before.active) continue;
        const you = after.active, told = sinceYou(after, you).filter((m) => m.pid !== you), sums: Purse = {};
        FORAGE.forEach((f) => { sums[f] = told.reduce((k, m) => k + (m.you?.forage[f] ?? 0), 0); });
        // with no cards left to draw a shared card is a forage instead: only then may the two differ
        if (after.deck.length + after.discard.length > 0) {
          expect(samePurse(sums, got[you].forage), `${JSON.stringify(sums)} ${JSON.stringify(got[you].forage)}`).toBe(true);
          expect(told.reduce((k, m) => k + (m.you?.cards ?? 0), 0)).toBe(got[you].cards);
        }
        got[before.active] = { forage: {}, cards: 0 };
        got[you] = { forage: {}, cards: 0 };
      }
      expect(passes).toBeGreaterThan(0);
    }
  });
  it('never tells what somebody drew from the deck', () => {
    steps((before, s) => s.events.forEach((e) => {
      if (e.e !== 'draw' || e.from !== 'deck') return;
      const said = movesOf(s, before.log.length, null).map((m) => `${m.text} ${m.got ?? ''}`).join(' ');
      expect(said.toLowerCase()).not.toContain(BIRDS[e.card].name.toLowerCase());
    }));
  });
  it('counts down each player’s own turns', () => {
    for (const game of GAMES) for (let round = 1; round <= 4; round++) {
      const turns = game.filter((x) => x.before.round === round && (x.action.t === 'lure' || x.action.t === 'call'));
      const taken = game[0].before.players.map(() => 0);
      for (const { before } of turns) {
        before.players.forEach((p) => expect(turnsLeftFor(before, p.id)).toBe(TURNS[round - 1] - taken[p.id]));
        taken[before.active]++;
      }
    }
  });
  it('takes each hour’s gift from the engine’s own sentence', () => {
    for (const h of HOURS) { const parts = giftParts(h); expect(parts.length).toBeGreaterThan(0); parts.forEach((g) => expect(g.n).toBeGreaterThan(0)); }
  });
  it('counts who sings', () => {
    steps((_, s) => s.players.forEach((p) => HOURS.forEach((h) => expect(singers(p, h).reduce((n, x) => n + x.times, 0)).toBe(songsAt(p, h).length))));
  });
});

describe('what it suggests', () => {
  it('offers only exact payments you have, the engine’s own first', () => {
    steps((_, s) => {
      const p = s.players[s.active];
      for (const card of p.hand) {
        const all = payments(p, card), auto = autoPay(p, card);
        expect(all.length > 0).toBe(!!auto);
        if (auto) expect(samePurse(all[0], auto)).toBe(true);
        for (const x of all) { expect(shortfall(BIRDS[card].cost, x)).toBe(0); FORAGE.forEach((f) => expect(x[f] ?? 0).toBeLessThanOrEqual(p.forage[f])); }
      }
    });
  });
  it('starts every choice from a legal answer, and the steppers keep it legal', () => {
    let seen = 0;
    steps((s) => {
      const c = s.choice;
      if (!c) return;
      const p = s.players[c.pid];
      if (c.pick) {
        let mix = suggestGain(p, c.pick.of, c.pick.n);
        for (const f of c.pick.of) for (const by of [1, 1, -1] as const) {
          expect(c.options.some((o) => samePurse(o.gain!, mix))).toBe(true);
          mix = nudge(mix, c.pick.of, f, by, c.pick.n);
          expect(sum(mix)).toBe(c.pick.n);
        }
        seen++;
      }
      if (c.kind === 'store') expect(c.options[suggestStore(p, c.options)]).toBeTruthy();
      if (c.kind === 'swap') expect(p.forage[c.options[suggestGive(p, FORAGE.find((f) => c.gets?.[f]), c.options)].give!]).toBeGreaterThan(0);
    });
    expect(seen).toBeGreaterThan(20);
  });
  it('points to the best space for a card', () => {
    steps((_, s) => {
      if (s.phase === 'over' || s.choice || s.turn % 5) return;
      for (const card of s.players[s.active].hand) {
        const best = bestSpot(s, s.active, card), all = spacesFor(s.players[s.active], card).map((i) => previewLure(s, s.active, card, i).points);
        expect(best ? best.made.points : null).toBe(all.length ? Math.max(...all) : null);
      }
    });
  });
});

it('the rules’ worked example is true', () => {
  const p = example(), row = [0, 1, 2].map((i) => 2 * STATIONS + i);
  expect(row.map((i) => linksAt(p, i).length)).toEqual([2, 0, 1]);
  row.forEach((i) => expect(BIRDS[p.hedge[i]!.id].layers).toContain(layerOf(i)));
  expect(BIRDS[p.hedge[row[0]]!.id].ability.on).toBe('wake');
  expect(BIRDS[p.hedge[row[2]]!.id].company).toBeNull();
  expect(forageTotal(engine.create(seats(2), { gentle: false }, 1).players[0])).toBeGreaterThan(0);
});
