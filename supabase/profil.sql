-- FridgeIQ: Konto-Profil (Name, Antworten aus den Startfragen, Ernährungsziel)
-- Einmal im Supabase-Dashboard unter „SQL Editor“ einfügen und auf „Run“ klicken
-- (nach wg-setup.sql). Kann gefahrlos mehrmals ausgeführt werden.
--
-- Jede Person sieht und ändert nur ihr eigenes Profil (Row Level Security).
-- Das Profil steht als JSON in „data“, genau wie die App es speichert.

create table if not exists public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 10000),
  updated_at timestamptz not null default now()
);

-- Zeitstempel setzt immer der Server
create or replace function private.touch_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before insert or update on public.profiles
  for each row execute function private.touch_profile();

alter table public.profiles enable row level security;

drop policy if exists "eigenes Profil lesen" on public.profiles;
drop policy if exists "eigenes Profil anlegen" on public.profiles;
drop policy if exists "eigenes Profil ändern" on public.profiles;
create policy "eigenes Profil lesen" on public.profiles for select to authenticated
  using (user_id = (select auth.uid()));
create policy "eigenes Profil anlegen" on public.profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "eigenes Profil ändern" on public.profiles for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Nur für angemeldete Nutzer freigeben, nie für „anon“. Löschen geht nur mit dem Konto.
revoke all on public.profiles from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
