import { describe, expect, it } from 'vitest';
import { applyAction, createGame } from '../src/engine/game';
import type { GameState } from '../src/engine/types';
import { accountName, cleanName, namesProblem, nameYou, nameYouSeats } from '../src/shell/playerName';
import { statusOf, turnJustCame } from '../src/ui/turn';

const user = (meta: Record<string, unknown>, extra = {}) => ({ user: { id: 'u', user_metadata: meta, ...extra } }) as never;

describe('the name you play under', () => {
  it('comes from the account: the last one used, else the first name Google gave', () => {
    expect(accountName(user({ full_name: 'Thomas Dean', name: 'Thomas Dean' }))).toBe('Thomas');
    expect(accountName(user({ given_name: 'Tom', full_name: 'Thomas Dean' }))).toBe('Tom');
    expect(accountName(user({ player_name: 'TD', full_name: 'Thomas Dean' }))).toBe('TD');
    expect(accountName(user({ player_name: 'You', full_name: 'Thomas Dean' }))).toBe('Thomas');
  });
  it('is empty when signed out, for guests, and for accounts without a name', () => {
    for (const s of [null, undefined, user({}), user({ full_name: 'Guest' }, { is_anonymous: true })]) expect(accountName(s)).toBe('');
  });
  it('is trimmed to fit and is never "You"', () => {
    expect(cleanName('  Thomas  ')).toBe('Thomas');
    expect(cleanName('Bartholomew the Third')).toHaveLength(15);
    for (const n of ['You', ' you ', 'YOU', '', null, 7]) expect(cleanName(n)).toBe('');
    expect(cleanName('Youssef')).toBe('Youssef');
  });
  it('is asked for before a game starts', () => {
    expect(namesProblem(['Tom', 'Vesta'])).toBeNull();
    expect(namesProblem(['', 'Vesta'])).toMatch(/your name/i);
    expect(namesProblem(['Tom', ' '])).toMatch(/every player/i);
    expect(namesProblem(['You', 'Vesta'])).toMatch(/whose turn/i);
    expect(namesProblem(['Tom', 'tom'])).toMatch(/different/i);
  });
});

describe('older online games with a player named "You"', () => {
  const view = { players: [{ name: 'You' }, { name: 'Ana' }], log: [{ text: 'You passed.', pid: 0 }, { text: 'Ana took 2 plants from You.', pid: 1 }, { text: 'Youssef Crater was named.', pid: null }] };
  it('show their rivals a seat instead, in the log too', () => {
    const v = nameYou(view, 1);
    expect(v.players.map((p) => p.name)).toEqual(['Player 1', 'Ana']);
    expect(v.log.map((l) => l.text)).toEqual(['Player 1 passed.', 'Ana took 2 plants from Player 1.', 'Youssef Crater was named.']);
    expect(view.players[0].name).toBe('You');
    expect(nameYouSeats([{ name: 'You' }, { name: 'Ana' }], 1).map((x) => x.name)).toEqual(['Player 1', 'Ana']);
  });
  it('leave your own screen alone', () => {
    expect(nameYou(view, 0)).toBe(view);
  });
});

/** Three seats in the action phase, first player up. */
function table(cpu: ('normal' | null)[]): GameState {
  let s = createGame(cpu.map((c, i) => ({ name: ['Tom', 'Ana', 'Vesta'][i], color: '#000', cpu: c })), { seed: 3 });
  while (s.phase === 'setup') s = applyAction(s, { t: 'setup', corp: 'beginner-corporation', keep: [] });
  return s;
}

describe('whose turn it is', () => {
  const s = table([null, null, null]);
  const next = applyAction(s, { t: 'pass' });
  it('is announced to the player it has come to, and nobody else', () => {
    expect([0, 1, 2, null].map((v) => turnJustCame(s, next, v))).toEqual([0, 1, 2, null].map((v) => v === next.active && !next.players[v].cpu));
    expect(turnJustCame(s, next, s.active)).toBe(false);
  });
  it('is not announced to CPUs', () => {
    const t = structuredClone(next);
    t.players[t.active].cpu = 'normal';
    expect(turnJustCame(s, t, t.active)).toBe(false);
  });
  it('is not announced again when a rival only answered a question during your turn', () => {
    const asked = structuredClone(s);
    asked.prompt = { kind: 'amount', pid: (s.active + 1) % 3, title: '', max: 1, item: { pid: 0, op: { k: 'res', r: 'mc', n: 1 } } };
    expect(turnJustCame(asked, s, s.active)).toBe(false);
    expect(turnJustCame(s, s, s.active)).toBe(false);
  });
  it('reads "Your turn" only on the screen of the player who is up', () => {
    const rival = (s.active + 1) % 3;
    expect(statusOf(s, s.active).text).toBe('Your turn');
    expect(statusOf(s, rival, { waiting: [s.active] }).text).toBe(`Waiting on ${s.players[s.active].name}`);
  });
  it('goes by name when several people share a device', () => {
    expect(statusOf(s, s.active, undefined, false, true).text).toBe(`${s.players[s.active].name}'s turn`);
    expect(statusOf(s, s.active, undefined, true, true).text).toBe(`${s.players[s.active].name}: confirm your turn`);
  });
});
