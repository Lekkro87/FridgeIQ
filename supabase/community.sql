-- FridgeIQ: Benutzerprofile (Benutzername + Profilbild) und Community (Kochvideos, Likes, Kommentare)
-- Einmal im Supabase-Dashboard unter „SQL Editor“ einfügen und auf „Run“ klicken
-- (nach wg-setup.sql und profil.sql). Mehrmaliges Ausführen schadet nicht.
--
-- Was hier angelegt wird:
--   community_profiles  öffentliches Profil: eindeutiger Benutzername + Avatar (keine E-Mail!)
--   community_posts     Kochvideo mit Rezept (Zutaten, Schritte, Zeit, Portionen)
--   post_likes          ein Like pro Person und Beitrag (Primärschlüssel verhindert Doppelte)
--   post_comments       Kommentare (löschen: Autor/in oder Ersteller/in des Beitrags)
--   Speicher            „avatars“ (Bilder bis 2 MB) und „community-videos“ (Videos bis 50 MB)
-- Die private Tabelle „profiles“ (Startfragen, Körperdaten) bleibt unverändert und unsichtbar für andere.

-- ---------- Profile ----------

create table if not exists public.community_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- klein geschrieben, 3–20 Zeichen: a–z, 0–9 und _  (Beispiel: maxkocht, lisa_food)
  username text not null check (username ~ '^[a-z0-9_]{3,20}$'
                                and username not in ('admin', 'fridgeiq', 'support', 'moderator', 'team')),
  -- 'preset:1' … 'preset:5' = vorgegebenes Bild, 'upload' = eigenes Bild (Pfad in avatar_path)
  avatar text not null default 'preset:1' check (avatar ~ '^(preset:[1-5]|upload)$'),
  avatar_path text check (avatar_path is null or char_length(avatar_path) < 200),
  created_at timestamptz not null default now()
);
-- Benutzernamen sind eindeutig
create unique index if not exists community_profiles_username_key on public.community_profiles (username);

alter table public.community_profiles enable row level security;
drop policy if exists "Profile lesen" on public.community_profiles;
drop policy if exists "Profil anlegen" on public.community_profiles;
drop policy if exists "Profil ändern" on public.community_profiles;
-- Benutzername und Bild sind öffentlich (auch für Besucher eines geteilten Links)
create policy "Profile lesen" on public.community_profiles for select to anon, authenticated using (true);
create policy "Profil anlegen" on public.community_profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Profil ändern" on public.community_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.community_profiles from anon, authenticated;
grant select on public.community_profiles to anon, authenticated;
grant insert, update on public.community_profiles to authenticated;

-- Ist der Benutzername frei? (auch vor der Registrierung abrufbar, Namen sind ja öffentlich)
create or replace function public.username_available(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_name ~ '^[a-z0-9_]{3,20}$'
     and p_name not in ('admin', 'fridgeiq', 'support', 'moderator', 'team')
     and not exists (select 1 from public.community_profiles where username = p_name);
$$;
revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

-- Der Server legt das Profil aus den bei der Registrierung mitgeschickten Angaben an, sobald die E-Mail
-- bestätigt ist (auch am anderen Gerät). Unbestätigte Registrierungen reservieren also keinen Namen.
-- Klappt das nicht (Name inzwischen vergeben), bleibt die Registrierung gültig; die App fragt dann nach einem neuen Namen.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  u text := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
  a text := coalesce(new.raw_user_meta_data ->> 'avatar', 'preset:1');
begin
  if new.email_confirmed_at is not null and u ~ '^[a-z0-9_]{3,20}$' then
    if a !~ '^preset:[1-5]$' then a := 'preset:1'; end if;
    begin
      insert into public.community_profiles (user_id, username, avatar) values (new.id, u, a)
      on conflict (user_id) do nothing;
    exception when others then
      null;
    end;
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert or update of email_confirmed_at on auth.users
  for each row execute function private.handle_new_user();

-- ---------- Beiträge ----------

-- Zutaten müssen Objekte mit Text in name/amount/match sein, Schritte Texte (sonst könnte ein Beitrag die App beim Anzeigen zum Absturz bringen)
create or replace function private.valid_ingredients(j jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_array_length(j) <= 60 and not exists (
    select 1 from jsonb_array_elements(j) e
    where jsonb_typeof(e) <> 'object'
       or jsonb_typeof(e -> 'name') is distinct from 'string' or char_length(e ->> 'name') > 120
       or jsonb_typeof(e -> 'amount') is distinct from 'string' or char_length(e ->> 'amount') > 60
       or (e ? 'match' and (jsonb_typeof(e -> 'match') <> 'string' or char_length(e ->> 'match') > 200))
       or (e ? 'basic' and jsonb_typeof(e -> 'basic') <> 'boolean'));
$$;
create or replace function private.valid_steps(j jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_array_length(j) <= 60 and not exists (
    select 1 from jsonb_array_elements(j) e where jsonb_typeof(e) <> 'string' or char_length(e #>> '{}') > 1000);
$$;

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.community_profiles (user_id) on delete cascade,
  title text not null check (char_length(title) between 2 and 80),
  description text not null default '' check (char_length(description) <= 500),
  -- Zutaten als [{name, amount, match, basic}], Schritte als ["…"]
  ingredients jsonb not null default '[]' check (jsonb_typeof(ingredients) = 'array' and pg_column_size(ingredients) < 20000 and private.valid_ingredients(ingredients)),
  steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array' and pg_column_size(steps) < 20000 and private.valid_steps(steps)),
  time_min int not null default 0 check (time_min between 0 and 1440),
  servings int check (servings is null or servings between 1 and 50),
  video_path text not null check (char_length(video_path) < 200),
  -- Zähler führt nur der Server (Trigger unten), Nutzer können sie nicht ändern
  like_count int not null default 0,
  comment_count int not null default 0,
  created_at timestamptz not null default now()
);
-- Prüfungen zusätzlich einzeln setzen, damit sie auch bei einer schon vorhandenen Tabelle gelten
alter table public.community_posts drop constraint if exists community_posts_ingredients_valid;
alter table public.community_posts add constraint community_posts_ingredients_valid
  check (jsonb_typeof(ingredients) = 'array' and private.valid_ingredients(ingredients)) not valid;
alter table public.community_posts drop constraint if exists community_posts_steps_valid;
alter table public.community_posts add constraint community_posts_steps_valid
  check (jsonb_typeof(steps) = 'array' and private.valid_steps(steps)) not valid;
create index if not exists community_posts_created_idx on public.community_posts (created_at desc);
create index if not exists community_posts_user_idx on public.community_posts (user_id, created_at desc);

-- Höchstens 10 neue Beiträge pro Tag und Person (und Zähler/Zeit erzwingen)
create or replace function private.limit_posts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Zähler und Zeitpunkt bestimmt immer der Server, nie der Client
  new.like_count := 0;
  new.comment_count := 0;
  new.created_at := now();
  if (select count(*) from public.community_posts
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Zu viele Beiträge heute' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists posts_limit on public.community_posts;
create trigger posts_limit before insert on public.community_posts
  for each row execute function private.limit_posts();

alter table public.community_posts enable row level security;
drop policy if exists "Beiträge lesen" on public.community_posts;
drop policy if exists "Beitrag anlegen" on public.community_posts;
drop policy if exists "Beitrag löschen" on public.community_posts;
create policy "Beiträge lesen" on public.community_posts for select to anon, authenticated using (true);
-- Das Video muss im eigenen Ordner liegen (<user_id>/…)
create policy "Beitrag anlegen" on public.community_posts for insert to authenticated
  with check (user_id = (select auth.uid()) and video_path like (select auth.uid())::text || '/%');
create policy "Beitrag löschen" on public.community_posts for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.community_posts from anon, authenticated;
grant select on public.community_posts to anon, authenticated;
grant insert, delete on public.community_posts to authenticated;

-- ---------- Likes ----------

create table if not exists public.post_likes (
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- ein Like pro Person und Beitrag
  primary key (post_id, user_id)
);
create index if not exists post_likes_user_idx on public.post_likes (user_id);

alter table public.post_likes enable row level security;
drop policy if exists "eigene Likes lesen" on public.post_likes;
drop policy if exists "Liken" on public.post_likes;
drop policy if exists "Like entfernen" on public.post_likes;
create policy "eigene Likes lesen" on public.post_likes for select to authenticated using (user_id = (select auth.uid()));
create policy "Liken" on public.post_likes for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Like entfernen" on public.post_likes for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.post_likes from anon, authenticated;
grant select, insert, delete on public.post_likes to authenticated;

create or replace function private.count_likes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.community_posts set like_count = like_count + 1 where id = new.post_id;
  else
    update public.community_posts set like_count = greatest(like_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end $$;
drop trigger if exists likes_count on public.post_likes;
create trigger likes_count after insert or delete on public.post_likes
  for each row execute function private.count_likes();

-- ---------- Kommentare ----------

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.community_profiles (user_id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists post_comments_post_idx on public.post_comments (post_id, created_at);

-- Höchstens 60 Kommentare pro Stunde und Person
create or replace function private.limit_comments() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.created_at := now();
  if (select count(*) from public.post_comments
      where user_id = new.user_id and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Zu viele Kommentare' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists comments_limit on public.post_comments;
create trigger comments_limit before insert on public.post_comments
  for each row execute function private.limit_comments();

alter table public.post_comments enable row level security;
drop policy if exists "Kommentare lesen" on public.post_comments;
drop policy if exists "Kommentieren" on public.post_comments;
drop policy if exists "Kommentar löschen" on public.post_comments;
create policy "Kommentare lesen" on public.post_comments for select to anon, authenticated using (true);
create policy "Kommentieren" on public.post_comments for insert to authenticated
  with check (user_id = (select auth.uid()));
-- Löschen darf, wer den Kommentar geschrieben hat, und wem der Beitrag gehört (Moderation)
create policy "Kommentar löschen" on public.post_comments for delete to authenticated
  using (user_id = (select auth.uid())
         or exists (select 1 from public.community_posts p
                    where p.id = post_comments.post_id and p.user_id = (select auth.uid())));

revoke all on public.post_comments from anon, authenticated;
grant select on public.post_comments to anon, authenticated;
grant insert, delete on public.post_comments to authenticated;

create or replace function private.count_comments() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.community_posts set comment_count = comment_count + 1 where id = new.post_id;
  else
    update public.community_posts set comment_count = greatest(comment_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end $$;
drop trigger if exists comments_count on public.post_comments;
create trigger comments_count after insert or delete on public.post_comments
  for each row execute function private.count_comments();

-- ---------- Speicher für Bilder und Videos ----------
-- Öffentlich lesbar (damit geteilte Links ohne Anmeldung funktionieren), schreiben nur im eigenen Ordner <user_id>/…
-- Größe und Dateityp prüft der Server.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('community-videos', 'community-videos', true, 52428800, array['video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Community-Dateien ansehen" on storage.objects;
drop policy if exists "Community-Dateien hochladen" on storage.objects;
drop policy if exists "Community-Dateien ersetzen" on storage.objects;
drop policy if exists "Community-Dateien löschen" on storage.objects;
create policy "Community-Dateien ansehen" on storage.objects for select to authenticated
  using (bucket_id in ('avatars', 'community-videos') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Community-Dateien hochladen" on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars', 'community-videos') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Community-Dateien ersetzen" on storage.objects for update to authenticated
  using (bucket_id in ('avatars', 'community-videos') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Community-Dateien löschen" on storage.objects for delete to authenticated
  using (bucket_id in ('avatars', 'community-videos') and (storage.foldername(name))[1] = (select auth.uid())::text);
