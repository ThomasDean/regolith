-- Invitations to online games, for every game on the site. A host picks someone they've played
-- with, or types a Google address; that player sees the invitation in the app and gets a push
-- (sent by the Edge Function, which calls srv_invite). Accepting takes an open seat through the
-- game's own join_room.
--
-- Only people who have signed in here with Google can invite or be picked. The Supabase project is
-- shared with another app, so regolith.players lists who has actually used this site; nobody can
-- browse it. A host sees only the names of people they've played with, never an email address
-- they didn't type themselves.
--
-- Lives in the regolith schema with the other things every game shares (push subscriptions, seat
-- checks), which the Data API already exposes, so there is no dashboard step.
--
-- Adds tables and functions only; nothing existing changes. Needs the earlier migrations. Works
-- for any game in room_games() whose schema exists, so later games need no change here beyond
-- their name in that list. Safe to re-run.

-- ---------------------------------------------------------------- helpers

-- The games on this server that have online rooms.
create or replace function regolith.room_games()
returns text[]
language sql stable set search_path = ''
as $$
  select coalesce(array_agg(g), '{}')
    from unnest(array['regolith', 'fathom', 'leadlight', 'hedgerow', 'causeway']) g
   where to_regclass(format('%I.rooms', g)) is not null;
$$;

-- One address, written one way: lower case, and for Gmail without the dots and +tags it ignores.
create or replace function regolith.email_key(p_email text)
returns text
language sql immutable set search_path = ''
as $$
  select case
    when e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 254 then null
    when split_part(e, '@', 2) in ('gmail.com', 'googlemail.com') then replace(split_part(split_part(e, '@', 1), '+', 1), '.', '') || '@gmail.com'
    else e end
  from (select lower(btrim(p_email)) as e) t;
$$;

-- What the lobby functions need to know about a room of any game (null: no such game or room).
create or replace function regolith.any_room(p_game text, p_room uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  r jsonb;
begin
  if not (p_game = any (regolith.room_games())) then return null; end if;
  execute format(
    'select jsonb_build_object(''code'', r.code, ''host'', r.host, ''status'', r.status, ''members'', to_jsonb(r.members), ''seats'', r.seats,
       ''open'', (select count(*) from jsonb_array_elements(r.seats) s where s ->> ''kind'' = ''open''),
       ''cpus'', (select count(*) from jsonb_array_elements(r.seats) s where s ->> ''kind'' not in (''open'', ''human'')),
       -- the people in it besides the host
       ''players'', (select coalesce(jsonb_agg(s ->> ''name'' order by ord), ''[]'') from jsonb_array_elements(r.seats) with ordinality t(s, ord) where ord > 1 and s ->> ''kind'' = ''human''))
     from %I.rooms r where r.id = $1', p_game) into r using p_room;
  return r;
end;
$$;

-- ---------------------------------------------------------------- who can be invited

create table if not exists regolith.players (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- the name they play under, kept current by check_in
  name text not null check (length(name) between 1 and 16),
  seen_at timestamptz not null default now()
);
alter table regolith.players enable row level security;
revoke all on regolith.players from public, anon, authenticated;

create table if not exists regolith.invites (
  id uuid primary key default gen_random_uuid(),
  game text not null,
  room uuid not null,
  from_user uuid not null references auth.users (id) on delete cascade,
  -- the invited player, or (until they first sign in here) the address the host typed
  to_user uuid references auth.users (id) on delete cascade,
  to_email text,
  -- what the host sees: the player's name, or the address the host typed
  label text not null check (length(label) between 1 and 254),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  -- how many times this has been sent, so cancelling and re-inviting can't be used to pester
  sent int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint invites_one_target check ((to_user is null) <> (to_email is null))
);
create unique index if not exists invites_room_user on regolith.invites (room, to_user) where to_user is not null;
create unique index if not exists invites_room_email on regolith.invites (room, to_email) where to_email is not null;
create index if not exists invites_to on regolith.invites (to_user) where status = 'pending';
create index if not exists invites_from on regolith.invites (from_user, updated_at);
create index if not exists invites_email on regolith.invites (to_email) where to_email is not null;
alter table regolith.invites enable row level security;
revoke all on regolith.invites from public, anon, authenticated;
-- Readable by the two people it's between, so realtime can tell them when it changes.
grant select on regolith.invites to authenticated;
drop policy if exists invites_read on regolith.invites;
create policy invites_read on regolith.invites for select to authenticated using ((select auth.uid()) in (to_user, from_user));

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'regolith' and tablename = 'invites') then
    alter publication supabase_realtime add table regolith.invites;
  end if;
end $$;

-- The name an account plays under: the one it last used, else its Google first name.
create or replace function regolith.account_name(p_user uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select n from unnest(array[
        left(btrim(u.raw_user_meta_data ->> 'player_name'), 16),
        left(split_part(btrim(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name')), ' ', 1), 16)
      ]) with ordinality t(n, ord) where n <> '' and lower(n) <> 'you' order by ord limit 1),
    'Player')
  from auth.users u where u.id = p_user;
$$;

-- The app calls this when someone signed in opens it. With a Google account they can be invited
-- from now on, and any invitation sent to their address before today becomes theirs.
create or replace function regolith.check_in(p_name text)
returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  emails text[];
  nm text := left(btrim(coalesce(p_name, '')), 16);
begin
  if uid is null then return false; end if;
  select array_agg(regolith.email_key(i.identity_data ->> 'email')) into emails from auth.identities i where i.user_id = uid and i.provider = 'google';
  if emails is null then return false; end if;
  if nm = '' or lower(nm) = 'you' then nm := regolith.account_name(uid); end if;
  insert into regolith.players as p (user_id, name) values (uid, nm)
  on conflict (user_id) do update set name = excluded.name, seen_at = now();

  delete from regolith.invites i where i.to_email = any (emails)
     and (i.from_user = uid or exists (select 1 from regolith.invites o where o.room = i.room and o.to_user = uid));
  update regolith.invites i set to_user = uid, to_email = null, updated_at = now() where i.to_email = any (emails);
  return true;
end;
$$;

-- People you've played with who can be invited: shared a game that got going, or one of you
-- accepted the other's invitation. [{ user, name, last }], most recent first.
create or replace function regolith.contacts_of(p_user uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  g text;
  part jsonb;
  met jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('user', case when i.from_user = p_user then i.to_user else i.from_user end, 'at', i.updated_at)), '[]')
    into met from regolith.invites i where i.status = 'accepted' and p_user in (i.from_user, i.to_user);
  foreach g in array regolith.room_games() loop
    execute format(
      'select coalesce(jsonb_agg(jsonb_build_object(''user'', s ->> ''user'', ''at'', r.updated_at)), ''[]'')
         from %I.rooms r cross join lateral jsonb_array_elements(r.seats) s
        where r.status <> ''lobby'' and r.seats @> jsonb_build_array(jsonb_build_object(''user'', $1)) and s ->> ''user'' is not null', g)
      into part using p_user;
    met := met || part;
  end loop;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('user', c.user_id, 'name', c.name, 'last', c.last) order by c.last desc), '[]')
      from (select p.user_id, p.name, max((m ->> 'at')::timestamptz) as last
              from jsonb_array_elements(met) m join regolith.players p on p.user_id = (m ->> 'user')::uuid
             where p.user_id <> p_user group by p.user_id, p.name order by 3 desc limit 50) c
  );
end;
$$;

create or replace function regolith.invite_contacts()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select case when auth.uid() is null then '[]'::jsonb else regolith.contacts_of(auth.uid()) end;
$$;

-- ---------------------------------------------------------------- the invited player

-- Invitations you can still answer: the game hasn't started and has a seat for you.
create or replace function regolith.my_invites()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  i regolith.invites;
  r jsonb;
  v_out jsonb := '[]';
begin
  for i in select * from regolith.invites x where x.to_user = uid and x.status = 'pending' order by x.updated_at desc limit 50 loop
    r := regolith.any_room(i.game, i.room);
    continue when r is null or r ->> 'status' <> 'lobby' or (r ->> 'open')::int = 0 or r -> 'members' ? uid::text;
    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'id', i.id, 'game', i.game, 'room', i.room, 'from', r -> 'seats' -> 0 ->> 'name', 'at', i.updated_at,
      'open', r -> 'open', 'cpus', r -> 'cpus', 'players', r -> 'players'));
  end loop;
  return v_out;
end;
$$;

-- Say yes (takes a seat; returns { game, room }) or no (returns null).
create or replace function regolith.answer_invite(p_invite uuid, p_accept boolean, p_name text default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  i regolith.invites;
  r jsonb;
  nm text := left(btrim(coalesce(p_name, '')), 16);
begin
  select * into i from regolith.invites x where x.id = p_invite and x.to_user = uid for update;
  if i.id is null or i.status not in ('pending', 'accepted') then raise exception 'That invitation is no longer open'; end if;
  if not coalesce(p_accept, false) then
    update regolith.invites x set status = 'declined', updated_at = now() where x.id = i.id and x.status = 'pending';
    return null;
  end if;
  r := regolith.any_room(i.game, i.room);
  if r is null then raise exception 'The host closed that game'; end if;
  if nm = '' or lower(nm) = 'you' then nm := (select p.name from regolith.players p where p.user_id = uid); end if;
  -- refuses a full or started game itself, and does nothing if you're already in
  execute format('select %I.join_room($1, $2)', i.game) using r ->> 'code', nm;
  update regolith.invites x set status = 'accepted', updated_at = now() where x.id = i.id and x.status = 'pending';
  return jsonb_build_object('game', i.game, 'room', i.room);
end;
$$;

-- ---------------------------------------------------------------- the host

-- Who has been invited to your game: [{ id, label, user, status }], where status is 'pending',
-- 'declined', 'joined' or 'left'.
create or replace function regolith.room_invites(p_game text, p_room uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  r jsonb := regolith.any_room(p_game, p_room);
begin
  if r is null or (r ->> 'host')::uuid is distinct from auth.uid() then raise exception 'Only the host can see who is invited'; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'label', i.label, 'user', i.to_user, 'status',
             case when i.to_user is not null and r -> 'members' ? i.to_user::text then 'joined' when i.status = 'accepted' then 'left' else i.status end) order by i.created_at), '[]')
      from regolith.invites i where i.game = p_game and i.room = p_room and i.status <> 'cancelled'
  );
end;
$$;

create or replace function regolith.cancel_invite(p_invite uuid)
returns void
language sql volatile security definer set search_path = ''
as $$
  update regolith.invites i set status = 'cancelled', updated_at = now() where i.id = p_invite and i.from_user = auth.uid() and i.status = 'pending';
$$;

-- ---------------------------------------------------------------- server only (service role)

-- Records an invitation from p_from, to a contact (p_to) or a Google address (p_email). Returns
-- { error } with something to tell the host, or what the push needs:
-- { id, to (null: hasn't signed in here yet), alerts (has a device with alerts on), from, players, cpus }.
create or replace function regolith.srv_invite(p_from uuid, p_game text, p_room uuid, p_to uuid default null, p_email text default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  r jsonb;
  old regolith.invites;
  v_to uuid := p_to;
  v_key text;
  v_label text;
  v_id uuid;
begin
  if not exists (select 1 from regolith.players p where p.user_id = p_from) then
    return jsonb_build_object('error', 'Sign in with Google to invite people.');
  end if;
  r := regolith.any_room(p_game, p_room);
  if r is null or (r ->> 'host')::uuid is distinct from p_from then return jsonb_build_object('error', 'Only the host can invite people to this game.'); end if;
  if r ->> 'status' <> 'lobby' then return jsonb_build_object('error', 'The game has already started.'); end if;
  if (r ->> 'open')::int = 0 then return jsonb_build_object('error', 'Every seat is taken. Add a seat, or open one, first.'); end if;

  if p_email is not null then
    v_key := regolith.email_key(p_email);
    if v_key is null then return jsonb_build_object('error', 'That doesn’t look like an email address.'); end if;
    v_label := lower(btrim(p_email));
    select p.user_id into v_to from regolith.players p join auth.identities i on i.user_id = p.user_id and i.provider = 'google'
     where regolith.email_key(i.identity_data ->> 'email') = v_key limit 1;
  else
    select c ->> 'name' into v_label from jsonb_array_elements(regolith.contacts_of(p_from)) c where (c ->> 'user')::uuid = p_to;
    if v_label is null then return jsonb_build_object('error', 'Invite them by their Gmail address instead.'); end if;
  end if;
  if v_to = p_from then return jsonb_build_object('error', 'That’s you. You already have a seat.'); end if;
  if v_to is not null and r -> 'members' ? v_to::text then return jsonb_build_object('error', v_label || ' is already in this game.'); end if;

  -- one host's invitations at a time, so the limits below hold when two are sent at once
  perform pg_advisory_xact_lock(hashtextextended('regolith.invites:' || p_from::text, 0));
  if (select coalesce(sum(i.sent), 0) from regolith.invites i where i.from_user = p_from and i.updated_at > now() - interval '1 day') >= 30 then
    return jsonb_build_object('error', 'That’s a lot of invitations for one day. Send the game’s link instead.');
  end if;
  select * into old from regolith.invites i where i.room = p_room and (i.to_user = v_to or i.to_email = v_key) limit 1;
  if old.status = 'pending' then return jsonb_build_object('error', v_label || ' is already invited.'); end if;
  if old.status = 'declined' then return jsonb_build_object('error', v_label || ' said no to this game. If that was a slip, send them the link.'); end if;
  if old.sent >= 3 then return jsonb_build_object('error', 'You’ve invited ' || v_label || ' to this game three times. Send them the link instead.'); end if;

  if old.id is not null then
    update regolith.invites i set status = 'pending', label = v_label, sent = i.sent + 1, updated_at = now() where i.id = old.id returning i.id into v_id;
  else
    insert into regolith.invites (game, room, from_user, to_user, to_email, label)
    values (p_game, p_room, p_from, v_to, case when v_to is null then v_key end, v_label) returning id into v_id;
  end if;
  -- accepted ones stay: they're how each of you finds the other again
  delete from regolith.invites i where i.from_user = p_from and i.status <> 'accepted' and i.updated_at < now() - interval '60 days';

  return jsonb_build_object(
    'id', v_id, 'to', v_to, 'alerts', exists (select 1 from regolith.push_subscriptions s where s.user_id = v_to),
    'from', r -> 'seats' -> 0 ->> 'name', 'cpus', r -> 'cpus', 'players', r -> 'players'
  );
end;
$$;

-- ---------------------------------------------------------------- who may call what

revoke execute on function regolith.room_games() from public, anon, authenticated;
revoke execute on function regolith.email_key(text) from public, anon, authenticated;
revoke execute on function regolith.any_room(text, uuid) from public, anon, authenticated;
revoke execute on function regolith.account_name(uuid) from public, anon, authenticated;
revoke execute on function regolith.contacts_of(uuid) from public, anon, authenticated;
revoke execute on function regolith.srv_invite(uuid, text, uuid, uuid, text) from public, anon, authenticated;
revoke execute on function regolith.check_in(text) from public, anon;
revoke execute on function regolith.invite_contacts() from public, anon;
revoke execute on function regolith.my_invites() from public, anon;
revoke execute on function regolith.answer_invite(uuid, boolean, text) from public, anon;
revoke execute on function regolith.room_invites(text, uuid) from public, anon;
revoke execute on function regolith.cancel_invite(uuid) from public, anon;
grant execute on function regolith.check_in(text) to authenticated;
grant execute on function regolith.invite_contacts() to authenticated;
grant execute on function regolith.my_invites() to authenticated;
grant execute on function regolith.answer_invite(uuid, boolean, text) to authenticated;
grant execute on function regolith.room_invites(text, uuid) to authenticated;
grant execute on function regolith.cancel_invite(uuid) to authenticated;
grant execute on function regolith.srv_invite(uuid, text, uuid, uuid, text) to service_role;

-- ---------------------------------------------------------------- people who signed in before this

-- Everyone with a Google account who has already used this site can be invited straight away.
insert into regolith.players (user_id, name)
select u.id, regolith.account_name(u.id)
  from auth.users u
 where exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'google')
   and (exists (select 1 from regolith.saves s where s.user_id = u.id)
     or exists (select 1 from regolith.push_subscriptions s where s.user_id = u.id)
     or exists (select 1 from regolith.rooms r where u.id = any (r.members) or r.seats @> jsonb_build_array(jsonb_build_object('user', u.id)))
     or exists (select 1 from fathom.rooms r where u.id = any (r.members) or r.seats @> jsonb_build_array(jsonb_build_object('user', u.id))))
on conflict (user_id) do nothing;

notify pgrst, 'reload schema';
