// Plays the invitation flow end to end in a browser, against the real database functions (the
// migrations in PGlite) and the real Edge Function bundles: Tom hosts, invites Ana by name and a
// newcomer by Gmail address; Ana gets the push, sees the invitation and joins. Fails on any page
// error or missing step. Usage: npm run build:edge && npx tsx scripts/invite-check.ts [outdir]
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createDecipheriv, createECDH, hkdfSync, webcrypto } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { build } from 'vite';
import { fakeSupabase } from '../tests/fakeSupabase';

const out = resolve(process.argv[2] ?? 'invite-check');
mkdirSync(out, { recursive: true });
const API = 54399, SITE = 54398;
const uid = (c: string) => `00000000-0000-4000-8000-0000000000${c}`;
const TOM = uid('a1'), ANA = uid('b2'), NELL = uid('c3');
const google: Record<string, { email: string; name: string }> = {
  [TOM]: { email: 'tom@example.com', name: 'Tom Ash' }, [ANA]: { email: 'ana@gmail.com', name: 'Ana Lee' }, [NELL]: { email: 'nell@gmail.com', name: 'Nell Reed' },
};
const problems: string[] = [];
const check = (ok: unknown, what: string) => { console.log(ok ? '  ok  ' : ' FAIL ', what); if (!ok) problems.push(what); };

// ---------------------------------------------------------------- the server side
const s = await fakeSupabase([TOM, ANA].map((id) => ({ id, google: google[id] })), (f) => !f.includes('invites'));
// Tom and Ana have played before
const seats = JSON.stringify([{ kind: 'human', name: 'Tom', color: '#e4574a' }, { kind: 'open', name: '', color: '#4a9fe4' }]);
const [{ r: old }] = await s.as<{ r: { id: string; code: string } }>(TOM, `select regolith.create_room($1::jsonb) as r`, [seats]);
await s.as(ANA, `select regolith.join_room($1, 'Ana')`, [old.code]);
await s.asService(`select regolith.srv_save($1, 1, '{}'::jsonb, '{}'::jsonb, '[]'::jsonb, 'over', 'over', 9, null, '[]'::jsonb, null)`, [old.id]);
await s.migrate((f) => f.includes('invites'));

// Ana's phone has alerts on
const phone = createECDH('prime256v1'); phone.generateKeys();
const phoneAuth = webcrypto.getRandomValues(new Uint8Array(16));
const b64u = (b: Uint8Array) => Buffer.from(b).toString('base64url');
await s.as(ANA, `select regolith.save_push_subscription($1, $2, $3)`, ['https://web.push.apple.com/anas-phone-0123456789', b64u(phone.getPublicKey()), b64u(phoneAuth)]);
interface Push { title: string; body: string; tag: string; url: string; badge: number }
const pushes: Push[] = [];
function readPush(body: Buffer): Push {
  const asPublic = body.subarray(21, 21 + body[20]), cipher = body.subarray(21 + body[20]), salt = body.subarray(0, 16);
  const ikm = Buffer.from(hkdfSync('sha256', phone.computeSecret(asPublic), phoneAuth, Buffer.concat([Buffer.from('WebPush: info\0'), phone.getPublicKey(), asPublic]), 32));
  const d = createDecipheriv('aes-128-gcm', Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16)), Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12)));
  d.setAuthTag(cipher.subarray(-16));
  return JSON.parse(Buffer.concat([d.update(cipher.subarray(0, -16)), d.final()]).subarray(0, -1).toString()) as Push;
}
const realFetch = globalThis.fetch;
globalThis.fetch = (async (url: string, init?: RequestInit) => {
  if (!String(url).startsWith('https://web.push.apple.com/')) return realFetch(url, init);
  pushes.push(readPush(Buffer.from(init!.body as Uint8Array)));
  return new Response(null, { status: 201 });
}) as typeof fetch;

const vp = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']) as CryptoKeyPair;
const env: Record<string, string> = {
  SUPABASE_URL: `http://localhost:${API}`, SUPABASE_SECRET_KEYS: '{"default":"sb_secret_test"}', SUPABASE_PUBLISHABLE_KEYS: '{"default":"sb_publishable_test"}',
  VAPID_PUBLIC_KEY: b64u(new Uint8Array(await webcrypto.subtle.exportKey('raw', vp.publicKey))), VAPID_PRIVATE_KEY: (await webcrypto.subtle.exportKey('jwk', vp.privateKey)).d!, VAPID_SUBJECT: 'https://games.example',
};
type Handler = (r: Request) => Promise<Response>;
const functions: Record<string, Handler> = {};
for (const f of ['regolith-play', 'fathom-play']) {
  (globalThis as unknown as { Deno: unknown }).Deno = { env: { get: (k: string) => env[k] }, serve: (h: Handler) => { functions[f] = h; } };
  await import(pathToFileURL(`supabase/functions/${f}/index.js`).href);
}

const jwt = (sub: string) => ['{"alg":"HS256","typ":"JWT"}', JSON.stringify({ sub, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 86400 }), 'x'].map((x) => Buffer.from(x).toString('base64url')).join('.');
const subOf = (h: string | undefined) => { try { return (JSON.parse(Buffer.from(h!.split('.')[1], 'base64url').toString()) as { sub: string }).sub; } catch { return null; } };
const user = (id: string) => ({ id, aud: 'authenticated', role: 'authenticated', email: google[id].email, is_anonymous: false, app_metadata: { provider: 'google' }, user_metadata: { full_name: google[id].name }, created_at: '2026-01-01T00:00:00Z' });

/** Calls a database function the way PostgREST does: arguments by name, cast to the declared types. */
async function callRpc(schema: string, fn: string, args: Record<string, unknown>, who: string | null, service: boolean) {
  const { rows } = await s.db.query<{ n: string; t: string }>(`select unnest(p.proargnames) as n, unnest(p.proargtypes::oid[])::regtype::text as t from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace where ns.nspname = $1 and p.proname = $2`, [schema, fn]);
  const names = Object.keys(args);
  const cast = names.map((n, i) => `${n} => $${i + 1}::text::${rows.find((r) => r.n === n)?.t ?? 'text'}`);
  const values = names.map((n) => { const v = args[n], t = rows.find((r) => r.n === n)?.t ?? ''; return v === null ? null : t.endsWith('[]') ? `{${(v as string[]).join(',')}}` : typeof v === 'object' || t === 'jsonb' ? JSON.stringify(v) : String(v); });
  const sql = `select to_jsonb(${schema}.${fn}(${cast.join(', ')})) as r`;
  const vsql = sql.replace(/to_jsonb\((.*)\) as r$/, '$1 as r');
  const isVoid = (await s.db.query<{ v: boolean }>(`select prorettype = 'void'::regtype as v from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace where ns.nspname = $1 and p.proname = $2`, [schema, fn])).rows[0]?.v;
  const got = service ? await s.asService<{ r: unknown }>(isVoid ? vsql : sql, values) : await s.as<{ r: unknown }>(who, isVoid ? vsql : sql, values);
  return isVoid ? null : got[0].r;
}

const readBody = async (req: IncomingMessage) => { const parts: Buffer[] = []; for await (const c of req) parts.push(c as Buffer); return Buffer.concat(parts).toString(); };
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
const send = (res: ServerResponse, status: number, body: unknown) => { res.writeHead(status, { ...cors, 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
const api = createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(200, cors); res.end(); return; }
  const url = new URL(req.url!, 'http://x');
  const auth = req.headers.authorization?.replace('Bearer ', '');
  const service = req.headers.apikey === 'sb_secret_test';
  const who = subOf(auth);
  try {
    const body = await readBody(req);
    const fn = /^\/functions\/v1\/([\w-]+)$/.exec(url.pathname)?.[1];
    if (fn) {
      const r = await functions[fn](new Request(`http://localhost${req.url}`, { method: 'POST', headers: { Authorization: req.headers.authorization ?? '' }, body }));
      res.writeHead(r.status, { ...cors, 'Content-Type': 'application/json' }); res.end(await r.text()); return;
    }
    if (url.pathname === '/auth/v1/user') { if (who) send(res, 200, user(who)); else send(res, 401, {}); return; }
    const schema = String(req.headers['content-profile'] ?? req.headers['accept-profile'] ?? 'public');
    const rpc = /^\/rest\/v1\/rpc\/(\w+)$/.exec(url.pathname)?.[1];
    if (rpc) { send(res, 200, await callRpc(schema, rpc, body ? JSON.parse(body) as Record<string, unknown> : {}, who, service)); return; }
    if (url.pathname === '/rest/v1/rooms') {
      const id = url.searchParams.get('id')?.replace('eq.', '');
      send(res, 200, await s.as(who, `select * from ${schema}.rooms ${id ? 'where id = $1' : ''} order by updated_at desc limit 30`, id ? [id] : [])); return;
    }
    send(res, 404, { message: `no ${url.pathname}` });
  } catch (e) { send(res, 400, { message: (e as Error).message }); }
}).listen(API);

// ---------------------------------------------------------------- the site
process.env.VITE_SUPABASE_URL = `http://localhost:${API}`;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
const dist = join(out, 'dist');
await build({ logLevel: 'error', build: { outDir: dist, emptyOutDir: true } });
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const site = createServer((req, res) => {
  const f = join(dist, new URL(req.url!, 'http://x').pathname);
  const file = f.startsWith(dist) && extname(f) && existsSync(f) ? f : join(dist, 'index.html');
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }); res.end(readFileSync(file));
}).listen(SITE);

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
async function player(id: string | null, size = { width: 390, height: 844 }): Promise<{ ctx: BrowserContext; p: Page }> {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 2, permissions: ['notifications'] });
  if (id) {
    const session = { access_token: jwt(id), refresh_token: 'r', token_type: 'bearer', expires_in: 86400, expires_at: Math.floor(Date.now() / 1000) + 86400, user: user(id) };
    await ctx.addInitScript((v) => { localStorage.setItem('sb-localhost-auth-token', v); }, JSON.stringify(session));
  }
  const p = await ctx.newPage();
  p.on('pageerror', (e) => problems.push(`page error: ${e}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|WebSocket|Failed to load resource|Push API in incognito/.test(m.text())) problems.push(`console: ${m.text()}`); });
  return { ctx, p };
}
const at = (path: string) => `http://localhost:${SITE}${path}`;
/** what bringing the app back to the front does */
const wake = (p: Page) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
const shot = (p: Page, name: string) => p.screenshot({ path: join(out, `${name}.png`) });
const until = async (f: () => boolean, ms = 4000) => { for (let i = 0; i < ms / 50 && !f(); i++) await new Promise((r) => setTimeout(r, 50)); return f(); };

try {
  const tom = await player(TOM), ana = await player(ANA);
  // Ana is in the middle of a hotseat game of Regolith when it happens
  await ana.p.goto(at('/regolith'));
  await ana.p.getByRole('button', { name: 'Start game' }).click();
  await ana.p.waitForSelector('.start-view');

  console.log('Tom hosts Fathom and invites Ana');
  await tom.p.goto(at('/fathom'));
  await tom.p.locator('#fk-1').selectOption('human');
  await tom.p.locator('#fn-1').fill('Friend');
  await tom.p.getByRole('button', { name: 'Host online' }).click();
  await tom.p.waitForSelector('.inv');
  const askAna = tom.p.getByRole('button', { name: 'Invite Ana' });
  await askAna.waitFor();
  await tom.p.locator('.inv').scrollIntoViewIfNeeded();
  await shot(tom.p, '01-lobby');
  await askAna.click();
  await tom.p.getByText('Ana is getting a notification now').waitFor();
  await shot(tom.p, '02-lobby-invited');
  check(await tom.p.getByRole('button', { name: 'Cancel Ana’s invitation' }).isVisible(), 'the lobby shows Ana as invited, with a way to cancel');
  await until(() => pushes.length > 0);
  const push = pushes[0];
  check(pushes.length === 1 && push.title === 'Tom invited you to play Fathom' && /^\/\?invite=/.test(push.url), `Ana’s phone got the push: ${JSON.stringify(push)}`);

  console.log('Ana sees it over her game, and on the hub');
  await wake(ana.p);
  await ana.p.locator('.inv-popup').waitFor();
  await ana.p.waitForTimeout(500);
  await shot(ana.p, '03-popup-over-game');
  await ana.p.locator('.inv-popup').getByRole('button', { name: 'Later' }).click();
  check(await ana.p.locator('.inv-popup').count() === 0, '“Later” puts it away');

  // the notification itself, through the real service worker
  await ana.p.evaluate(() => navigator.serviceWorker.ready.then(() => null));
  const cdp = await ana.ctx.newCDPSession(ana.p);
  const registered = new Promise<string>((done) => { cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => { if (e.registrations[0]) done(e.registrations[0].registrationId); }); });
  await cdp.send('ServiceWorker.enable');
  const reg = await registered;
  await cdp.send('ServiceWorker.deliverPushMessage', { origin: at('').replace(/\/$/, ''), registrationId: reg, data: JSON.stringify(push) });
  await ana.p.waitForTimeout(800);
  const shown = await ana.p.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => ({ title: n.title, body: n.body, url: (n.data as { url: string }).url })));
  check(shown.length === 1 && shown[0].title === push.title, `the phone shows a notification: ${JSON.stringify(shown)}`);

  // tapping it opens the hub at the invitation
  await ana.p.goto(at(push.url));
  await ana.p.locator('.inv-row').waitFor();
  await shot(ana.p, '04-hub-invitation');
  await ana.p.locator('.inv-row').getByRole('button', { name: 'Join' }).click();
  await ana.p.getByText('Waiting for the host to start').waitFor();
  check(/\/fathom\?room=/.test(ana.p.url()), 'Join takes her to the lobby');
  await shot(ana.p, '05-joined');
  await tom.p.locator('.online-seats .seat-name', { hasText: 'Ana' }).waitFor({ timeout: 8000 });
  check(await tom.p.getByRole('button', { name: 'Start game' }).isEnabled(), 'Tom can start once she’s in');
  await tom.p.waitForTimeout(400);
  await shot(tom.p, '06-host-sees-her');

  console.log('Tom hosts Regolith; Ana declines, and a newcomer is invited by Gmail');
  await tom.p.goto(at('/regolith'));
  await tom.p.locator('#kind-1').selectOption('human');
  await tom.p.getByRole('button', { name: 'Host online' }).click();
  await tom.p.getByRole('button', { name: 'Invite Ana' }).click();
  await tom.p.getByText('Ana is getting a notification now').waitFor();
  await ana.p.goto(at('/'));
  await ana.p.locator('.inv-row').getByRole('button', { name: 'Decline' }).click();
  await ana.p.locator('.inv-row').waitFor({ state: 'detached' });
  await tom.p.locator('#inv-email').fill('Nell@gmail.com');
  await tom.p.locator('.inv-form').getByRole('button', { name: 'Invite' }).click();
  await tom.p.getByText('hasn’t signed in here yet').waitFor();
  check(await tom.p.getByText('Can’t make it').isVisible(), 'Tom sees that Ana said no');
  await tom.p.locator('.inv').scrollIntoViewIfNeeded();
  await shot(tom.p, '07-declined-and-newcomer');
  await s.addUser({ id: NELL, google: google[NELL] });
  const nell = await player(NELL);
  await nell.p.goto(at('/'));
  await nell.p.locator('.inv-row').waitFor();
  check(true, 'the newcomer finds the invitation waiting when she first signs in');
  await shot(nell.p, '08-newcomer');

  // the seat goes before she answers, then the game closes
  await tom.p.locator('.online-seats select').first().selectOption('normal');
  await nell.p.locator('.inv-row').getByRole('button', { name: 'Join' }).click();
  await nell.p.getByText('That game is full').waitFor();
  check(true, 'a seat that went in the meantime is explained');
  await nell.p.goto(at('/?invite=11111111-2222-4333-8444-555555555555'));
  await nell.p.getByText('no longer open').waitFor();
  await shot(nell.p, '09-no-longer-open');

  const out0 = await player(null);
  await out0.p.goto(at('/'));
  await out0.p.getByRole('button', { name: 'Sign in with Google' }).waitFor();
  await shot(out0.p, '10-signed-out');

  const wide = await player(TOM, { width: 1280, height: 860 });
  await wide.p.goto(at(new URL(tom.p.url()).pathname + new URL(tom.p.url()).search));
  await wide.p.locator('.inv').waitFor();
  await wide.p.waitForTimeout(500);
  await shot(wide.p, '11-lobby-desktop');
} catch (e) {
  problems.push(String(e));
} finally {
  await browser.close();
  api.close(); site.close();
}
if (problems.length) { console.error(`\nproblems:\n${problems.join('\n')}`); process.exit(1); }
console.log('\nok');
process.exit(0);
