-- FridgeIQ: Beiträge melden + Standbild für Videos (Link-Vorschau)
-- Einmal im Supabase-Dashboard unter „SQL Editor“ einfügen und auf „Run“ klicken
-- (nach community.sql und community-fotos.sql). Mehrmaliges Ausführen schadet nicht.
--
-- Was sich ändert:
--   community_posts   neue Spalte „thumb_path“: Standbild eines Kochvideos (Ordner <user_id>/ im Bereich
--                     „community-images“). Die App erstellt es beim Hochladen im Browser. Alte Videos haben
--                     keins, dort zeigt die Link-Vorschau das App-Logo.
--   post_reports      Meldungen von Beiträgen. Angemeldete Personen dürfen melden (nicht den eigenen Beitrag,
--                     jeden Beitrag nur einmal, höchstens 20 Meldungen pro Stunde). Lesen kann sie niemand
--                     in der App, nur du im Supabase-Dashboard (Table Editor → post_reports).
--
-- So prüfst du Meldungen (SQL Editor): Beiträge mit den meisten Meldungen zuerst
--   select p.id, p.title, left(p.description, 60) as text, count(*) as meldungen,
--          string_agg(distinct r.reason, ', ') as gruende
--   from public.post_reports r join public.community_posts p on p.id = r.post_id
--   group by p.id, p.title, p.description order by meldungen desc, max(r.created_at) desc;
-- Beitrag entfernen: im Table Editor (community_posts) die Zeile löschen. Likes, Kommentare und
-- Meldungen dazu verschwinden mit. (Dateien im Speicher bleiben liegen, bei Bedarf dort löschen.)

-- ---------- Standbild ----------

alter table public.community_posts add column if not exists thumb_path text;
alter table public.community_posts drop constraint if exists community_posts_thumb_path_check;
alter table public.community_posts add constraint community_posts_thumb_path_check
  check (thumb_path is null or (kind = 'video' and char_length(thumb_path) < 200));

-- Anlegen: Video, Foto und Standbild müssen im eigenen Ordner liegen (<user_id>/…)
drop policy if exists "Beitrag anlegen" on public.community_posts;
create policy "Beitrag anlegen" on public.community_posts for insert to authenticated
  with check (user_id = (select auth.uid())
              and (video_path is null or video_path like (select auth.uid())::text || '/%')
              and (image_path is null or image_path like (select auth.uid())::text || '/%')
              and (thumb_path is null or thumb_path like (select auth.uid())::text || '/%'));

-- ---------- Meldungen ----------

create table if not exists public.post_reports (
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason text not null check (reason in ('spam', 'unangemessen', 'urheberrecht', 'sonstiges')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id) -- jede Person meldet einen Beitrag nur einmal
);
create index if not exists post_reports_created_idx on public.post_reports (created_at desc);

-- Höchstens 20 Meldungen pro Stunde und Person; Zeitpunkt bestimmt der Server
create or replace function private.limit_reports() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.created_at := now();
  if (select count(*) from public.post_reports
      where user_id = new.user_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Zu viele Meldungen' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists reports_limit on public.post_reports;
create trigger reports_limit before insert on public.post_reports
  for each row execute function private.limit_reports();

alter table public.post_reports enable row level security;
drop policy if exists "Beitrag melden" on public.post_reports;
-- Nur als man selbst und nie den eigenen Beitrag
create policy "Beitrag melden" on public.post_reports for insert to authenticated
  with check (user_id = (select auth.uid())
              and not exists (select 1 from public.community_posts p
                              where p.id = post_id and p.user_id = (select auth.uid())));

revoke all on public.post_reports from anon, authenticated;
grant insert on public.post_reports to authenticated;
