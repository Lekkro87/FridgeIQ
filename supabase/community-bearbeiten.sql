-- FridgeIQ: eigene Community-Beiträge bearbeiten (Likes und Kommentare bleiben erhalten)
-- Einmal im Supabase-Dashboard unter „SQL Editor“ einfügen und auf „Run“ klicken
-- (nach community.sql und community-fotos.sql). Mehrmaliges Ausführen schadet nicht.
--
-- Was sich ändert:
--   community_posts   Der Ersteller darf nur diese Spalten ändern: title, description, ingredients,
--                     steps, time_min, servings. Alles andere bleibt für Nutzer gesperrt:
--                     Video/Foto (video_path, image_path), Art (kind), Besitzer (user_id), Zeitpunkt
--                     (created_at) und die Zähler (like_count, comment_count; die pflegt der Server).
--   Die vorhandenen Prüfungen (Länge, Zutaten, Schritte, „Text-Beitrag braucht Text oder Foto“ …)
--   gelten auch beim Ändern.

drop policy if exists "Beitrag ändern" on public.community_posts;
create policy "Beitrag ändern" on public.community_posts for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Nur diese Spalten, nie die ganze Zeile
revoke update on public.community_posts from anon, authenticated;
grant update (title, description, ingredients, steps, time_min, servings) on public.community_posts to authenticated;
