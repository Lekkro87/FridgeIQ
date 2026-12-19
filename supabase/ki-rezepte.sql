-- FridgeIQ: Tageslimit für „KI-Rezepte“ (jeder Vorschlag kostet beim Erstellen durch Claude etwas Geld)
-- Einmal im Supabase-Dashboard unter „SQL Editor“ einfügen und auf „Run“ klicken
-- (nach wg-setup.sql, das das Schema „private“ anlegt). Kann gefahrlos mehrmals ausgeführt werden.
--
-- Die Vercel-Funktion api/recipe.ts ruft vor jedem Erstellen claim_recipe_ai() mit dem Login
-- des Nutzers auf. Ohne diese Funktion wird nichts erstellt.
-- Gespeichert wird nur, wer wann einen Vorschlag angefordert hat (keinen Inhalt), nach 2 Tagen gelöscht.

create table if not exists private.recipe_ai_uses (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists recipe_ai_uses_user_at on private.recipe_ai_uses (user_id, at);
create index if not exists recipe_ai_uses_at on private.recipe_ai_uses (at);
alter table private.recipe_ai_uses enable row level security;
revoke all on private.recipe_ai_uses from public, anon, authenticated;

-- Höchstens 20 Vorschläge pro Konto und 300 insgesamt in 24 Stunden. Gast-Konten (anonym) dürfen nicht.
create or replace function public.claim_recipe_ai() returns json
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  mine int;
  total int;
begin
  if me is null then raise exception 'Nicht angemeldet'; end if;
  if coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    return json_build_object('ok', false, 'reason', 'anonymous');
  end if;
  perform pg_advisory_xact_lock(hashtext('claim_recipe_ai'));
  select count(*) into mine from private.recipe_ai_uses where user_id = me and at > now() - interval '1 day';
  if mine >= 20 then return json_build_object('ok', false, 'reason', 'user'); end if;
  select count(*) into total from private.recipe_ai_uses where at > now() - interval '1 day';
  if total >= 300 then return json_build_object('ok', false, 'reason', 'global'); end if;
  delete from private.recipe_ai_uses where at < now() - interval '2 days';
  insert into private.recipe_ai_uses (user_id) values (me);
  return json_build_object('ok', true, 'left', 19 - mine);
end $$;

revoke all on function public.claim_recipe_ai() from public, anon;
grant execute on function public.claim_recipe_ai() to authenticated;
