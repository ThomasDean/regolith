// The table's pure helpers: they must agree with the engine, never overlap a name, and never tell
// a player what a rival holds.
import { describe, expect, it } from 'vitest';
import { apply, HIDDEN } from '../src/kit/engine';
import { engine } from '../src/causeway/engine';
import { LINK, LINKS, linkName, TOWN, TOWNS } from '../src/causeway/engine/map';
import { POST } from '../src/causeway/engine/mail';
import { regionsOf } from '../src/causeway/engine/network';
import { payProblem } from '../src/causeway/engine/pay';
import { TERRAIN_NAMES, TERRAINS, type CState } from '../src/causeway/engine/types';
import { cardsText, charterPlan, counts, mailPlan, minus, nameBox, news, outcome, payChoices, placeNames, placeRegions, recap, turnsLeft, whyNot } from '../src/causeway/ui/facts';

const seats = ['Tom', 'Ana', 'Dot'].map((name, i) => ({ name, color: ['#e4574a', '#4a9fe4', '#5fc07a'][i], cpu: 'easy' as const }));
/** Every state of a whole game between Easy CPUs. */
function play(seed: number, weather = false): CState[] {
  let s = engine.create(seats, { weather }, seed);
  const all = [s];
  while (s.phase !== 'over' && all.length < 600) all.push(s = apply(engine, s, engine.cpu(s, 'easy')));
  return all;
}
const game = play(11), windy = play(12, true);

describe('the table’s facts', () => {
  it('offers only ways to pay that the engine takes, its own choice first', () => {
    let tried = 0;
    for (const s of [...game, ...windy]) {
      if (s.choice || s.phase === 'over' || s.turn % 5) continue;
      for (const a of engine.legal(s)) {
        if (a.t !== 'build') continue;
        const ways = payChoices(s, s.active, a.link);
        expect(cardsText(ways[0])).toBe(cardsText(a.cards));
        expect(new Set(ways.map(cardsText)).size).toBe(ways.length);
        for (const w of ways) expect(payProblem(s, LINK[a.link], w)).toBeNull();
        expect(whyNot(s, s.active, a.link)).toBeNull();
        tried++;
      }
    }
    expect(tried).toBeGreaterThan(100);
  });

  it('says exactly what a build will bring', () => {
    let mail = 0;
    for (const s of [...game, ...windy]) {
      if (s.choice || s.phase === 'over') continue;
      for (const a of engine.legal(s)) {
        if (a.t !== 'build' || (s.turn + a.link.length) % 4) continue;
        const told = outcome(s, s.active, a.link), n = apply(engine, s, a), done = n.events.filter((e) => e.t === 'mail');
        expect(told.mail.map((m) => [m.bag.id, m.toll?.pid ?? null])).toEqual(done.map((e) => [e.bag, e.toll?.pid ?? null]));
        expect(told.gain).toBe(done.reduce((k, e) => k + e.points, told.track));
        mail += done.length;
      }
    }
    expect(mail).toBeGreaterThan(5);
  });

  it('plans a mail route that delivers once it’s built', () => {
    let planned = 0;
    for (const s of game.filter((x) => x.turn % 11 === 3 && x.phase !== 'over')) for (const bag of s.mail) for (const pid of [0, 1, 2]) {
      const plan = mailPlan(s, pid, bag.a, bag.b);
      if (!plan?.build.length) continue;
      const built = structuredClone(s.built);
      const last = plan.build[plan.build.length - 1];
      for (const id of plan.build.slice(0, -1)) built[id][built[id].indexOf(null)] = pid;
      const got = outcome({ ...s, built }, pid, last);
      expect(got.mail.map((m) => m.bag.id)).toContain(bag.id);
      // no more track than doing it all alone
      const alone = charterPlan(s, pid, bag.a, bag.b);
      if (alone) expect(plan.build.reduce((n, id) => n + LINK[id].length, 0)).toBeLessThanOrEqual(alone.build.reduce((n, id) => n + LINK[id].length, 0));
      planned++;
    }
    expect(planned).toBeGreaterThan(20);
  });

  it('explains every link that can’t be built', () => {
    const s = game[Math.floor(game.length * 0.6)];
    for (const l of LINKS) for (const pid of [0, 1, 2]) {
      const why = whyNot(s, pid, l.id);
      if (s.built[l.id].includes(pid) || !s.built[l.id].includes(null)) expect(why).toBeTruthy();
      if (why) expect(why).toMatch(/^[A-Z]/);
    }
  });

  it('counts the turns left on the last lap', () => {
    const lap = game.find((s) => s.lastLap !== null && s.phase !== 'over')!;
    expect([0, 1, 2].reduce((n, pid) => n + turnsLeft(lap, pid)!, 0)).toBe(lap.lastLap);
    expect(turnsLeft(game[5], 0)).toBeNull();
    expect(minus(13)).toBe('−6');
  });
});

describe('what happened', () => {
  it('never says what a rival drew or kept, even when this device knows', () => {
    const names = TERRAINS.map((t) => TERRAIN_NAMES[t]);
    let hidden = 0;
    for (const s of game) for (const viewer of [0, 1, null]) {
      const lines = news(s, viewer);
      for (const e of s.events) {
        if (e.t !== 'gather' || e.from !== 'deck' || e.pid === viewer) continue;
        const line = lines.find((x) => x.pid === e.pid)!.text;
        expect(names.some((n) => line.includes(n))).toBe(false);
        hidden++;
      }
      for (const e of s.events) if (e.t === 'charters' || e.t === 'kept') for (const id of e.ids) expect(lines.some((x) => /charter/.test(x.text) && (x.text.includes(TOWN[POST[id].a].name) || x.text.includes(TOWN[POST[id].b].name)))).toBe(false);
      // what an online player is told is the same as on a shared device
      if (viewer !== null) expect(news(engine.view(s, viewer), viewer)).toEqual(lines);
    }
    expect(hidden).toBeGreaterThan(5);
  });

  it('sums up what rivals did since your last move, with their links to show', () => {
    let links = 0;
    for (const s of game) {
      if (s.phase === 'over') continue;
      const rows = recap(s, 0);
      expect(rows.every((r) => r.pid !== 0)).toBe(true);
      for (const r of rows) for (const id of r.links) { expect(r.text).toContain(linkName(LINK[id])); links++; }
    }
    expect(links).toBeGreaterThan(20);
    expect(recap(game[0], 0)).toEqual([]);
    const s = game.find((x) => x.active === 0 && !x.choice && x.round > 3 && x.phase !== 'over')!;
    expect(new Set(recap(s, 0).map((r) => r.pid))).toEqual(new Set([1, 2]));
  });

  it('tells you about your own track, not somebody called you', () => {
    const s = structuredClone(game.find((x) => x.active === 0 && !x.choice && x.round > 3 && x.phase !== 'over')!);
    const say = (text: string) => { s.log = [{ round: 1, pid: 0, text: 'Tom takes 3 cards from the deck.' }, { round: 1, pid: 1, text }]; return recap(s, 0)[0].text; };
    expect(say('Ana delivers Waco to Tyler for 5, using Tom’s Dallas–Tyler (2 points to them).')).toBe('Delivers Waco to Tyler for 5, using your Dallas–Tyler (2 points to you)');
    expect(say('Ana delivers Waco to Tyler for 5, using Dot’s Dallas–Tyler (2 points to them).')).toBe('Delivers Waco to Tyler for 5, using Dot’s Dallas–Tyler (2 points to them)');
  });

  it('counts only cards it can see', () => {
    expect(counts(['pines-1', 'crew-2', HIDDEN, 'pines-4'])).toEqual({ prairie: 0, pines: 2, desert: 0, hills: 0, coast: 0, crew: 1 });
    expect(cardsText(['pines-1', 'crew-2', 'pines-4'])).toBe('2 Pines and 1 crew');
  });
});

describe('the lettering', () => {
  it('finds a clear place for every region’s name', () => {
    const s = game[game.length - 1], own = LINKS.filter((l) => s.built[l.id].includes(1)), towns = new Set(own.flatMap((l) => [l.a, l.b]));
    for (const k of [0.6, 0.85, 1, 1.2]) {
      const names = new Map([...placeNames(k)].filter(([t]) => towns.has(t))), tags = placeRegions(k, names, new Set(regionsOf(s, 1)), own.map((l) => l.id));
      expect(tags).toHaveLength(7);
      tags.forEach((a, i) => tags.slice(i + 1).forEach((b) => expect(Math.abs(a.x - b.x) < ((a.w + b.w) / 2) * k - 0.01 && Math.abs(a.y - b.y) < 4.8 * k - 0.01).toBe(false)));
      for (const t of tags) { expect(t.x - (t.w * k) / 2).toBeGreaterThanOrEqual(0); expect(t.x + (t.w * k) / 2).toBeLessThanOrEqual(100); }
    }
  });

  it('keeps every name clear of the others at any size', () => {
    for (let k = 0.25; k <= 1.4; k += 0.05) for (const first of [[], ['kerrville', 'austin'], ['beaumont', 'riogrande']]) {
      const at = placeNames(k, first), boxes = [...at].map(([id, label]) => nameBox(id, k, label));
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1).toBe(false)));
      expect(at.size).toBeGreaterThanOrEqual(k <= 1.2 ? TOWNS.length : TOWNS.length - 2);
      for (const id of first) expect(at.has(id)).toBe(true);
    }
  });
});
