// What every game's Edge Function shares: keys and database calls (service role), the
// caller's sign-in, push delivery and the request loop. Each game's entry (edge.ts for Regolith,
// fathom-edge.ts for Fathom) adds its own referee and store.
import { HttpError, SERVER, type Notice } from '../src/shell/referee';
import type { PushKeyReply, PushKeyRequest } from '../src/online/protocol';
import type { InviteRequest } from '../src/shell/invites';
import { cpuTurns, type TurnRoom } from './cpuTurns';
import { sendInvite } from './invite';
import { b64u, sendPush, type Vapid } from './push';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Response | Promise<Response>): void };
declare const EdgeRuntime: { waitUntil?(p: Promise<unknown>): void } | undefined;

// Prefer the new sb_secret_/sb_publishable_ keys (JSON maps by name); fall back to the legacy
// service_role/anon JWT keys, which Supabase retires at the end of 2026.
const named = (v: string | undefined): string | undefined => {
  if (!v) return undefined;
  try { const m = JSON.parse(v) as Record<string, string>; return m.default ?? Object.values(m)[0]; } catch { return undefined; }
};
const BASE = Deno.env.get('SUPABASE_URL')!;
const SERVICE = named(Deno.env.get('SUPABASE_SECRET_KEYS')) ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON = named(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')) ?? Deno.env.get('SUPABASE_ANON_KEY') ?? SERVICE;
// legacy keys are JWTs and also go in Authorization; new keys must only be sent as apikey
const isJwt = (k: string) => k.split('.').length === 3;

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

export async function rpc<T>(fn: string, args: Record<string, unknown>, schema = 'regolith'): Promise<T> {
  const headers: Record<string, string> = {
    apikey: SERVICE, 'Content-Type': 'application/json', 'Content-Profile': schema, 'Accept-Profile': schema,
  };
  if (isJwt(SERVICE)) headers.Authorization = `Bearer ${SERVICE}`;
  const res = await fetch(`${BASE}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(args) });
  if (!res.ok) throw new Error(`${fn} failed (${res.status}): ${await res.text()}`);
  return (await res.json()) as T;
}

// Push notifications need three function secrets (see README): VAPID_PUBLIC_KEY,
// VAPID_PRIVATE_KEY and optionally VAPID_SUBJECT. Without them the game works as before.
export const VAPID: Vapid | null = Deno.env.get('VAPID_PUBLIC_KEY') && Deno.env.get('VAPID_PRIVATE_KEY')
  ? { publicKey: Deno.env.get('VAPID_PUBLIC_KEY')!, privateKey: Deno.env.get('VAPID_PRIVATE_KEY')!, subject: Deno.env.get('VAPID_SUBJECT') ?? 'https://playboardgames.vercel.app' }
  : null;

interface Target { user: string; endpoint: string; p256dh: string; auth: string; badge: number }

async function deliver(n: Notice, vapid: Vapid): Promise<void> {
  const targets = await rpc<Target[]>('srv_push_targets', { p_users: n.users });
  const gone: string[] = [];
  await Promise.all(targets.map(async (t) => {
    const msg = { title: n.title, body: n.body, tag: n.tag, url: n.url ?? `/?room=${n.room}`, badge: t.badge };
    if ((await sendPush(t, msg, vapid)) === 'gone') gone.push(t.endpoint);
  }));
  if (gone.length) await rpc('srv_push_drop', { p_endpoints: gone });
}

/** Sends in the background so the player's move isn't held up by push services. */
export function notify(n: Notice): Promise<void> {
  const job = deliver(n, VAPID!).catch((e) => console.error('push failed', e));
  if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime?.waitUntil) { EdgeRuntime.waitUntil(job); return Promise.resolve(); }
  return job;
}

export async function userId(req: Request): Promise<string> {
  const auth = req.headers.get('Authorization') ?? '';
  const token = auth.replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'Sign in to play online');
  const res = await fetch(`${BASE}/auth/v1/user`, { headers: { apikey: ANON, Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new HttpError(401, 'Your sign-in has expired; sign in again');
  const user = (await res.json()) as { id?: string };
  if (!user.id) throw new HttpError(401, 'Sign in to play online');
  return user.id;
}

// ---------------------------------------------------------------- CPU turns the server plays itself

const ms = (name: string, usual: number) => Number(Deno.env.get(name)) || usual;
const STEP_HEADER = 'x-server-step';
/** Proves a step request came from this server: only it knows the service key, which isn't sent. */
const stepToken = async () => b64u.enc(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`cpu-step:${SERVICE}`))));

/** Which Edge Function and database schema a game has. */
export interface Served { fn: string; schema: string }

/** Whether work can go on after the answer is sent: yes on Supabase, not in the smoke tests. */
const canWait = () => typeof EdgeRuntime !== 'undefined' && !!EdgeRuntime?.waitUntil;

function serverTurns({ fn, schema }: Served) {
  return cpuTurns({
    version: async (room) => (await rpc<{ room: { version: number } | null } | null>('srv_load', { p_room: room }, schema))?.room?.version ?? null,
    step: async (room, version) => {
      const res = await fetch(`${BASE}/functions/v1/${fn}`, { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json', [STEP_HEADER]: await stepToken() }, body: JSON.stringify({ op: 'advance', room, version }) });
      const text = await res.text();
      if (!res.ok) throw new Error(`step failed (${res.status}): ${text.slice(0, 200)}`);
    },
    background: (job) => EdgeRuntime!.waitUntil!(job),
    wait: (t) => new Promise((done) => { setTimeout(done, t); }),
    graceMs: ms('CPU_GRACE_MS', 20_000),
    paceMs: ms('CPU_PACE_MS', 2_000),
  });
}

/**
 * Answers POSTs: `push-key` and `invite` here (the same for every game), everything else through
 * the game's referee. With `game`, the server also plays CPU turns that no screen asks for.
 */
export function serve(handle: (body: unknown, uid: string) => Promise<unknown>, game?: Served) {
  const turns = game ? serverTurns(game) : null;
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
    try {
      const step = req.headers.get(STEP_HEADER);
      if (step !== null) {
        if (!turns || step !== await stepToken()) return json({ error: 'Not allowed' }, 403);
        const { room, version } = (await req.json()) as { room: string; version: number };
        const after = ((await handle({ op: 'advance', room, version }, SERVER)) as { room: TurnRoom }).room;
        // unchanged: someone's screen got there first, and their request is being watched
        if (after.version !== version && canWait()) turns.afterStep(after);
        return json({ version: after.version });
      }
      const uid = await userId(req);
      const body = (await req.json()) as { op?: string } | PushKeyRequest;
      if (body && body.op === 'push-key') return json({ key: VAPID?.publicKey ?? null } satisfies PushKeyReply);
      if (body && body.op === 'invite') return json(await sendInvite(body as InviteRequest, uid, { rpc, ...(VAPID ? { notify } : {}) }));
      const out = await handle(body, uid);
      const room = (out as { room?: TurnRoom }).room;
      if (turns && room && canWait()) turns.afterRequest(room);
      return json(out);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Something went wrong on the server' }, 500);
    }
  });
}
