-- FridgeIQ: Foto- und Text-Beiträge in der Community (wie bei Twitter: Text, dazu optional ein Foto)
-- Einmal im Supabase-Dashboard unter „SQL Editor“ einfügen und auf „Run“ klicken
-- (nach community.sql). Mehrmaliges Ausführen schadet nicht. Bestehende Videos bleiben unverändert.
--
-- Was sich ändert:
--   community_posts   neue Spalten „kind“ ('video' oder 'text') und „image_path“ (Foto, nur bei 'text');
--                     bei 'text' ist der Text in „description“ (bis 500 Zeichen), Titel und Video sind leer
--   Speicher          neuer Bereich „community-images“ (JPG/PNG/WEBP bis 5 MB), schreiben nur im Ordner <user_id>/

alter table public.community_posts add column if not exists kind text not null default 'video';
alter table public.community_posts add column if not exists image_path text;

alter table public.community_posts drop constraint if exists community_posts_kind_check;
alter table public.community_posts add constraint community_posts_kind_check check (kind in ('video', 'text'));

-- Video-Beiträge brauchen ein Video; Text-Beiträge keins
alter table public.community_posts alter column video_path drop not null;
alter table public.community_posts drop constraint if exists community_posts_image_path_check;
alter table public.community_posts add constraint community_posts_image_path_check
  check (image_path is null or char_length(image_path) < 200);

-- Titel: Video 2–80 Zeichen, Text-Beitrag höchstens 80 (darf leer sein)
alter table public.community_posts drop constraint if exists community_posts_title_check;
alter table public.community_posts add constraint community_posts_title_check
  check ((kind = 'video' and char_length(title) between 2 and 80) or (kind = 'text' and char_length(title) <= 80));

-- Was zu welcher Art gehört
alter table public.community_posts drop constraint if exists community_posts_kind_content;
alter table public.community_posts add constraint community_posts_kind_content check (
  (kind = 'video' and video_path is not null and image_path is null)
  or (kind = 'text' and video_path is null and (char_length(btrim(description)) > 0 or image_path is not null))
);

-- Anlegen: Video und Foto müssen im eigenen Ordner liegen (<user_id>/…)
drop policy if exists "Beitrag anlegen" on public.community_posts;
create policy "Beitrag anlegen" on public.community_posts for insert to authenticated
  with check (user_id = (select auth.uid())
              and (video_path is null or video_path like (select auth.uid())::text || '/%')
              and (image_path is null or image_path like (select auth.uid())::text || '/%'));

-- Speicher für Fotos (öffentlich lesbar wie die Videos, damit geteilte Links ohne Anmeldung gehen)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('community-images', 'community-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Community-Fotos hochladen" on storage.objects;
drop policy if exists "Community-Fotos ersetzen" on storage.objects;
drop policy if exists "Community-Fotos löschen" on storage.objects;
create policy "Community-Fotos hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'community-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Community-Fotos ersetzen" on storage.objects for update to authenticated
  using (bucket_id = 'community-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Community-Fotos löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'community-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
