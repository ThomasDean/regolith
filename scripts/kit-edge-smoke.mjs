// Runs each kit game's built Edge Function in Node with a fake Deno, a fake sign-in and an
// in-memory stand-in for srv_load / srv_save, then plays a whole 1-human + 1-CPU game through
// real HTTP-shaped requests. Run after `npm run build:edge`: node scripts/kit-edge-smoke.mjs
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const GAMES = ['leadlight', 'hedgerow', 'causeway'];
const game = process.argv[2];
if (!game) {
  // one process each, as a bundle takes over Deno.serve
  for (const g of GAMES) { const r = spawnSync(process.execPath, [process.argv[1], g], { stdio: 'inherit' }); if (r.status) process.exit(1); }
  process.exit(0);
}
const assert = (c, m) => { if (!c) { console.error(`FAIL (${game}):`, m); process.exit(1); } };
const { build } = await import('esbuild');
const out = await build({ entryPoints: [`src/${game}/engine/index.ts`], bundle: true, format: 'esm', platform: 'neutral', write: false });
const { engine } = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);

const ROOM = '11111111-2222-4333-8444-555555555557';
let state = null, room = {
  id: ROOM, code: 'KIT234', host: 'user-host', status: 'lobby', members: ['user-host'], settings: {}, version: 0, phase: null, round: null, decider: null, waiting: [], updated_at: '',
  seats: [{ kind: 'human', name: 'Tom', color: '#e4574a', user: 'user-host' }, { kind: 'normal', name: 'Bea', color: '#4a9fe4', user: null }],
};
globalThis.fetch = async (url, init = {}) => {
  const u = String(url), ok = (b) => new Response(JSON.stringify(b), { status: 200, headers: { 'Content-Type': 'application/json' } });
  if (u.endsWith('/auth/v1/user')) return (init.headers.Authorization ?? '') === 'Bearer tok-host' ? ok({ id: 'user-host' }) : new Response('{}', { status: 401 });
  assert(init.headers['Content-Profile'] === game, `wrong schema ${init.headers['Content-Profile']}`);
  const a = JSON.parse(init.body);
  if (u.endsWith('/rpc/srv_load')) return ok(a.p_room === ROOM ? { room, state } : null);
  if (u.endsWith('/rpc/srv_save')) {
    if (a.p_version !== room.version) return ok(null);
    room = { ...room, version: room.version + 1, status: a.p_status, phase: a.p_phase, round: a.p_round, decider: a.p_decider, waiting: a.p_waiting, seats: a.p_seats ?? room.seats };
    state = a.p_state;
    return ok(room.version);
  }
  throw new Error(`unexpected fetch ${u}`);
};
let handler;
globalThis.Deno = { env: { get: (k) => ({ SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_test"}', SUPABASE_PUBLISHABLE_KEYS: '{"default":"sb_publishable_test"}' })[k] }, serve: (h) => { handler = h; } };
await import(pathToFileURL(`supabase/functions/${game}-play/index.js`).href);
const call = async (body, tok = 'tok-host') => {
  const res = await handler(new Request(`https://fn/${game}-play`, { method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
  return { status: res.status, body: await res.json() };
};
assert((await call({ op: 'view', room: ROOM }, 'bad')).status === 401, 'a bad sign-in must be turned away');
let r = await call({ op: 'start', room: ROOM }), n = 1;
assert(r.status === 200 && r.body.room.status === 'playing' && r.body.view.rng === 0, `did not start: ${JSON.stringify(r.body).slice(0, 200)}`);
assert((await call({ op: 'act', room: ROOM, action: { t: 'nope' } })).status >= 400, 'nonsense must be refused');
for (; r.body.room.status !== 'over'; n++) {
  assert(n < 3000, 'the game never ends');
  const { room: now, view, seat } = r.body;
  r = now.decider === seat ? await call({ op: 'act', room: ROOM, action: engine.cpu(view, 'easy') }) : await call({ op: 'advance', room: ROOM, version: now.version });
  assert(r.status === 200, JSON.stringify(r.body));
}
console.log(`ok: ${game} bundle played a full game in ${n} requests`);
