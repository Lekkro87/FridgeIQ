-- FridgeIQ: gemeinsamer WG-Vorrat
-- Einmal im Supabase-Dashboard unter „SQL Editor“ einfügen und auf „Run“ klicken.
-- Danach genauso supabase/wg-rezepte.sql ausführen (eigene Rezepte teilen).
--
-- Aufbau:
--   households  eine WG (Name + Einladungscode)
--   members     wer in welcher WG ist (Anzeigename)
--   items       Vorrat der WG   (Produkt als JSON in „data“)
--   shopping    Einkaufsliste der WG
-- Jede Person sieht nur die Daten ihrer eigenen WG (Row Level Security).
-- Gelöscht wird nicht wirklich, sondern mit deleted = true markiert,
-- damit die anderen Handys die Löschung live mitbekommen.

-- Hilfsfunktionen in einem nicht öffentlichen Schema (nicht über die API erreichbar)
create schema if not exists private;

-- ---------- Tabellen ----------
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);
create index members_household_idx on public.members (household_id);

create table public.items (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 20000),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create index items_household_idx on public.items (household_id);

create table public.shopping (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 20000),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create index shopping_household_idx on public.shopping (household_id);

-- Zeitstempel und Bearbeiter setzt immer der Server
create function private.touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := (select auth.uid());
  return new;
end $$;
create trigger items_touch before insert or update on public.items
  for each row execute function private.touch();
create trigger shopping_touch before insert or update on public.shopping
  for each row execute function private.touch();

-- Einladungscode: 12 zufällige Zeichen (60 Bit), ohne verwechselbare Zeichen wie 0/O und 1/I.
-- Der Zufall kommt aus gen_random_uuid (kryptografisch sicher); es werden nur Bytes ohne
-- feste UUID-Bits verwendet. 256 ist durch 32 teilbar, daher ist jedes Zeichen gleich wahrscheinlich.
create function private.new_invite_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea := uuid_send(gen_random_uuid());
  code text := '';
begin
  for i in 0..11 loop
    code := code || substr(alphabet, get_byte(b, case when i < 6 then i else i + 4 end) % 32 + 1, 1);
  end loop;
  return code;
end $$;
revoke all on function private.new_invite_code() from public;

-- Fehlversuche beim Beitreten (gegen Durchprobieren von Codes). Nur intern, nicht über die API erreichbar.
create table private.join_attempts (
  user_id uuid not null,
  at timestamptz not null default now()
);
create index join_attempts_user_idx on private.join_attempts (user_id, at);

-- WG der angemeldeten Person (für die Zugriffsregeln)
create function private.my_household_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select household_id from public.members where user_id = (select auth.uid())
$$;
revoke all on function private.my_household_id() from public;
grant usage on schema private to authenticated;
grant execute on function private.my_household_id() to authenticated;

-- ---------- Zugriffsregeln (Row Level Security) ----------
alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.items enable row level security;
alter table public.shopping enable row level security;

create policy "eigene WG sehen" on public.households for select to authenticated
  using (id = (select private.my_household_id()));

create policy "Mitbewohner sehen" on public.members for select to authenticated
  using (household_id = (select private.my_household_id()));
create policy "eigenen Namen ändern" on public.members for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and household_id = (select private.my_household_id()));

create policy "Vorrat lesen" on public.items for select to authenticated
  using (household_id = (select private.my_household_id()));
create policy "Vorrat anlegen" on public.items for insert to authenticated
  with check (household_id = (select private.my_household_id()));
create policy "Vorrat ändern" on public.items for update to authenticated
  using (household_id = (select private.my_household_id()))
  with check (household_id = (select private.my_household_id()));

create policy "Liste lesen" on public.shopping for select to authenticated
  using (household_id = (select private.my_household_id()));
create policy "Liste anlegen" on public.shopping for insert to authenticated
  with check (household_id = (select private.my_household_id()));
create policy "Liste ändern" on public.shopping for update to authenticated
  using (household_id = (select private.my_household_id()))
  with check (household_id = (select private.my_household_id()));

-- Tabellen ausdrücklich für die App freigeben (nur angemeldete Nutzer, nie „anon“)
revoke all on public.households, public.members, public.items, public.shopping from anon;
grant select on public.households to authenticated;
grant select, update (name) on public.members to authenticated;
grant select, insert, update on public.items, public.shopping to authenticated;

-- ---------- WG gründen, beitreten, verlassen ----------
-- Diese Funktionen brauchen erweiterte Rechte (wer beitritt, ist noch kein Mitglied).
-- Sie prüfen deshalb selbst, wer angemeldet ist, und sind nur für angemeldete Nutzer aufrufbar.

create function public.leave_household() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  hid uuid;
begin
  if me is null then raise exception 'Nicht angemeldet'; end if;
  delete from public.members where user_id = me returning household_id into hid;
  -- Letzte Person weg: WG samt Vorrat und Liste löschen
  if hid is not null and not exists (select 1 from public.members where household_id = hid) then
    delete from public.households where id = hid;
  end if;
end $$;

create function public.create_household(p_name text, p_member_name text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  hh public.households;
  m public.members;
begin
  if me is null then raise exception 'Nicht angemeldet'; end if;
  perform public.leave_household();
  insert into public.households (name, invite_code)
    values (trim(p_name), private.new_invite_code())
    returning * into hh;
  insert into public.members (household_id, user_id, name)
    values (hh.id, me, trim(p_member_name))
    returning * into m;
  return json_build_object('household_id', hh.id, 'name', hh.name, 'invite_code', hh.invite_code, 'member_id', m.id);
end $$;

create function public.join_household(p_code text, p_member_name text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  hh public.households;
  m public.members;
begin
  if me is null then raise exception 'Nicht angemeldet'; end if;
  -- Höchstens 10 falsche Codes pro Stunde und Konto
  if (select count(*) from private.join_attempts
      where user_id = me and at > now() - interval '1 hour') >= 10 then
    raise exception 'Zu viele Versuche';
  end if;
  -- Bindestriche und Leerzeichen ignorieren, Groß-/Kleinschreibung egal
  select * into hh from public.households
    where invite_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if not found then
    -- Fehlversuch merken. Kein raise, sonst würde der Eintrag wieder zurückgerollt.
    delete from private.join_attempts where at < now() - interval '1 day';
    insert into private.join_attempts (user_id) values (me);
    return null;
  end if;
  select * into m from public.members where user_id = me;
  if found and m.household_id = hh.id then
    update public.members set name = trim(p_member_name) where id = m.id returning * into m;
  else
    perform public.leave_household();
    insert into public.members (household_id, user_id, name)
      values (hh.id, me, trim(p_member_name))
      returning * into m;
  end if;
  return json_build_object('household_id', hh.id, 'name', hh.name, 'invite_code', hh.invite_code, 'member_id', m.id);
end $$;

revoke all on function public.leave_household() from public, anon;
revoke all on function public.create_household(text, text) from public, anon;
revoke all on function public.join_household(text, text) from public, anon;
grant execute on function public.leave_household() to authenticated;
grant execute on function public.create_household(text, text) to authenticated;
grant execute on function public.join_household(text, text) to authenticated;

-- ---------- Live-Abgleich (Realtime) ----------
alter publication supabase_realtime add table public.items, public.shopping, public.members;
