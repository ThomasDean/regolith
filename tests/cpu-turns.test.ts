// CPU turns the server plays when nobody's screen does: the waiting and retrying on its own, then
// whole turns through the real server code and database functions with every app closed.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { cpuIsUp, cpuTurns, type TurnRoom } from '../server/cpuTurns';
import { fakeSupabase } from './fakeSupabase';

const room = (version: number, decider: number | null = 1, over: Partial<TurnRoom> = {}): TurnRoom => ({ id: 'r', version, status: 'playing', decider, seats: [{ kind: 'human' }, { kind: 'hard' }, { kind: 'human' }], ...over });

describe('when the server steps in', () => {
  const setup = (opts: { now?: number | null; fail?: number; error?: object } = {}) => {
    const log: string[] = [], jobs: Promise<void>[] = [];
    let fails = opts.fail ?? 0;
    const turns = cpuTurns({
      version: async () => (opts.now === undefined ? 5 : opts.now),
      step: async (r, v) => { log.push(`step ${r} ${v}`); if (fails-- > 0) throw Object.assign(new Error('CPU time'), opts.error); },
      background: (j) => { jobs.push(j); }, wait: async (t) => { log.push(`wait ${t}`); }, graceMs: 20000, paceMs: 2000,
    });
    return { turns, log, done: () => Promise.all(jobs) };
  };

  it('knows a CPU is up only in a game that’s being played', () => {
    expect(cpuIsUp(room(1))).toBe(true);
    expect(cpuIsUp(room(1, 0))).toBe(false);
    expect(cpuIsUp(room(1, null))).toBe(false);
    expect(cpuIsUp(room(1, 1, { status: 'over' }))).toBe(false);
    expect(cpuIsUp(room(1, null, { status: 'lobby', seats: [{ kind: 'open' }] }))).toBe(false);
  });

  it('gives screens time first, then goes straight on from its own steps', async () => {
    const a = setup();
    a.turns.afterRequest(room(5));
    a.turns.afterRequest(room(5)); // two screens looking at the same moment
    await a.done();
    expect(a.log).toEqual(['wait 20000', 'step r 5']);
    const b = setup();
    b.turns.afterStep(room(5));
    await b.done();
    expect(b.log).toEqual(['wait 2000', 'step r 5']);
  });

  it('does nothing if the game moved on, closed, or waits on a person', async () => {
    for (const now of [6, null]) {
      const a = setup({ now });
      a.turns.afterRequest(room(5));
      await a.done();
      expect(a.log).toEqual(['wait 20000']);
    }
    const b = setup();
    b.turns.afterRequest(room(5, 0));
    await b.done();
    expect(b.log).toEqual([]);
  });

  it('tries a failed step again, but not for ever', async () => {
    const a = setup({ fail: 1 });
    a.turns.afterStep(room(5));
    await a.done();
    expect(a.log).toEqual(['wait 2000', 'step r 5', 'wait 2000', 'step r 5']);
    // Supabase says how long to hold off when a function has called itself too often
    const b = setup({ fail: 9, error: { retryAfterMs: 7000 } });
    b.turns.afterStep(room(5));
    await b.done();
    expect(b.log).toEqual(['wait 2000', 'step r 5', 'wait 7000', 'step r 5', 'wait 7000', 'step r 5']);
  });
});

const id = (c: string) => `00000000-0000-4000-8000-0000000000${c}`;
const TOM = id('a1'), ANA = id('b2');

describe('with every app closed', () => {
  type Handler = (r: Request) => Promise<Response>;
  interface Reply { room: TurnRoom & { waiting: number[] }; seat: number; view: { phase: string; prompt: { kind: string } | null; players: { setup?: { corps: string[] } }[] }; error?: string }
  const handlers: Record<string, Handler> = {};
  const jobs = new Set<Promise<unknown>>();
  const alerts: string[] = [];
  let steps = 0, breakNext = 0, s: Awaited<ReturnType<typeof fakeSupabase>>;
  const before = { fetch: globalThis.fetch, error: console.error };
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });

  const play = async (fn: string, who: string, body: object) => {
    const res = await handlers[fn](new Request(`https://x/${fn}`, { method: 'POST', headers: { Authorization: `Bearer ${who}` }, body: JSON.stringify(body) }));
    return (await res.json()) as Reply;
  };
  /** until the server has nothing left to do in the background */
  const quiet = async () => { while (jobs.size) await Promise.all(jobs); };

  beforeAll(async () => {
    s = await fakeSupabase([{ id: TOM, google: { email: 'tom@example.com', name: 'Tom' } }, { id: ANA, google: { email: 'ana@example.com', name: 'Ana' } }]);
    const g = globalThis as unknown as { Deno: unknown; EdgeRuntime: unknown };
    g.EdgeRuntime = { waitUntil: (p: Promise<unknown>) => { jobs.add(p); p.finally(() => jobs.delete(p)); } };
    globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
      const u = new URL(url), h = init.headers as Record<string, string>;
      if (u.pathname === '/auth/v1/user') return json({ id: h.Authorization.replace('Bearer ', '') });
      const fn = /^\/functions\/v1\/(.+)$/.exec(u.pathname)?.[1];
      if (fn) {
        steps++;
        if (breakNext > 0) { breakNext--; return json({ error: 'CPU time exceeded' }, 546); }
        return handlers[fn](new Request(url, init));
      }
      const name = /^\/rest\/v1\/rpc\/(\w+)$/.exec(u.pathname)![1];
      const args = JSON.parse(init.body as string) as Record<string, unknown>;
      // who the server went to alert; sending it is push.test.ts's business
      if (name === 'srv_push_targets') { alerts.push(...(args.p_users as string[])); return json([]); }
      return json(await s.rpc(h['Content-Profile'], name, args, 'service'));
    }) as typeof fetch;
    const env: Record<string, string> = { SUPABASE_URL: 'https://x', SUPABASE_SERVICE_ROLE_KEY: 'service-key', VAPID_PUBLIC_KEY: 'k', VAPID_PRIVATE_KEY: 'k', CPU_GRACE_MS: '40', CPU_PACE_MS: '5' };
    for (const [fn, load] of [['regolith-play', () => import('../server/edge')], ['fathom-play', () => import('../server/fathom-edge')]] as const) {
      g.Deno = { env: { get: (k: string) => env[k] }, serve: (h: Handler) => { handlers[fn] = h; } };
      await load();
    }
  }, 60000);
  afterAll(() => { globalThis.fetch = before.fetch; console.error = before.error; delete (globalThis as { EdgeRuntime?: unknown }).EdgeRuntime; });

  /** Tom, two CPUs, then Ana, in a game where Tom goes first (who does is drawn at the start, so deal until it's him). */
  const start = async (schema: 'regolith' | 'fathom') => {
    const seats = [{ kind: 'human', name: 'Tom', color: '#e4574a' }, { kind: 'easy', name: 'Vesta', color: '#4a9fe4' }, { kind: 'normal', name: 'Ceres', color: '#5fc07a' }, { kind: 'open', name: '', color: '#e4c24a' }];
    const random = vi.spyOn(Math, 'random');
    try {
      for (let deal = 1; deal < 60; deal++) {
        const r = (await s.rpc(schema, 'create_room', { p_seats: seats, ...(schema === 'regolith' ? { p_corporate_era: true } : {}) }, TOM)) as { id: string; code: string };
        await s.rpc(schema, 'join_room', { p_code: r.code, p_name: 'Ana' }, ANA);
        random.mockReturnValue(deal / 61);
        const got = await play(`${schema}-play`, TOM, { op: 'start', room: r.id });
        random.mockReset();
        expect(got.error).toBeUndefined();
        if (got.room.decider === 0) { await quiet(); alerts.length = 0; steps = 0; return got; }
        await s.rpc(schema, 'leave_room', { p_room: r.id }, TOM);
        await quiet();
      }
      throw new Error('Tom never went first');
    } finally { random.mockRestore(); }
  };
  /** Tom dives until his turn is done: his last request before he closes the app */
  const tomsFathomTurn = async (r: Reply) => {
    for (let i = 0; r.room.decider === 0 && i < 20; i++) r = await play('fathom-play', TOM, { op: 'act', room: r.room.id, action: r.view.prompt ? { t: 'answer', choice: null } : { t: 'dive', col: 0 } });
    expect(r.room.decider).toBe(1);
    return r;
  };

  it('Fathom: plays both CPUs and tells the next person', async () => {
    const { room: { id } } = await tomsFathomTurn(await start('fathom'));
    expect(alerts).toEqual([]);
    await quiet();
    expect(alerts).toEqual([ANA]);
    expect((await play('fathom-play', ANA, { op: 'view', room: id })).room.waiting).toEqual([3]);
    expect(steps).toBeGreaterThanOrEqual(2);
    // it stops at a person: nothing more happens on its own
    const n = steps;
    await quiet();
    expect(steps).toBe(n);
  });

  it('Regolith: plays both CPUs and tells the next person', async () => {
    let tom = await start('regolith');
    const room = tom.room.id;
    const ana = await play('regolith-play', ANA, { op: 'view', room });
    const pick = (r: Reply) => ({ op: 'act', room, action: { t: 'setup', corp: r.view.players[r.seat].setup!.corps[0], keep: [] } });
    await play('regolith-play', ANA, pick(ana));
    await play('regolith-play', TOM, pick(tom));
    await quiet(); // the CPUs choose too, and generation 1 opens with Tom
    tom = await play('regolith-play', TOM, { op: 'view', room });
    expect(tom.view.phase).toBe('action');
    expect(tom.room.decider).toBe(0);
    alerts.length = 0;
    tom = await play('regolith-play', TOM, { op: 'act', room, action: { t: 'pass' } });
    expect(cpuIsUp(tom.room)).toBe(true);
    await quiet();
    expect(alerts).toEqual([ANA]);
  }, 30000);

  it('leaves the turn to a screen that’s playing it', async () => {
    let r = await tomsFathomTurn(await start('fathom'));
    const { id } = r.room;
    while (cpuIsUp(r.room)) r = await play('fathom-play', TOM, { op: 'advance', room: id, version: r.room.version });
    await quiet();
    expect(steps).toBe(0);
    expect(alerts).toEqual([ANA]); // once
  });

  it('gets past a step the platform cut short', async () => {
    const first = await start('fathom');
    const wait = globalThis.setTimeout;
    globalThis.setTimeout = ((f: () => void, t?: number) => wait(f, Math.min(t ?? 0, 40))) as typeof setTimeout;
    try {
      breakNext = 2;
      await tomsFathomTurn(first);
      await quiet();
    } finally { globalThis.setTimeout = wait; }
    expect(alerts).toEqual([ANA]);
  });

  it('takes step requests only from itself', async () => {
    const r = await tomsFathomTurn(await start('fathom'));
    const { id } = r.room;
    const res = await handlers['fathom-play'](new Request('https://x/fathom-play', { method: 'POST', headers: { 'x-server-step': 'guess' }, body: JSON.stringify({ op: 'advance', room: id, version: r.room.version }) }));
    expect(res.status).toBe(403);
    expect((await play('fathom-play', TOM, { op: 'view', room: id })).room.version).toBe(r.room.version);
    await quiet();
  });
});
