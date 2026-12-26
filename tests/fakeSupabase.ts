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

  return {
    db, addUser, migrate,
    /** runs SQL as a signed-in player (null: nobody) */
    as: <T = Record<string, unknown>>(uid: string | null, sql: string, params: unknown[] = []) => withRole<T>(uid ? 'authenticated' : 'anon', uid, sql, params),
    /** runs SQL as the server */
    asService: <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => withRole<T>('service_role', null, sql, params),
  };
}
