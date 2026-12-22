# Familie (Entwurf, vom Nutzer am 22.12.2026 bestätigt)

**Ziel:** Im Basis-Abo etwas, das mehr ist als allein nutzen und weniger kann als die WG.

| | Allein | Familie (Basis) | WG (Gründen nur Premium) |
|---|---|---|---|
| Vorrat + Einkaufsliste gemeinsam | nein | ja | ja |
| Besitzer pro Produkt, Filter „Meins“ | nein | nein | ja |
| Eigene Rezepte teilen | nein | nein | ja |
| Personen | 1 | höchstens 6 | unbegrenzt |

- Bestehende WGs laufen weiter; gesperrt ist nur das Gründen (nur in der App, Abo ist Demo). Beitreten geht immer.
- **Weg:** Familie = Haushalt mit `households.family = true`, gleicher Abgleich wie die WG. Verworfen: eigene Tabellen (doppelter Code).
- **Eigene Rezepte** bleiben pro Person, werden aber weiter auf die eigenen Geräte abgeglichen (RLS: nur eigene Zeilen; Server-ID je Mitglied verschieden, `lib/familyId.ts`).
- Wer die Familie verlässt, behält eine Kopie von Vorrat und Liste.
- SQL: `supabase/familie.sql` (einmal ausführen; ohne bleibt alles wie bisher, nur „Familie gründen“ meldet „noch nicht eingerichtet“).
