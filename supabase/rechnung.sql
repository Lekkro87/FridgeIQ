-- FridgeIQ: Tageslimit für „Rechnung scannen“ (jede Rechnung kostet beim Auslesen durch Claude etwas Geld)
-- Einmal im Supabase-Dashboard unter „SQL Editor“ einfügen und auf „Run“ klicken
-- (nach wg-setup.sql, das das Schema „private“ anlegt). Kann gefahrlos mehrmals ausgeführt werden.
--
-- Die Vercel-Funktion api/receipt.ts ruft vor jedem Auslesen claim_receipt_scan() mit dem Login
-- des Nutzers auf. Ohne diese Funktion wird nichts ausgelesen.
-- Gespeichert wird nur, wer wann gescannt hat (keine Bilder, keine Positionen), nach 2 Tagen gelöscht.

create table if not exists private.receipt_scans (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists receipt_scans_user_at on private.receipt_scans (user_id, at);
create index if not exists receipt_scans_at on private.receipt_scans (at);
-- Das Schema „private“ ist nicht über die API erreichbar, trotzdem doppelt absichern
alter table private.receipt_scans enable row level security;
revoke all on private.receipt_scans from public, anon, authenticated;

-- Höchstens 20 Scans pro Konto und 300 insgesamt in 24 Stunden. Gast-Konten (anonym) dürfen nicht.
create or replace function public.claim_receipt_scan() returns json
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
  -- Gleichzeitige Anfragen nacheinander zählen
  perform pg_advisory_xact_lock(hashtext('claim_receipt_scan'));
  select count(*) into mine from private.receipt_scans where user_id = me and at > now() - interval '1 day';
  if mine >= 20 then return json_build_object('ok', false, 'reason', 'user'); end if;
  select count(*) into total from private.receipt_scans where at > now() - interval '1 day';
  if total >= 300 then return json_build_object('ok', false, 'reason', 'global'); end if;
  delete from private.receipt_scans where at < now() - interval '2 days';
  insert into private.receipt_scans (user_id) values (me);
  return json_build_object('ok', true, 'left', 19 - mine);
end $$;

revoke all on function public.claim_receipt_scan() from public, anon;
grant execute on function public.claim_receipt_scan() to authenticated;
