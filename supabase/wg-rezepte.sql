-- FridgeIQ: eigene Rezepte in der WG teilen
-- Nach wg-setup.sql einmal im Supabase-Dashboard unter „SQL Editor“ einfügen und auf „Run“ klicken.
-- Mehrmaliges Ausführen schadet nicht.
--
-- recipes: eigene (importierte) Rezepte der WG, Rezept als JSON in „data“.
-- Wie beim Vorrat sieht jede Person nur die Rezepte der eigenen WG,
-- und gelöscht wird nur mit deleted = true.

create table if not exists public.recipes (
  id uuid not null,
  household_id uuid not null references public.households (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 60000),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  -- Die ID gilt pro WG: Wer die WG wechselt, kann seine Rezepte mitnehmen
  primary key (household_id, id)
);

-- Zeitstempel und Bearbeiter setzt der Server (Funktion aus wg-setup.sql)
drop trigger if exists recipes_touch on public.recipes;
create trigger recipes_touch before insert or update on public.recipes
  for each row execute function private.touch();

alter table public.recipes enable row level security;

drop policy if exists "Rezepte lesen" on public.recipes;
drop policy if exists "Rezepte anlegen" on public.recipes;
drop policy if exists "Rezepte ändern" on public.recipes;
create policy "Rezepte lesen" on public.recipes for select to authenticated
  using (household_id = (select private.my_household_id()));
create policy "Rezepte anlegen" on public.recipes for insert to authenticated
  with check (household_id = (select private.my_household_id()));
create policy "Rezepte ändern" on public.recipes for update to authenticated
  using (household_id = (select private.my_household_id()))
  with check (household_id = (select private.my_household_id()));

-- Nur für angemeldete Nutzer freigeben, nie für „anon“
revoke all on public.recipes from anon;
grant select, insert, update on public.recipes to authenticated;

-- Live-Abgleich
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'recipes') then
    alter publication supabase_realtime add table public.recipes;
  end if;
end $$;
