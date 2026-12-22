-- FridgeIQ: Familie (gemeinsamer Vorrat und Einkaufsliste, höchstens 6 Personen)
-- Nach wg-setup.sql, wg-rezepte.sql und mehrere-geraete.sql einmal im Supabase-Dashboard unter
-- „SQL Editor“ einfügen und auf „Run“ klicken. Mehrmaliges Ausführen schadet nicht.
-- Achtung: Wird später wg-setup.sql, wg-rezepte.sql oder mehrere-geraete.sql erneut ausgeführt,
-- diese Datei danach wieder ausführen.
--
-- Unterschied zur WG: households.family = true. Kein Besitzer pro Produkt (macht die App),
-- eigene Rezepte sieht nur, wer sie gespeichert hat (Zugriffsregel unten).

alter table public.households add column if not exists family boolean not null default false;

-- Austreten: in der Familie werden die eigenen Rezept-Zeilen gelöscht (das Handy behält sie).
-- Sonst lägen sie beim erneuten Beitritt (neue Mitglieds-ID) doppelt vor.
create or replace function public.leave_household() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  hid uuid;
begin
  if me is null then raise exception 'Nicht angemeldet'; end if;
  delete from public.members where user_id = me returning household_id into hid;
  if hid is null then return; end if;
  delete from public.recipes r using public.households h
    where r.household_id = hid and h.id = hid and h.family and r.updated_by = me;
  -- Letzte Person weg: Haushalt samt Vorrat und Liste löschen
  if not exists (select 1 from public.members where household_id = hid) then
    delete from public.households where id = hid;
  end if;
end $$;

create or replace function public.create_family(p_name text, p_member_name text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  hh public.households;
  m public.members;
begin
  if me is null then raise exception 'Nicht angemeldet'; end if;
  perform public.leave_household();
  insert into public.households (name, invite_code, family)
    values (trim(p_name), private.new_invite_code(), true)
    returning * into hh;
  insert into public.members (household_id, user_id, name)
    values (hh.id, me, trim(p_member_name))
    returning * into m;
  return json_build_object('household_id', hh.id, 'name', hh.name, 'invite_code', hh.invite_code,
                           'member_id', m.id, 'family', true);
end $$;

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
  -- Zeile sperren, damit nicht zwei gleichzeitig den letzten Platz bekommen
  select * into hh from public.households
    where not solo
      and invite_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
    for update;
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
    -- Vor dem Austreten aus dem alten Haushalt prüfen
    if hh.family and (select count(*) from public.members where household_id = hh.id) >= 6 then
      raise exception 'Familie ist voll';
    end if;
    perform public.leave_household();
    insert into public.members (household_id, user_id, name)
      values (hh.id, me, trim(p_member_name))
      returning * into m;
  end if;
  return json_build_object('household_id', hh.id, 'name', hh.name, 'invite_code', hh.invite_code,
                           'member_id', m.id, 'solo', hh.solo, 'family', hh.family, 'member_name', m.name);
end $$;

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
                           'member_id', m.id, 'solo', hh.solo, 'family', hh.family, 'member_name', m.name);
end $$;

revoke all on function public.leave_household() from public, anon;
grant execute on function public.leave_household() to authenticated;
revoke all on function public.create_family(text, text) from public, anon;
revoke all on function public.join_household(text, text) from public, anon;
revoke all on function public.ensure_household(text) from public, anon;
grant execute on function public.create_family(text, text) to authenticated;
grant execute on function public.join_household(text, text) to authenticated;
grant execute on function public.ensure_household(text) to authenticated;

-- Eigene Rezepte: in der Familie nur die selbst gespeicherten (updated_by setzt der Server)
drop policy if exists "Rezepte lesen" on public.recipes;
drop policy if exists "Rezepte ändern" on public.recipes;
create policy "Rezepte lesen" on public.recipes for select to authenticated
  using (household_id = (select private.my_household_id())
    and (updated_by = (select auth.uid())
      or not exists (select 1 from public.households h where h.id = household_id and h.family)));
create policy "Rezepte ändern" on public.recipes for update to authenticated
  using (household_id = (select private.my_household_id())
    and (updated_by = (select auth.uid())
      or not exists (select 1 from public.households h where h.id = household_id and h.family)))
  with check (household_id = (select private.my_household_id()));
