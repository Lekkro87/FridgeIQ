-- FridgeIQ: Tageslimit für „Kühlschrankfoto“ (jedes Foto kostet beim Auswerten durch Claude etwas Geld)
-- Einmal im Supabase-Dashboard unter „SQL Editor“ einfügen und auf „Run“ klicken
-- (nach wg-setup.sql, das das Schema „private“ anlegt). Kann gefahrlos mehrmals ausgeführt werden.
--
-- Die Vercel-Funktion api/fridge.ts ruft vor jedem Auswerten claim_fridge_scan() mit dem Login
-- des Nutzers auf. Ohne diese Funktion wird nichts ausgewertet.
-- Gespeichert wird nur, wer wann ein Foto geschickt hat (keine Bilder), nach 2 Tagen gelöscht.

create table if not exists private.fridge_scans (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists fridge_scans_user_at on private.fridge_scans (user_id, at);
create index if not exists fridge_scans_at on private.fridge_scans (at);
alter table private.fridge_scans enable row level security;
revoke all on private.fridge_scans from public, anon, authenticated;

-- Höchstens 10 Fotos pro Konto und 150 insgesamt in 24 Stunden. Gast-Konten (anonym) dürfen nicht.
create or replace function public.claim_fridge_scan() returns json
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
  perform pg_advisory_xact_lock(hashtext('claim_fridge_scan'));
  select count(*) into mine from private.fridge_scans where user_id = me and at > now() - interval '1 day';
  if mine >= 10 then return json_build_object('ok', false, 'reason', 'user'); end if;
  select count(*) into total from private.fridge_scans where at > now() - interval '1 day';
  if total >= 150 then return json_build_object('ok', false, 'reason', 'global'); end if;
  delete from private.fridge_scans where at < now() - interval '2 days';
  insert into private.fridge_scans (user_id) values (me);
  return json_build_object('ok', true, 'left', 9 - mine);
end $$;

revoke all on function public.claim_fridge_scan() from public, anon;
grant execute on function public.claim_fridge_scan() to authenticated;
