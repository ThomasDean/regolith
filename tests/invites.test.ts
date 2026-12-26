// Invitations: the database functions (run in PGlite), and the server's half that sends the push.
import { describe, it, expect, beforeAll } from 'vitest';
import { fakeSupabase } from './fakeSupabase';
import { invitePush, sendInvite } from '../server/invite';
import type { Notice } from '../src/shell/referee';

const id = (c: string) => `00000000-0000-4000-8000-0000000000${c}`;
const TOM = id('a1'), ANA = id('b2'), BEN = id('c3'), GUEST = id('d4'), NEWCOMER = id('e5'), OTHER_APP = id('f6'), EVE = id('07');

let s: Awaited<ReturnType<typeof fakeSupabase>>;
const one = async <T>(uid: string, sql: string, params: unknown[] = []) => (await s.as<{ r: T }>(uid, `select ${sql} as r`, params))[0].r;

interface Invited { error?: string; id: string; to: string | null; alerts: boolean; from: string; players: string[]; cpus: number }
const invite = async (from: string, game: string, room: string, who: { to?: string; email?: string }) =>
  (await s.asService<{ r: Invited }>(`select regolith.srv_invite($1, $2, $3, $4, $5) as r`, [from, game, room, who.to ?? null, who.email ?? null]))[0].r;
interface Mine { id: string; game: string; room: string; from: string; open: number; players: string[]; cpus: number }
const mine = (uid: string) => one<Mine[]>(uid, `regolith.my_invites()`);
const sent = (uid: string, game: string, room: string) => one<{ id: string; label: string; user: string | null; status: string }[]>(uid, `regolith.room_invites($1, $2)`, [game, room]);
const contacts = async (uid: string) => (await one<{ user: string; name: string }[]>(uid, `regolith.invite_contacts()`)).map((c) => c.name);

const seats = (open = 1, name = 'Tom') => JSON.stringify([
  { kind: 'human', name, color: '#e4574a' }, ...Array.from({ length: open }, () => ({ kind: 'open', name: '', color: '#4a9fe4' })), { kind: 'normal', name: 'Vesta', color: '#5fc07a' },
]);
const regolith = (uid = TOM, open = 1) => one<{ id: string; code: string }>(uid, `regolith.create_room($1::jsonb, true)`, [seats(open)]);
const fathom = (uid = TOM, open = 1) => one<{ id: string; code: string }>(uid, `fathom.create_room($1::jsonb)`, [seats(open)]);

beforeAll(async () => {
  s = await fakeSupabase([
    { id: TOM, google: { email: 'tom@example.com', name: 'Tom Ash' } },
    { id: ANA, google: { email: 'Ana.Lee@gmail.com', name: 'Ana Lee' } },
    { id: BEN, google: { email: 'ben@example.com', name: 'Ben Oak' } },
    { id: OTHER_APP, google: { email: 'pupil@example.com', name: 'Pip Moss' } },
    { id: EVE, google: { email: 'eve@example.com', name: 'Eve Fox' } },
    { id: GUEST },
  ], (f) => !f.includes('invites'));
  // Tom and Ana finished a game together before invitations existed
  const r = await regolith();
  await s.as(ANA, `select regolith.join_room($1, 'Ana')`, [r.code]);
  await s.asService(`select regolith.srv_save($1, 1, '{}'::jsonb, '{}'::jsonb, '[]'::jsonb, 'over', 'over', 9, null, '[]'::jsonb, null)`, [r.id]);
  await s.migrate((f) => f.includes('invites'));
  await s.migrate(); // everything again: safe to re-run
}, 60000);

describe('who can be invited', () => {
  it('knows the Google players who used the site before, and nobody else on the server', async () => {
    const rows = (await s.db.query<{ name: string }>(`select name from regolith.players order by name`)).rows;
    expect(rows.map((r) => r.name)).toEqual(['Ana', 'Tom']); // not Ben, Eve or the other app's Pip, who never opened it
    expect(await contacts(TOM)).toEqual(['Ana']);
    expect(await contacts(ANA)).toEqual(['Tom']);
    expect(await contacts(EVE)).toEqual([]);
  });

  it('adds a Google player when they open the app, under the name they play as', async () => {
    expect(await one(BEN, `regolith.check_in('Benny')`)).toBe(true);
    expect(await one(BEN, `regolith.check_in('You')`)).toBe(true); // never a name: falls back to Google's
    expect((await s.db.query(`select name from regolith.players where user_id = $1`, [BEN])).rows).toEqual([{ name: 'Ben' }]);
    expect(await one(GUEST, `regolith.check_in('Gus')`)).toBe(false);
    expect((await s.db.query(`select 1 from regolith.players where user_id = $1`, [GUEST])).rows).toHaveLength(0);
  });

  it('lets nobody browse players or call the server’s functions', async () => {
    await expect(s.as(TOM, `select * from regolith.players`)).rejects.toThrow(/permission denied/);
    await expect(s.as(TOM, `select regolith.contacts_of($1)`, [ANA])).rejects.toThrow(/permission denied/);
    await expect(s.as(TOM, `select regolith.srv_invite($1, 'regolith', $1)`, [TOM])).rejects.toThrow(/permission denied/);
    await expect(s.as(TOM, `insert into regolith.invites (game, room, from_user, to_user, label) values ('regolith', $1, $1, $2, 'x')`, [TOM, ANA])).rejects.toThrow(/permission denied/);
    for (const f of ['my_invites()', 'invite_contacts()', `check_in('x')`]) await expect(s.as(null, `select regolith.${f}`)).rejects.toThrow(/permission denied/);
  });

  it('treats the ways of writing one Gmail address as the same', async () => {
    const key = async (e: string) => (await s.db.query<{ k: string | null }>(`select regolith.email_key($1) as k`, [e])).rows[0].k;
    expect(await key(' Ana.Lee@Gmail.com ')).toBe('analee@gmail.com');
    expect(await key('analee+games@googlemail.com')).toBe('analee@gmail.com');
    expect(await key('first.last+x@example.com')).toBe('first.last+x@example.com');
    for (const bad of ['', 'ana', 'ana@', 'ana@gmail', 'a b@gmail.com', 'a@b@gmail.com']) expect(await key(bad)).toBeNull();
  });
});

describe('inviting someone you’ve played with', () => {
  it('shows them the game, and seats them when they accept', async () => {
    const room = await regolith();
    const r = await invite(TOM, 'regolith', room.id, { to: ANA });
    expect(r).toMatchObject({ to: ANA, alerts: false, from: 'Tom', players: [], cpus: 1 });
    expect(await mine(ANA)).toEqual([expect.objectContaining({ id: r.id, game: 'regolith', room: room.id, from: 'Tom', open: 1, players: [], cpus: 1 })]);
    expect(await mine(BEN)).toEqual([]);
    expect(await sent(TOM, 'regolith', room.id)).toEqual([{ id: r.id, label: 'Ana', user: ANA, status: 'pending' }]);

    // only Ana can answer it
    await expect(s.as(BEN, `select regolith.answer_invite($1, true, 'Ben')`, [r.id])).rejects.toThrow(/no longer open/);
    expect(await one(ANA, `regolith.answer_invite($1, true, 'Ana')`, [r.id])).toEqual({ game: 'regolith', room: room.id });
    expect(await one(ANA, `regolith.answer_invite($1, true, 'Ana')`, [r.id])).toEqual({ game: 'regolith', room: room.id }); // a double tap
    const [row] = await s.as<{ seats: { name: string; user: string | null }[] }>(ANA, `select seats from regolith.rooms where id = $1`, [room.id]);
    expect(row.seats[1]).toMatchObject({ name: 'Ana', user: ANA });
    expect(await mine(ANA)).toEqual([]);
    expect((await sent(TOM, 'regolith', room.id))[0].status).toBe('joined');
    expect((await invite(TOM, 'regolith', room.id, { to: ANA })).error).toMatch(/Every seat is taken/);
  });

  it('works the same for every game, and tells the host about a no', async () => {
    const room = await fathom(TOM, 2);
    const r = await invite(TOM, 'fathom', room.id, { to: ANA });
    expect((await mine(ANA))[0]).toMatchObject({ game: 'fathom', open: 2 });
    expect(await one(ANA, `regolith.answer_invite($1, false)`, [r.id])).toBeNull();
    expect(await mine(ANA)).toEqual([]);
    expect((await sent(TOM, 'fathom', room.id))[0].status).toBe('declined');
    expect((await invite(TOM, 'fathom', room.id, { to: ANA })).error).toMatch(/said no/); // no pestering
    await expect(s.as(ANA, `select regolith.answer_invite($1, true, 'Ana')`, [r.id])).rejects.toThrow(/no longer open/);
  });

  it('only lets the host invite, look or cancel, and only people they know', async () => {
    const room = await regolith(TOM, 2);
    expect((await invite(ANA, 'regolith', room.id, { to: TOM })).error).toMatch(/Only the host/);
    expect((await invite(TOM, 'regolith', room.id, { to: BEN })).error).toMatch(/Gmail address/);
    expect((await invite(TOM, 'nope', room.id, { to: ANA })).error).toMatch(/Only the host/);
    const guests = await regolith(GUEST);
    expect((await invite(GUEST, 'regolith', guests.id, { email: 'tom@example.com' })).error).toMatch(/Sign in with Google/);
    await expect(sent(ANA, 'regolith', room.id)).rejects.toThrow(/Only the host/);

    const r = await invite(TOM, 'regolith', room.id, { to: ANA });
    expect((await invite(TOM, 'regolith', room.id, { to: ANA })).error).toMatch(/already invited/);
    await s.as(ANA, `select regolith.cancel_invite($1)`, [r.id]); // not hers to cancel
    expect(await mine(ANA)).toHaveLength(1);
    await s.as(TOM, `select regolith.cancel_invite($1)`, [r.id]);
    expect(await mine(ANA)).toEqual([]);
    expect(await sent(TOM, 'regolith', room.id)).toEqual([]);
    // cancelling and asking again works, but not for ever
    for (let i = 0; i < 2; i++) {
      expect((await invite(TOM, 'regolith', room.id, { to: ANA })).id).toBe(r.id);
      await s.as(TOM, `select regolith.cancel_invite($1)`, [r.id]);
    }
    expect((await invite(TOM, 'regolith', room.id, { to: ANA })).error).toMatch(/three times/);
  });

  it('says who else is already in, and ends when the game starts', async () => {
    const room = await regolith(TOM, 2);
    await s.as(BEN, `select regolith.join_room($1, 'Ben')`, [room.code]);
    const r = await invite(TOM, 'regolith', room.id, { to: ANA });
    expect((await mine(ANA)).find((i) => i.id === r.id)).toMatchObject({ players: ['Ben'], cpus: 1, open: 1 });
    await s.asService(`select regolith.srv_save($1, 1, '{}'::jsonb, '{}'::jsonb, '[]'::jsonb, 'playing', 'setup', 1, 0, '[0]'::jsonb, null)`, [room.id]);
    expect((await mine(ANA)).some((i) => i.id === r.id)).toBe(false);
    expect((await invite(TOM, 'regolith', room.id, { email: 'late@example.com' })).error).toMatch(/already started/);
    await expect(s.as(ANA, `select regolith.answer_invite($1, true, 'Ana')`, [r.id])).rejects.toThrow(/already started/);
  });

  it('drops the invitation when the game fills up or closes', async () => {
    const room = await regolith();
    await invite(TOM, 'regolith', room.id, { to: ANA });
    await s.as(BEN, `select regolith.join_room($1, 'Ben')`, [room.code]);
    expect(await mine(ANA)).toEqual([]);
    await s.as(BEN, `select regolith.leave_room($1)`, [room.id]);
    const [again] = await mine(ANA);
    expect(again.room).toBe(room.id);
    await s.as(BEN, `select regolith.join_room($1, 'Ben')`, [room.code]);
    await expect(s.as(ANA, `select regolith.answer_invite($1, true, 'Ana')`, [again.id])).rejects.toThrow(/full/);
    await s.as(TOM, `select regolith.leave_room($1)`, [room.id]);
    await expect(s.as(ANA, `select regolith.answer_invite($1, true, 'Ana')`, [again.id])).rejects.toThrow(/closed/);
  });
});

describe('inviting by Gmail address', () => {
  it('reaches a player you’ve never played with, however they write it, and makes them a contact', async () => {
    const room = await fathom(BEN);
    expect(await contacts(BEN)).not.toContain('Ana');
    const r = await invite(BEN, 'fathom', room.id, { email: 'analee@gmail.com' });
    expect(r.to).toBe(ANA);
    // the host sees the address they typed, not whose it is
    expect((await sent(BEN, 'fathom', room.id))[0].label).toBe('analee@gmail.com');
    await s.as(ANA, `select regolith.answer_invite($1, true, 'Ana')`, [r.id]);
    expect(await contacts(BEN)).toContain('Ana');
    await s.as(BEN, `select fathom.leave_room($1)`, [room.id]); // the game is gone, the contact stays
    expect(await contacts(ANA)).toContain('Ben');
  });

  it('waits for someone who hasn’t signed in yet', async () => {
    const room = await regolith();
    const r = await invite(TOM, 'regolith', room.id, { email: 'New.Comer@gmail.com' });
    expect(r).toMatchObject({ to: null, alerts: false });
    expect((await invite(TOM, 'regolith', room.id, { email: 'newcomer@gmail.com' })).error).toMatch(/already invited/);
    await s.addUser({ id: NEWCOMER, google: { email: 'newcomer@gmail.com', name: 'Nell Reed' } });
    expect(await mine(NEWCOMER)).toEqual([]);
    await one(NEWCOMER, `regolith.check_in('')`);
    expect(await mine(NEWCOMER)).toEqual([expect.objectContaining({ id: r.id, room: room.id })]);
  });

  it('says no such player for someone who only uses the other app on this server', async () => {
    const room = await regolith();
    expect((await invite(TOM, 'regolith', room.id, { email: 'pupil@example.com' })).to).toBeNull();
  });

  it('refuses yourself, someone already in, and nonsense', async () => {
    const room = await regolith(TOM, 2);
    expect((await invite(TOM, 'regolith', room.id, { email: 'TOM@example.com' })).error).toMatch(/That’s you/);
    expect((await invite(TOM, 'regolith', room.id, { email: 'not an address' })).error).toMatch(/email address/);
    await s.as(ANA, `select regolith.join_room($1, 'Ana')`, [room.code]);
    expect((await invite(TOM, 'regolith', room.id, { email: 'ana.lee@gmail.com' })).error).toMatch(/already in this game/);
  });

  it('stops at thirty a day', async () => {
    await one(EVE, `regolith.check_in('Eve')`);
    const room = await regolith(EVE);
    for (let i = 0; i < 30; i++) expect((await invite(EVE, 'regolith', room.id, { email: `p${i}@example.com` })).error).toBeUndefined();
    expect((await invite(EVE, 'regolith', room.id, { email: 'one.more@example.com' })).error).toMatch(/lot of invitations/);
  });
});

describe('sending the push', () => {
  const room = '11111111-2222-4333-8444-555555555555';
  const deps = (reply: Partial<Invited>, push = true) => {
    const notices: Notice[] = [];
    const calls: unknown[] = [];
    return { notices, calls, rpc: (async (fn: string, args: unknown) => { calls.push([fn, args]); return { id: 'inv-1', to: 'user-ana', alerts: true, from: 'Tom', players: [], cpus: 0, ...reply }; }) as never, ...(push ? { notify: async (n: Notice) => { notices.push(n); } } : {}) };
  };

  it('tells the invited player who, which game, and where to answer', async () => {
    const d = deps({ players: ['Ben'], cpus: 1 });
    expect(await sendInvite({ op: 'invite', game: 'fathom', room, to: ANA }, 'user-tom', d)).toEqual({ known: true, alerts: true });
    expect(d.calls).toEqual([['srv_invite', { p_from: 'user-tom', p_game: 'fathom', p_room: room, p_to: ANA, p_email: null }]]);
    expect(d.notices).toEqual([{ room, users: ['user-ana'], title: 'Tom invited you to play Fathom', body: 'With Ben and 1 CPU. Tap to answer.', tag: `invite-${room}`, url: '/?invite=inv-1' }]);
  });

  it('sends nothing when there’s nobody to tell or alerts aren’t set up', async () => {
    const stranger = deps({ to: null, alerts: false });
    expect(await sendInvite({ op: 'invite', game: 'regolith', room, email: 'new@example.com' }, 'user-tom', stranger)).toEqual({ known: false, alerts: false });
    expect(stranger.notices).toEqual([]);
    expect(await sendInvite({ op: 'invite', game: 'regolith', room, to: ANA }, 'user-tom', deps({}, false))).toEqual({ known: true, alerts: false });
  });

  it('passes the reason on when the database refuses, and rejects malformed requests', async () => {
    await expect(sendInvite({ op: 'invite', game: 'regolith', room, to: ANA }, 'u', deps({ error: 'Every seat is taken.' }))).rejects.toMatchObject({ status: 400, message: 'Every seat is taken.' });
    const d = deps({});
    for (const bad of [{ op: 'invite' }, { op: 'invite', game: 'regolith', room: 'x', to: ANA }, { op: 'invite', game: 'regolith', room }, { op: 'invite', game: 'regolith', room, to: 'x' }, { op: 'invite', game: 'regolith', room, email: 5 }]) {
      await expect(sendInvite(bad as never, 'u', d)).rejects.toMatchObject({ status: 400 });
    }
    expect(d.calls).toEqual([]);
  });

  it('keeps the message short however many are playing', () => {
    expect(invitePush('Tom', 'regolith', [], 0).body).toBe('Tap to answer.');
    expect(invitePush('Tom', 'regolith', ['Ana', 'Ben', 'Cy'], 2).body).toBe('With Ana, 2 others and 2 CPUs. Tap to answer.');
    expect(invitePush('Tom', 'unheard-of', [], 0).title).toBe('Tom invited you to a game');
  });
});
