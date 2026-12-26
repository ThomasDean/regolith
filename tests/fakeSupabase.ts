// An in-process Postgres (PGlite) that looks enough like Supabase for the migrations to run and
// for functions to be called as a given player: its auth schema, roles and realtime publication.
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

export interface FakeUser {
  id: string;
  /** a Google account; without one the user is a guest */
  google?: { email: string; name: string };
}

const quote = (s: string) => `'${s.replace(/'/g, "''")}'`;

/** `files` picks the migrations to run (all of them unless given). */
export async function fakeSupabase(users: FakeUser[], files: (name: string) => boolean = () => true) {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb not null default '{}');
    create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade, provider text not null, identity_data jsonb not null);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    create publication supabase_realtime;
  `);
  for (const u of users) await addUser(u);

  async function addUser(u: FakeUser) {
    const meta = u.google ? JSON.stringify({ full_name: u.google.name, email: u.google.email }) : '{}';
    await db.exec(`insert into auth.users values (${quote(u.id)}, ${quote(meta)});`);
    if (u.google) await db.exec(`insert into auth.identities (user_id, provider, identity_data) values (${quote(u.id)}, 'google', ${quote(meta)});`);
  }
  async function migrate(pick: (name: string) => boolean = files) {
    const dir = 'supabase/migrations';
    for (const f of readdirSync(dir).sort().filter(pick)) await db.exec(readFileSync(`${dir}/${f}`, 'utf8'));
  }
  await migrate();

  // one connection, one session: calls take turns, so one player's role never leaks into another's
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(f: () => Promise<T>): Promise<T> => {
    const job = queue.then(f, f);
    queue = job.catch(() => {});
    return job;
  };
  const withRole = <T>(role: string, uid: string | null, sql: string, params: unknown[]): Promise<T[]> => inTurn(async () => {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', ${quote(uid ?? '')}, false); set role ${role}`);
    try { return (await db.query<T>(sql, params)).rows; } finally { await db.exec('reset role'); }
  });

  /** Calls a database function the way PostgREST does: arguments by name, cast to the declared types. */
  async function rpc(schema: string, fn: string, args: Record<string, unknown>, who: string | null | 'service'): Promise<unknown> {
    const { rows: [f] } = await inTurn(() => db.query<{ names: string[]; types: string[]; void: boolean }>(
      `select p.proargnames as names, array(select t::regtype::text from unnest(p.proargtypes::oid[]) t) as types, p.prorettype = 'void'::regtype as void
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = $1 and p.proname = $2`, [schema, fn]));
    if (!f) throw new Error(`no function ${schema}.${fn}`);
    const names = Object.keys(args);
    const type = (n: string) => f.types[f.names.indexOf(n)] ?? 'text';
    const values = names.map((n) => {
      const v = args[n], t = type(n);
      if (v === null || v === undefined) return null;
      return t.endsWith('[]') ? `{${(v as unknown[]).join(',')}}` : t === 'jsonb' ? JSON.stringify(v) : String(v);
    });
    const call = `${schema}.${fn}(${names.map((n, i) => `${n} => $${i + 1}::text::${type(n)}`).join(', ')})`;
    const sql = `select ${f.void ? call : `to_jsonb(${call})`} as r`;
    const [row] = await (who === 'service' ? withRole<{ r: unknown }>('service_role', null, sql, values) : withRole<{ r: unknown }>(who ? 'authenticated' : 'anon', who, sql, values));
    return f.void ? null : row.r;
  }

  return {
    db, addUser, migrate, rpc,
    /** runs SQL as a signed-in player (null: nobody) */
    as: <T = Record<string, unknown>>(uid: string | null, sql: string, params: unknown[] = []) => withRole<T>(uid ? 'authenticated' : 'anon', uid, sql, params),
    /** runs SQL as the server */
    asService: <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => withRole<T>('service_role', null, sql, params),
  };
}
