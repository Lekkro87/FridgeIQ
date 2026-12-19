-- FridgeIQ: Vorrat und Einkaufsliste auf mehreren Geräten desselben Kontos
-- Nach wg-setup.sql und wg-rezepte.sql einmal im Supabase-Dashboard unter „SQL Editor“
-- einfügen und auf „Run“ klicken. Mehrmaliges Ausführen schadet nicht.
--
-- Idee: Jedes Konto bekommt automatisch einen privaten „Ein-Personen-Haushalt“ (solo = true).
-- Der nutzt dieselben Tabellen und denselben Abgleich wie eine WG. Wer sich auf einem
-- zweiten Gerät anmeldet, landet im selben Haushalt und sieht dieselben Daten.
-- Solo-Haushalte können nicht per Einladungscode betreten werden.

alter table public.households add column if not exists solo boolean not null default false;

-- Beitreten: nur zu echten WGs (nicht zu privaten Haushalten)
create or replace function public.join_household(p_code text, p_member_name text) returns json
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
    where not solo
      and invite_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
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
  return json_build_object('household_id', hh.id, 'name', hh.name, 'invite_code', hh.invite_code,
                           'member_id', m.id, 'solo', hh.solo, 'member_name', m.name);
end $$;

-- Haushalt des Kontos holen; gibt es noch keinen, wird ein privater angelegt.
create or replace function public.ensure_household(p_member_name text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  hh public.households;
  m public.members;
begin
  if me is null then raise exception 'Nicht angemeldet'; end if;
  select * into m from public.members where user_id = me;
  if found then
    select * into hh from public.households where id = m.household_id;
  else
    insert into public.households (name, invite_code, solo)
      values ('Mein Vorrat', private.new_invite_code(), true)
      returning * into hh;
    insert into public.members (household_id, user_id, name)
      values (hh.id, me, left(coalesce(nullif(trim(p_member_name), ''), 'Ich'), 40))
      returning * into m;
  end if;
  return json_build_object('household_id', hh.id, 'name', hh.name, 'invite_code', hh.invite_code,
                           'member_id', m.id, 'solo', hh.solo, 'member_name', m.name);
end $$;

revoke all on function public.join_household(text, text) from public, anon;
revoke all on function public.ensure_household(text) from public, anon;
grant execute on function public.join_household(text, text) to authenticated;
grant execute on function public.ensure_household(text) to authenticated;
