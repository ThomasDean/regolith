import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/kit/engine';
import { engine } from '../src/causeway/engine';
import { cpuAction } from '../src/causeway/engine/cpu';
import { allWorks, applyMut, charterDone, createGame, decider, legal, reveals, scoreOf, standings, view } from '../src/causeway/engine/game';
import { along, inside, LINK, linkMiddle, linkNear, LINKS, LINKS_AT, mapProblems, measure, OUTLINE, REGIONS, RIVERS, sections, TOWN, TOWN_R, TOWNS } from '../src/causeway/engine/map';
import { BAGS, CHARTERS, POST, sectionsBetween } from '../src/causeway/engine/mail';
import { longestLine, missing, network, regionsOf, routeFor } from '../src/causeway/engine/network';
import { bestPay, costOf, payFrom, payProblem, suitOf } from '../src/causeway/engine/pay';
import {
  CREW, DEALT, DECK_DRAW, HAND_LIMIT, KEEP_FIRST, LAST_PIECES, LINE_POINTS, LINK_POINTS, MAIL_OPEN, PER_SUIT, PIECES, PROSPECT, REGION_POINTS, START_HAND, TERRAINS, TOLL, WAGON_LOAD, WAGON_MAX, WAGON_START,
  type CAction, type CEvent, type CState, type Work,
} from '../src/causeway/engine/types';

const seats = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, color: '#888', cpu: null }));
/** A game past the opening, seat 0 first and to play. */
function table(n = 3, weather = false, seed = 1): CState {
  for (let k = seed; ; k += 1000) {
    const s = createGame(seats(n), { weather }, k);
    if (s.first !== 0) continue;
    while (s.choice) applyMut(s, { t: 'keep', ids: s.choice.kind === 'charters' ? s.choice.ids.slice(0, 2) : [] });
    return s;
  }
}
const ev = <T extends CEvent['t']>(s: CState, t: T) => s.events.filter((e) => e.t === t) as Extract<CEvent, { t: T }>[];
/** Gives a seat exactly these cards, swapping them in from wherever they are so the 70 stay whole. */
function hand(s: CState, pid: number, cards: Work[]) {
  const p = s.players[pid], piles = () => [s.deck, s.discard, ...s.wagons, ...s.players.map((x) => x.hand)];
  s.deck.push(...p.hand.splice(0));
  for (const c of cards) {
    const pile = piles().find((x) => x.includes(c))!, i = pile.indexOf(c);
    if (pile === s.deck) pile.splice(i, 1); else pile[i] = s.deck.splice(s.deck.findIndex((x) => !cards.includes(x)), 1)[0];
    p.hand.push(c);
  }
}
const of = (suit: string, n: number, from = 1) => Array.from({ length: n }, (_, i) => `${suit}-${i + from}`);
/** Lays track without a turn. */
const lay = (s: CState, pid: number, ...ids: string[]) => { for (const id of ids) s.built[id][s.built[id].indexOf(null)] = pid; };
const link = (terrain: string, length: number) => LINKS.find((l) => l.terrain === terrain && l.length === length)!;
const cards = (s: CState) => [...s.deck, ...s.discard, ...s.wagons.flat(), ...s.players.flatMap((p) => p.hand)].sort();
const bag = (a: string, b: string, points = 6) => ({ id: 'bag-1', a, b, points });
/** No mail anywhere, so builds only build. */
const noMail = (s: CState) => { s.mail = []; s.bagDeck = []; return s; };

describe('the map', () => {
  it('is sound: nothing touches, runs aground or is cut off, and the mix is right', () => expect(mapProblems()).toEqual([]));

  it('is Texas: towns lie where they should of one another', () => {
    const { elpaso, dalhart, brownsville, texarkana, houston, dallas, austin, sanantonio, galveston } = TOWN;
    expect(Math.min(...TOWNS.map((t) => t.x))).toBe(elpaso.x);
    expect(Math.min(...TOWNS.map((t) => t.y))).toBe(dalhart.y);
    expect(Math.max(...TOWNS.map((t) => t.y))).toBe(brownsville.y);
    expect(texarkana.x).toBeGreaterThan(dallas.x);
    expect(houston.y).toBeGreaterThan(dallas.y);
    expect(sanantonio.y).toBeGreaterThan(austin.y);
    expect(inside(OUTLINE, galveston.x, galveston.y)).toBe(false); // on its island
    expect(REGIONS).toHaveLength(7);
    expect(RIVERS.length).toBeGreaterThan(5);
  });

  it('gives drawing and tapping what they need', () => {
    for (const l of LINKS) {
      const m = measure(l), parts = sections(l);
      expect(m.pts[0]).toEqual([TOWN[l.a].x, TOWN[l.a].y]);
      expect(along(l, m.total).x).toBeCloseTo(TOWN[l.b].x);
      expect(parts).toHaveLength(l.length);
      expect(parts[0].from).toBe(TOWN_R);
      expect(parts.at(-1)!.to).toBeCloseTo(m.total - TOWN_R);
      const c = linkMiddle(l);
      expect(linkNear(c.x, c.y)).toBe(l);
    }
    expect(linkNear(2, 100)).toBeNull();
  });
});

describe('the post', () => {
  it('has its bags and charters, no two alike and none between neighbours', () => {
    expect(BAGS).toHaveLength(40);
    expect(CHARTERS.length).toBeGreaterThanOrEqual(35);
    const all = [...BAGS, ...CHARTERS], pair = (p: { a: string; b: string }) => [p.a, p.b].sort().join();
    expect(new Set(all.map(pair)).size).toBe(all.length);
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    for (const p of all) expect(LINKS_AT[p.a].some((l) => l.a === p.b || l.b === p.b), p.id).toBe(false);
    for (const t of TOWNS) { const n = all.filter((p) => p.a === t.id || p.b === t.id).length; expect(n, t.name).toBeGreaterThanOrEqual(3); expect(n, t.name).toBeLessThanOrEqual(7); }
  });
  it('pays by distance', () => {
    for (const p of BAGS) expect(Math.abs(p.points - sectionsBetween(p.a, p.b)), p.id).toBeLessThanOrEqual(1);
    for (const p of CHARTERS) { const d = sectionsBetween(p.a, p.b); expect(p.points, p.id).toBeGreaterThan(d); expect(p.points, p.id).toBeLessThanOrEqual(d + 3); }
  });
});

describe('setting up', () => {
  it('deals the cards, bags and charters', () => {
    const s = createGame(seats(4), { weather: false }, 9);
    expect(allWorks()).toHaveLength(TERRAINS.length * PER_SUIT + CREW);
    expect(cards(s)).toEqual(allWorks().sort());
    expect(s.wagons.map((w) => w.length)).toEqual([WAGON_START, WAGON_START, WAGON_START]);
    expect(s.mail).toHaveLength(MAIL_OPEN);
    s.players.forEach((p) => { expect(p.pieces).toBe(PIECES); expect(p.charters).toHaveLength(DEALT); });
    expect(s.weather).toBeNull();
    // whoever goes later starts with a card more
    expect(s.players.map((_, i) => s.players[(s.first + i) % 4].hand.length)).toEqual(START_HAND);
  });

  it('has everyone choose charters in turn, first player first', () => {
    const s = createGame(seats(3), { weather: false }, 4), order: number[] = [];
    while (s.choice) {
      const c = s.choice;
      if (c.kind !== 'charters') throw new Error('wrong choice');
      expect(c).toMatchObject({ opening: true, min: KEEP_FIRST });
      order.push(c.pid);
      expect(() => applyMut(structuredClone(s), { t: 'gather', from: 0 })).toThrow(/which charters/);
      expect(() => applyMut(structuredClone(s), { t: 'keep', ids: c.ids.slice(0, 1) })).toThrow(/at least 2/);
      expect(() => applyMut(structuredClone(s), { t: 'keep', ids: [c.ids[0], c.ids[0]] })).toThrow(/twice/);
      expect(() => applyMut(structuredClone(s), { t: 'keep', ids: [c.ids[0], 'charter-x'] })).toThrow(/don’t have/);
      applyMut(s, { t: 'keep', ids: c.ids.slice(0, 2 + (order.length % 2)) });
    }
    expect(order).toEqual([0, 1, 2].map((i) => (s.first + i) % 3));
    expect(decider(s)).toBe(s.first);
    expect(s.round).toBe(1);
    expect(s.charterDeck.length + s.players.reduce((n, p) => n + p.charters.length, 0)).toBe(CHARTERS.length);
    expect(s.players.every((p) => p.charters.every((c) => c.kept))).toBe(true);
  });
});

describe('gathering', () => {
  it('takes everything on a wagon and loads it again', () => {
    const s = table();
    s.wagons[1].push(s.deck.pop()!, s.deck.pop()!);
    const load = [...s.wagons[1]], had = s.players[0].hand.length;
    applyMut(s, { t: 'gather', from: 1 });
    expect(s.players[0].hand).toHaveLength(had + 4);
    expect(s.players[0].hand.slice(-4)).toEqual(load);
    expect(s.wagons[1]).toHaveLength(WAGON_LOAD);
    expect(s.taken).toEqual([false, true, false]);
    expect(ev(s, 'gather')[0]).toMatchObject({ pid: 0, from: 1, cards: load });
    expect(ev(s, 'load')[0]).toMatchObject({ wagon: 1, why: 'emptied', cards: s.wagons[1] });
    expect(s.active).toBe(1);
  });

  it('draws from the deck, and only the drawer sees what', () => {
    const s = table(), top = s.deck.slice(-DECK_DRAW).reverse();
    applyMut(s, { t: 'gather', from: 'deck' });
    expect(s.players[0].hand.slice(-DECK_DRAW)).toEqual(top);
    expect(ev(view(s, 0), 'gather')[0].cards).toEqual(top);
    expect(ev(view(s, 1), 'gather')[0].cards).toEqual(top.map(() => '?'));
  });

  it('adds a card at the day’s end to each wagon nobody took, up to four', () => {
    const s = table(2);
    applyMut(s, { t: 'gather', from: 0 });
    applyMut(s, { t: 'gather', from: 'deck' });
    expect(s.round).toBe(2);
    expect(s.wagons.map((w) => w.length)).toEqual([WAGON_LOAD, WAGON_START + 1, WAGON_START + 1]);
    expect(ev(s, 'load').map((e) => [e.wagon, e.why, e.cards.length])).toEqual([[1, 'waiting', 1], [2, 'waiting', 1]]);
    expect(s.events.at(-1)).toMatchObject({ t: 'day', round: 2, weather: null });
    expect(s.taken).toEqual([false, false, false]);
    for (let i = 0; i < 6; i++) applyMut(s, { t: 'gather', from: 0 });
    expect(s.wagons.map((w) => w.length)).toEqual([WAGON_LOAD, WAGON_MAX, WAGON_MAX]);
  });

  it('stops at the hand limit', () => {
    const s = table();
    hand(s, 0, [...of('pines', 7), ...of('hills', HAND_LIMIT - 7)]);
    applyMut(s, { t: 'gather', from: 'deck' });
    const n = DECK_DRAW;
    expect(s.choice).toEqual({ kind: 'discard', pid: 0, n });
    expect(decider(s)).toBe(0);
    expect(() => applyMut(structuredClone(s), { t: 'prospect' })).toThrow(/put back/);
    expect(() => applyMut(structuredClone(s), { t: 'discard', cards: of('pines', n + 1) })).toThrow(/exactly/);
    expect(() => applyMut(structuredClone(s), { t: 'discard', cards: Array(n).fill('pines-1') })).toThrow(/twice/);
    for (const a of legal(s)) expect(() => applyMut(structuredClone(s), a)).not.toThrow();
    applyMut(s, { t: 'discard', cards: of('pines', n) });
    expect(s.players[0].hand).toHaveLength(HAND_LIMIT);
    expect(s.active).toBe(1);
    expect(() => applyMut(s, { t: 'discard', cards: [] })).toThrow(/don’t need/);
  });

  it('turns the played cards into a new deck when the old one runs out', () => {
    const s = table();
    s.discard = s.deck.splice(1);
    applyMut(s, { t: 'gather', from: 'deck' });
    expect(ev(s, 'reshuffle')).toHaveLength(1);
    expect(s.events[0].t).toBe('reshuffle');
    expect(cards(s)).toEqual(allWorks().sort());
  });

  it('refuses wagons that aren’t there', () => {
    const s = table();
    for (const from of [3, -1, 1.5, '0', undefined, null]) expect(() => applyMut(s, { t: 'gather', from } as unknown as CAction)).toThrow(/wagon/);
  });
});

describe('paying for a link', () => {
  const s = table();
  for (const n of [1, 2, 3, 4, 5]) for (const t of [...TERRAINS, 'open']) {
    const l = link(t, n);
    if (!l) continue;
    it(`takes ${n} for ${n === 1 ? 'a' : 'an'} ${t} link of ${n}, with crew for all but one`, () => {
      const suit = t === 'open' ? 'pines' : t, wrong = suit === 'hills' ? 'coast' : 'hills';
      for (let crew = 0; crew < n; crew++) expect(payProblem(s, l, [...of(suit, n - crew), ...of('crew', crew)])).toBeNull();
      expect(payProblem(s, l, of('crew', n))).toMatch(/Crew can’t build alone/);
      expect(payProblem(s, l, of(suit, n + 1))).toMatch(/takes/);
      expect(payProblem(s, l, of(suit, n - 1))).toMatch(/takes/);
      if (n > 1) expect(payProblem(s, l, [...of(suit, n - 1), `${wrong}-1`])).toMatch(t === 'open' ? /only one/ : /takes/);
      if (t !== 'open') expect(payProblem(s, l, of(wrong, n))).toMatch(/takes/);
      expect(payProblem(s, l, Array(n).fill('gold-1'))).toMatch(/works cards/);
    });
  }

  it('chooses the fewest crew, and spends the smallest pile that will do on open country', () => {
    const pines3 = link('pines', 3), open = LINKS.find((l) => l.terrain === 'open' && l.length === 3)!;
    expect(payFrom(s, [...of('crew', 2), ...of('pines', 4)], pines3).cards).toEqual(of('pines', 3));
    expect(payFrom(s, [...of('crew', 2), ...of('pines', 2)], pines3).cards).toEqual([...of('pines', 2), 'crew-1']);
    expect(payFrom(s, [...of('crew', 3), ...of('hills', 5)], pines3)).toMatchObject({ cards: null, why: expect.stringMatching(/no Pines/) });
    expect(payFrom(s, [...of('crew', 1), ...of('pines', 1)], pines3)).toMatchObject({ cards: null, why: expect.stringMatching(/takes 3 Pines; you have 1 and 1 crew/) });
    expect(payFrom(s, [...of('coast', 6), ...of('pines', 3), ...of('hills', 2), 'crew-1'], open).cards).toEqual(of('pines', 3));
    expect(payFrom(s, of('crew', 5), open)).toMatchObject({ cards: null, why: expect.stringMatching(/crew/) });
  });

  it('agrees with the check on every hand it’s given', () => {
    const g = table(3, true, 31);
    for (let k = 0; k < 40; k++) {
      const h = allWorks().filter((_, i) => (i * 7919 + k * 104729) % 97 < 14);
      for (const l of LINKS) {
        const pay = payFrom(g, h, l);
        if (pay.cards) { expect(payProblem(g, l, pay.cards)).toBeNull(); expect(pay.cards.every((c) => h.includes(c))).toBe(true); expect(new Set(pay.cards).size).toBe(pay.cards.length); continue; }
        // nothing would have worked: no suit has enough with all the crew
        const crew = h.filter((c) => suitOf(c) === 'crew').length;
        for (const t of l.terrain === 'open' ? TERRAINS : [l.terrain]) { const n = h.filter((c) => suitOf(c) === t).length; expect(n === 0 || n + crew < costOf(g, l.id)).toBe(true); }
      }
    }
  });
});

describe('building', () => {
  it('lays the link, scores it and spends the cards', () => {
    for (const n of [1, 2, 3, 4, 5]) {
      const s = noMail(table()), l = LINKS.find((x) => x.length === n && x.terrain !== 'open')!, pay = of(l.terrain, n);
      hand(s, 0, [...pay, 'crew-1']);
      applyMut(s, { t: 'build', link: l.id, slot: 0, cards: pay });
      const p = s.players[0];
      expect(s.built[l.id][0]).toBe(0);
      expect(p.points.links).toBe(LINK_POINTS[n]);
      expect(p.pieces).toBe(PIECES - n);
      expect(p.hand).toEqual(['crew-1']);
      expect(s.discard).toEqual(expect.arrayContaining(pay));
      expect(ev(s, 'build')).toEqual([{ t: 'build', pid: 0, link: l.id, slot: 0, cards: pay, points: LINK_POINTS[n], pieces: PIECES - n }]);
      expect(cards(s)).toEqual(allWorks().sort());
    }
  });

  it('lets two companies share a double link, but not one company twice', () => {
    const s = noMail(table()), l = LINKS.find((x) => x.slots === 2 && x.terrain !== 'open')!, n = l.length;
    hand(s, 0, of(l.terrain, 2 * n));
    hand(s, 1, of(l.terrain, n, 2 * n + 1));
    hand(s, 2, of('crew', 1));
    applyMut(s, { t: 'build', link: l.id, slot: 1, cards: of(l.terrain, n) });
    expect(s.built[l.id]).toEqual([null, 0]);
    expect(() => applyMut(s, { t: 'build', link: l.id, slot: 1, cards: of(l.terrain, n, 2 * n + 1) })).toThrow(/other/);
    expect(legal(s)).toContainEqual({ t: 'build', link: l.id, slot: 0, cards: of(l.terrain, n, 2 * n + 1) });
    applyMut(s, { t: 'build', link: l.id, slot: 0, cards: of(l.terrain, n, 2 * n + 1) });
    applyMut(s, { t: 'gather', from: 'deck' });
    expect(s.active).toBe(0);
    expect(() => applyMut(s, { t: 'build', link: l.id, slot: 0, cards: of(l.terrain, n, n + 1) })).toThrow(/already built/);
    expect(bestPay(s, 0, l.id)).toMatchObject({ cards: null, why: expect.stringMatching(/You have already built/) });
  });

  it('explains what’s wrong, and changes nothing', () => {
    const s = table(), l = link('hills', 4), before = JSON.stringify(s);
    const bad = (a: unknown, why: RegExp) => { expect(() => applyMut(s, a as CAction)).toThrow(why); expect(JSON.stringify(s)).toBe(before); };
    bad({ t: 'build', link: 'nowhere', slot: 0, cards: [] }, /no such link/);
    bad({ t: 'build', link: '__proto__', slot: 0, cards: [] }, /no such link/);
    bad({ t: 'build', link: l.id, slot: 1, cards: [] }, /no such track/);
    bad({ t: 'build', link: l.id, slot: 0 }, /Choose the cards/);
    bad({ t: 'build', link: l.id, slot: 0, cards: s.deck.slice(0, 4) }, /don’t have/);
    bad({ t: 'build', link: l.id, slot: 0, cards: [] }, /takes 4 Hills; you chose 0/);
    bad({ t: 'keep', ids: [] }, /no charters to choose/);
    s.players[0].pieces = 3;
    expect(bestPay(s, 0, l.id)).toMatchObject({ why: expect.stringMatching(/needs 4 pieces and you have 3/) });
  });

  it('has weather that makes one country cheaper and another dearer', () => {
    const s = noMail(table(3, true));
    s.weather = { fair: 'pines', foul: 'desert', next: { fair: 'hills', foul: 'coast' } };
    expect(costOf(s, link('pines', 1).id)).toBe(1);
    expect(costOf(s, link('pines', 3).id)).toBe(2);
    expect(costOf(s, link('desert', 5).id)).toBe(6);
    expect(costOf(s, link('hills', 3).id)).toBe(3);
    expect(costOf(s, link('open', 3).id)).toBe(3);
    const l = link('pines', 3);
    hand(s, 0, of('pines', 3));
    expect(() => applyMut(structuredClone(s), { t: 'build', link: l.id, slot: 0, cards: of('pines', 3) })).toThrow(/takes 2 Pines; you chose 3/);
    applyMut(s, { t: 'build', link: l.id, slot: 0, cards: of('pines', 2) });
    expect(s.players[0]).toMatchObject({ pieces: PIECES - 3 });
    expect(s.players[0].points.links).toBe(LINK_POINTS[3]);
    applyMut(s, { t: 'gather', from: 'deck' });
    applyMut(s, { t: 'gather', from: 'deck' });
    expect(s.weather).toMatchObject({ fair: 'hills', foul: 'coast' });
    expect(ev(s, 'day')[0].weather).toEqual(s.weather);
    for (let i = 0; i < 60; i++) {
      const w = s.weather!;
      expect(w.fair).not.toBe(w.foul);
      expect(w.next.fair).not.toBe(w.next.foul);
      expect(w.next.fair).not.toBe(w.fair);
      expect(w.next.foul).not.toBe(w.foul);
      applyMut(s, s.choice ? legal(s)[0] : { t: 'gather', from: 'deck' });
    }
  });
});

describe('mail', () => {
  // Dallas – Tyler – Lufkin – Beaumont, all pines
  const [A, B, C] = ['dallas-tyler', 'tyler-lufkin', 'lufkin-beaumont'];
  const last = LINK[B];
  const finishTo = (s: CState, pid: number) => { hand(s, pid, of('pines', last.length)); applyMut(s, { t: 'build', link: B, slot: 0, cards: of('pines', last.length) }); };

  it('delivers when a build joins the towns, and fills the place', () => {
    const s = table();
    lay(s, 0, A);
    s.mail = [bag('beaumont', 'elpaso'), bag('lufkin', 'dallas', 5)];
    s.bagDeck = ['bag-9'];
    finishTo(s, 0);
    const p = s.players[0], e = ev(s, 'mail')[0];
    expect(p.points.mail).toBe(5);
    expect(p.bags).toEqual(['bag-1']);
    expect(e).toMatchObject({ pid: 0, place: 1, points: 5, toll: null });
    expect(e.route.map((r) => [r.from, r.to, r.link, r.owner])).toEqual([['lufkin', 'tyler', B, 0], ['tyler', 'dallas', A, 0]]);
    expect(ev(s, 'bag')).toEqual([{ t: 'bag', place: 1, bag: 'bag-9' }]);
    expect(s.mail.map((m) => m.id)).toEqual(['bag-1', 'bag-9']);
    expect(s.events.map((x) => x.t)).toEqual(['build', 'mail', 'bag']);
  });

  it('leaves a new bag that’s already joined until the next build', () => {
    const s = table(2);
    s.bagDeck = [BAGS[0].id];
    POST[BAGS[0].id] = { ...BAGS[0], a: 'dallas', b: 'tyler' }; // as if this one lay on the line
    try {
      lay(s, 0, A);
      s.mail = [bag('dallas', 'lufkin')];
      finishTo(s, 0);
      expect(s.players[0].bags).toHaveLength(1);
      expect(s.mail).toHaveLength(1);
      applyMut(s, { t: 'gather', from: 'deck' });
      applyMut(s, { t: 'gather', from: 'deck' });
      expect(s.players[0].bags).toHaveLength(1);
      applyMut(s, { t: 'gather', from: 'deck' });
      hand(s, 0, of('hills', 1));
      applyMut(s, { t: 'build', link: link('hills', 1).id, slot: 0, cards: of('hills', 1) });
      expect(s.players[0].bags).toHaveLength(2);
      expect(s.mail).toHaveLength(0);
    } finally { POST[BAGS[0].id] = BAGS[0]; }
  });

  it('may cross one rival link for each bag, which pays its owner', () => {
    const s = table();
    lay(s, 0, A);
    lay(s, 1, C);
    s.mail = [bag('dallas', 'beaumont', 9), bag('beaumont', 'dallas', 4)];
    s.bagDeck = [];
    finishTo(s, 0);
    expect(s.players[0].points.mail).toBe(13);
    expect(s.players[1].points.tolls).toBe(2 * TOLL);
    const e = ev(s, 'mail')[0];
    expect(e.toll).toEqual({ pid: 1, link: C, points: TOLL });
    expect(e.route.map((r) => r.owner)).toEqual([0, 0, 1]);
    expect(e.route.at(-1)).toMatchObject({ from: 'lufkin', to: 'beaumont' });
  });

  it('can’t cross two, and never uses a rival’s link it doesn’t need', () => {
    const s = table();
    lay(s, 0, A);
    lay(s, 1, B, C);
    expect(routeFor(s, 0, 'dallas', 'beaumont')).toBeNull();
    expect(routeFor(s, 0, 'dallas', 'lufkin')?.toll).toMatchObject({ pid: 1, link: B });
    expect(routeFor(s, 0, 'dallas', 'lufkin', false)).toBeNull();
    expect(routeFor(s, 2, 'dallas', 'tyler')).toBeNull(); // none of the way is their own
    expect(routeFor(s, 0, 'dallas', 'tyler')?.toll).toBeNull();
    // the long way round on its own track beats a rival's short cut
    lay(s, 0, 'tyler-huntsville', 'lufkin-huntsville');
    const r = routeFor(s, 0, 'dallas', 'lufkin')!;
    expect(r.toll).toBeNull();
    expect(r.steps.map((x) => x.to)).toEqual(['tyler', 'huntsville', 'lufkin']);
  });

  it('says what track is still missing between two towns', () => {
    const s = table();
    expect(missing(s, 0, 'dallas', 'lufkin')).toEqual([A, B]);
    lay(s, 0, A);
    expect(missing(s, 0, 'dallas', 'lufkin')).toEqual([B]);
    lay(s, 1, B);
    // the straight way is taken: round by Huntsville or Texarkana, whichever is shorter
    const round = missing(s, 0, 'dallas', 'lufkin')!, n = round.reduce((x, id) => x + LINK[id].length, 0);
    expect(round).not.toContain(B);
    expect(n).toBeGreaterThan(LINK[B].length);
    lay(s, 0, ...round);
    expect(missing(s, 0, 'dallas', 'lufkin')).toEqual([]);
    for (const l of LINKS_AT.elpaso) for (let i = 0; i < l.slots; i++) lay(s, 1 + i, l.id);
    expect(missing(s, 0, 'dallas', 'elpaso')).toBeNull();
    for (const p of CHARTERS) expect(missing(table(2), 0, p.a, p.b)!.reduce((x, id) => x + LINK[id].length, 0)).toBe(sectionsBetween(p.a, p.b));
  });

  it('pays the rival who’s behind when two could carry it', () => {
    const s = table();
    lay(s, 0, A, 'huntsville-beaumont');
    lay(s, 1, 'tyler-huntsville');
    lay(s, 2, 'tyler-lufkin');
    lay(s, 0, C);
    s.players[1].points.links = 20;
    expect(routeFor(s, 0, 'dallas', 'beaumont')?.toll?.pid).toBe(2);
    s.players[2].points.links = 30;
    expect(routeFor(s, 0, 'dallas', 'beaumont')?.toll?.pid).toBe(1);
  });
});

describe('prospecting', () => {
  it('draws three and keeps at least one; the rest go under the deck', () => {
    const s = table(), left = s.charterDeck.length, top = s.charterDeck.slice(-PROSPECT).reverse();
    applyMut(s, { t: 'prospect' });
    expect(s.choice).toEqual({ kind: 'charters', pid: 0, ids: top, min: 1, opening: false });
    expect(s.players[0].charters.filter((c) => !c.kept).map((c) => c.id)).toEqual(top);
    expect(() => applyMut(structuredClone(s), { t: 'keep', ids: [] })).toThrow(/at least 1/);
    expect(legal(s)).toHaveLength(7);
    applyMut(s, { t: 'keep', ids: [top[1]] });
    expect(ev(s, 'kept')[0]).toEqual({ t: 'kept', pid: 0, ids: [top[1]], returned: 2 });
    expect(s.players[0].charters).toHaveLength(3);
    expect(s.charterDeck).toHaveLength(left - 1);
    expect(s.charterDeck.slice(0, 2).sort()).toEqual([top[0], top[2]].sort());
    expect(s.active).toBe(1);
  });
  it('isn’t offered when there are none left', () => {
    const s = table();
    s.charterDeck = [];
    expect(legal(s).some((a) => a.t === 'prospect')).toBe(false);
    expect(() => applyMut(s, { t: 'prospect' })).toThrow(/no charters left/);
  });
});

describe('the end', () => {
  const gatherOn = (s: CState) => applyMut(s, s.choice ? legal(s)[0] : { t: 'gather', from: 'deck' });

  it.each([0, 1, 2])('finishes the day and plays one more when seat %i runs down, so all have equal turns', (who) => {
    const s = noMail(table()), turns = [0, 0, 0];
    const l = link('pines', 1);
    while (s.active !== who) { turns[s.active]++; applyMut(s, { t: 'gather', from: 'deck' }); }
    s.players[who].pieces = LAST_PIECES + 1;
    hand(s, who, of('pines', 1));
    turns[who]++;
    applyMut(s, { t: 'build', link: l.id, slot: 0, cards: of('pines', 1) });
    expect(ev(s, 'lastLap')).toEqual([{ t: 'lastLap', pid: who, pieces: LAST_PIECES, turns: s.lastLap }]);
    expect(s.lastLap).toBe(2 - who + 3);
    while (s.phase !== 'over') { if (!s.choice) turns[s.active]++; gatherOn(s); }
    expect(turns).toEqual([2, 2, 2]);
    expect(s.events.at(-1)!.t).toBe('over');
    expect(legal(s)).toEqual([]);
    expect(() => applyMut(s, { t: 'gather', from: 'deck' })).toThrow(/over/);
  });

  function end(set: (s: CState) => void, n = 3): CState {
    const s = noMail(table(n));
    s.players.forEach((p) => { p.charters = []; });
    set(s);
    s.lastLap = 1;
    applyMut(s, { t: 'gather', from: 'deck' });
    while (s.phase !== 'over') gatherOn(s);
    return s;
  }

  it('pays finished charters and charges half for the rest', () => {
    const near = CHARTERS.find((c) => c.points % 2)!, far = CHARTERS.find((c) => c.id !== near.id)!;
    const s = end((g) => {
      g.players[0].charters = [{ id: near.id, kept: true }, { id: far.id, kept: true }];
      g.players[1].charters = [{ id: near.id, kept: true }];
      // seat 0 joins one; seat 1 has all of that but for one link, which is seat 0's: running rights don't count here
      const way = path(near.a, near.b);
      lay(g, 0, ...way);
      for (const id of way.slice(1)) g.built[id] = [0, 1];
      expect(charterDone(g, 0, near.id)).toBe(true);
    });
    const e = ev(s, 'charter');
    expect(e[0]).toMatchObject({ pid: 0, id: near.id, done: true, points: near.points });
    expect(e[0].route.length).toBeGreaterThan(1);
    expect(e[2]).toMatchObject({ pid: 1, id: near.id, done: false, points: -Math.floor(near.points / 2), route: [] });
    expect(s.players[1].points.charters).toBe(-Math.floor(near.points / 2));
  });

  it('counts the regions one joined-up part of a network reaches', () => {
    const s = end((g) => {
      lay(g, 0, 'lubbock-midland', 'midland-sanangelo', 'sanangelo-kerrville'); // Panhandle, West, Hill
      lay(g, 0, 'houston-galveston'); // Gulf, but on its own
      lay(g, 1, 'dallas-tyler', 'tyler-huntsville'); // North, Piney
    });
    expect(regionsOf(s, 0)).toEqual(['panhandle', 'west', 'hill']);
    expect(network(s, 0).parts).toHaveLength(2);
    expect(s.players.map((p) => p.points.regions)).toEqual([REGION_POINTS[3], 0, 0]);
    expect(REGION_POINTS.slice(3)).toEqual([3, 6, 10, 15, 21]);
  });

  it('gives the longest line to its leaders, all of it to each if they tie', () => {
    const tie = end((g) => { lay(g, 0, 'elpaso-vanhorn', 'vanhorn-pecos'); lay(g, 1, 'dalhart-lubbock'); });
    const n = (id: string) => LINK[id].length;
    expect(n('elpaso-vanhorn') + n('vanhorn-pecos')).toBe(n('dalhart-lubbock'));
    expect(tie.players.map((p) => p.points.line)).toEqual([LINE_POINTS, LINE_POINTS, 0]);
    expect(end(() => {}).players.map((p) => p.points.line)).toEqual([0, 0, 0]);
  });

  it('finds the longest line through loops and forks', () => {
    const s = table();
    // a triangle with a tail: the whole of it is one line, starting from the tail
    lay(s, 0, 'dallas-tyler', 'tyler-lufkin', 'lufkin-huntsville', 'tyler-huntsville');
    const all = ['dallas-tyler', 'tyler-lufkin', 'lufkin-huntsville', 'tyler-huntsville'].reduce((k, id) => k + LINK[id].length, 0);
    expect(longestLine(s, 0)).toMatchObject({ sections: all });
    // a fork: only the two longest arms count
    lay(s, 1, 'lubbock-midland', 'midland-pecos', 'midland-abilene');
    const arms = ['lubbock-midland', 'midland-pecos', 'midland-abilene'].map((id) => LINK[id].length).sort((a, b) => b - a);
    expect(longestLine(s, 1).sections).toBe(arms[0] + arms[1]);
    // it matches a plain search on random networks
    for (let k = 0; k < 25; k++) {
      const g = table(2, false, 50 + k), ids = LINKS.filter((_, i) => (i * 31 + k * 17) % 13 < 2).map((l) => l.id);
      lay(g, 0, ...ids);
      const slow = (t: string, used: string[]): number => Math.max(0, ...LINKS_AT[t].filter((l) => ids.includes(l.id) && !used.includes(l.id)).map((l) => l.length + slow(l.a === t ? l.b : l.a, [...used, l.id])));
      const got = longestLine(g, 0);
      expect(got.sections).toBe(Math.max(...TOWNS.map((t) => slow(t.id, []))));
      expect(new Set(got.links).size).toBe(got.links.length);
      expect(got.links.reduce((x, id) => x + LINK[id].length, 0)).toBe(got.sections);
    }
  });

  it('breaks ties by mailbags, then cards in hand', () => {
    const s = table();
    s.players.forEach((p) => { p.points.links = 10; p.hand = p.hand.slice(0, 2); });
    s.players[1].bags = ['bag-1', 'bag-2'];
    s.players[2].hand = s.players[2].hand.concat(s.deck.slice(0, 3));
    expect(standings(s).map((x) => x.pid)).toEqual([1, 2, 0]);
    s.players[0].points.links = 11;
    expect(standings(s)[0].pid).toBe(0);
    engine.forfeitMut(s, 0);
    expect(standings(s).at(-1)!.pid).toBe(0);
    expect(s.events).toEqual([{ t: 'forfeit', pid: 0 }]);
  });
});

/** The links of a shortest way on the empty map. */
function path(a: string, b: string): string[] {
  const s = createGame(seats(2), { weather: false }, 1);
  for (const l of LINKS) s.built[l.id] = [0];
  return routeFor(s, 0, a, b, false)!.steps.map((x) => x.link);
}

describe('secrets', () => {
  it('shows a seat its own cards and charters and nobody else’s', () => {
    const s = createGame(seats(3), { weather: true }, 77);
    const check = () => {
      for (const seat of [-1, 0, 1, 2]) {
        const v = view(s, seat);
        expect(view(v, seat)).toEqual(v);
        expect(v.rng).toBe(0);
        expect([...v.deck, ...v.bagDeck, ...v.charterDeck].every((x) => x === '?')).toBe(true);
        expect(v.deck).toHaveLength(s.deck.length);
        // whatever is secret from this seat appears nowhere in what it's sent
        const text = JSON.stringify({ ...v, log: v.log }), secret = [...s.deck, ...s.players.filter((p) => p.id !== seat).flatMap((p) => p.hand)];
        const open = new Set([...s.wagons.flat(), ...s.discard, ...s.events.flatMap((e) => (e.t === 'build' || e.t === 'load' || (e.t === 'gather' && e.from !== 'deck') ? e.cards : []))]);
        for (const c of secret) if (!open.has(c)) expect(text, `${c} to ${seat}`).not.toContain(`"${c}"`);
        for (const p of s.players) {
          if (p.id === seat) { expect(v.players[p.id].hand).toEqual(p.hand); expect(v.players[p.id].charters).toEqual(p.charters); continue; }
          expect(v.players[p.id].hand).toEqual(p.hand.map(() => '?'));
          if (s.phase !== 'over') for (const c of p.charters) expect(text).not.toContain(`"${c.id}"`);
        }
        for (const c of s.charterDeck) if (!s.events.some((e) => (e.t === 'charters' || e.t === 'kept') && e.pid === seat)) expect(text).not.toContain(`"${c}"`);
      }
    };
    check();
    for (let k = 1; s.phase !== 'over'; k = (k * 48271) % 2147483647) { const m = legal(s); applyMut(s, m[k % m.length]); check(); }
    // at the end the charters are turned up
    expect(view(s, 0).players[1].charters).toEqual(s.players[1].charters);
  });

  it('knows when a move showed something new', () => {
    const s = noMail(table());
    const after = (a: CAction) => { const n = structuredClone(s); applyMut(n, a); return n; };
    const l = link('pines', 1);
    hand(s, 0, [...of('pines', 7), ...of('hills', 7)]);
    expect(reveals(s, after({ t: 'build', link: l.id, slot: 0, cards: ['pines-1'] }))).toBe(false);
    expect(reveals(s, after({ t: 'gather', from: 0 }))).toBe(true);
    expect(reveals(s, after({ t: 'gather', from: 'deck' }))).toBe(true);
    const looking = after({ t: 'prospect' }), kept = structuredClone(looking);
    expect(reveals(s, looking)).toBe(true);
    applyMut(kept, legal(kept)[0]);
    expect(reveals(looking, kept)).toBe(false);
  });
});

describe('whole games', () => {
  it('keeps every card, piece and point accounted for, and never leaves anyone stuck', () => {
    for (let g = 0; g < 24; g++) {
      const n = 2 + (g % 3), s = createGame(seats(n), { weather: g % 2 === 1 }, 300 + g);
      let k = g + 1;
      for (let i = 0; s.phase !== 'over'; i++) {
        expect(i).toBeLessThan(3000);
        const moves = legal(s);
        expect(moves.length).toBeGreaterThan(0);
        if (!s.choice) expect(moves.some((a) => a.t === 'gather')).toBe(true);
        k = (k * 48271) % 2147483647;
        const turn = s.turn;
        applyMut(s, moves[k % moves.length]);
        expect(s.turn).toBe(turn + 1);
        if (i % 5) continue;
        expect(cards(s)).toEqual(allWorks().sort());
        for (const p of s.players) {
          expect(p.pieces).toBe(PIECES - network(s, p.id).links.reduce((x, id) => x + LINK[id].length, 0));
          expect(p.pieces).toBeGreaterThanOrEqual(0);
          if (s.choice?.kind !== 'discard' || s.choice.pid !== p.id) expect(p.hand.length).toBeLessThanOrEqual(HAND_LIMIT);
        }
        for (const l of LINKS) { const x = s.built[l.id].filter((v) => v !== null); expect(new Set(x).size).toBe(x.length); }
        const seen = [...s.mail.map((b) => b.id), ...s.bagDeck, ...s.players.flatMap((p) => p.bags)];
        expect(seen.sort()).toEqual(BAGS.map((b) => b.id).sort());
        expect(JSON.parse(JSON.stringify(s))).toEqual(s);
        expect(JSON.stringify(s).length).toBeLessThan(60000);
      }
      for (const p of s.players) expect(scoreOf(p)).toBe(standings(s).find((x) => x.pid === p.id)!.total);
      const tolls = s.players.reduce((x, p) => x + p.points.tolls, 0);
      expect(tolls % TOLL).toBe(0);
    }
  }, 60000);

  it('never gets stuck even when everyone hoards', () => {
    const s = createGame(seats(4), { weather: false }, 8);
    for (let i = 0; i < 400; i++) {
      const m = legal(s).filter((a) => a.t !== 'build');
      const big = m.filter((a) => a.t === 'gather').sort((a, b) => (b.t === 'gather' && b.from !== 'deck' ? s.wagons[b.from].length : 0) - (a.t === 'gather' && a.from !== 'deck' ? s.wagons[a.from].length : 0))[0];
      applyMut(s, big ?? m[0]);
      expect(cards(s)).toHaveLength(allWorks().length);
      expect(s.wagons.every((w) => w.length >= WAGON_LOAD || !s.deck.length)).toBe(true);
    }
  });

  it('lets the CPU play from its own view alone', () => {
    for (const level of LEVELS) {
      const s = createGame(seats(3), { weather: level === 'hard' }, 12);
      for (let i = 0; s.phase !== 'over'; i++) {
        expect(i).toBeLessThan(3000);
        const pid = decider(s), a = cpuAction(view(s, pid), level);
        expect(cpuAction(s, level)).toEqual(a);
        applyMut(s, a);
      }
    }
  }, 60000);
});
