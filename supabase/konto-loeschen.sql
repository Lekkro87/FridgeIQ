-- FridgeIQ: Konto löschen (einmal im Supabase SQL Editor ausführen, nach wg-setup/mehrere-geraete/community)
-- Löscht das Konto samt Profil, Mitgliedschaft, Community-Profil, Beiträgen, Likes, Kommentaren, Meldungen und Zählern.
-- Die Dateien (Videos, Fotos, Avatare) löscht die App vorher über die Speicher-Schnittstelle.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then raise exception 'Nicht angemeldet'; end if;
  -- Aus der WG austreten (löscht Haushalt samt Vorrat, wenn man allein war)
  perform public.leave_household();
  -- Rest hängt per "on delete cascade" am Konto
  delete from auth.users where id = me;
end $$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
