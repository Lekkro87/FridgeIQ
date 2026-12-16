# „Rechnung scannen“ einrichten

Die App schickt ein Foto oder PDF der Einkaufsrechnung an eine kleine Server-Funktion bei Vercel (`api/receipt.ts`).
Die fragt Claude (KI von Anthropic), welche Positionen auf dem Beleg stehen. Die App zeigt das als Prüfliste,
erst nach „In den Vorrat“ wird etwas gespeichert. Dafür braucht es zwei Dinge, die nur du einrichten kannst.

## 1. Claude-Schlüssel bei Vercel hinterlegen

1. Auf https://platform.claude.com anmelden (Claude Console, eigenes Konto, nicht dasselbe wie claude.ai) und unter **Billing** Guthaben aufladen.
2. **Settings → Limits**: ein Monatslimit setzen (z. B. 5 $). Dann kann nie mehr ausgegeben werden.
3. **API Keys → Create Key**, Namen „FridgeIQ“ geben, Schlüssel kopieren.
4. Vercel → Projekt **fridgeiq** → **Settings → Environment Variables** → **Add**:
   - Name: `ANTHROPIC_API_KEY`
   - Value: den kopierten Schlüssel
   - Environments: Production (und Preview, wenn gewünscht)
   - Wenn angeboten: **Sensitive** anhaken
5. **Deployments** → beim neuesten Deployment **⋯ → Redeploy**, damit der Schlüssel übernommen wird.

Wichtig: Den Schlüssel **nie** in den Code, in `.env`-Dateien im Repository oder in einen Chat kopieren. Er liegt nur bei Vercel.

## 2. Tageslimit in Supabase anlegen

Supabase-Dashboard → dein Projekt → **SQL Editor** → Inhalt von `supabase/rechnung.sql` einfügen → **Run**.

Damit darf jedes Konto höchstens **20 Rechnungen pro Tag** auslesen lassen, alle zusammen höchstens **300**.
Gast-Konten ohne E-Mail dürfen nicht. Gespeichert wird nur, wer wann gescannt hat, nach 2 Tagen gelöscht.
Fehlt dieser Schritt, liest die Funktion **gar nichts** aus (Meldung „noch nicht eingerichtet“).

## Kosten

Modell: Claude Opus 5.5 (`claude-opus-5-5`, 4 $ pro Million Eingabe-Tokens, 20 $ pro Million Ausgabe-Tokens).
Ein Kassenbon-Foto kostet grob **3 bis 8 Cent**, ein mehrseitiges PDF etwas mehr. Ein günstigeres Modell
(z. B. Claude Haiku 5.5) lässt sich in `api/receipt.ts` bei `MODEL` eintragen, liest aber vermutlich ungenauer.

## Testen

Am Handy: **＋ → Rechnung scannen → Foto machen** (oder **Bild oder PDF wählen**). Nach 10 bis 40 Sekunden kommt
die Prüfliste. Zeilen antippen zum Ändern, Haken für „in den Vorrat“, dann **In den Vorrat**.
Im Abo Basis ist die Funktion gesperrt (nur Premium oder ohne gewähltes Abo).

Meldungen und was sie bedeuten:

| Meldung | Ursache |
|---|---|
| „Rechnung scannen ist noch nicht eingerichtet.“ | Schlüssel bei Vercel fehlt (Schritt 1) oder SQL nicht ausgeführt (Schritt 2) |
| „Bitte melde dich neu an.“ | Anmeldung abgelaufen |
| „Du hast heute schon 20 Rechnungen gescannt.“ | Tageslimit erreicht |
| „Die Rechnung konnte gerade nicht gelesen werden.“ | Claude nicht erreichbar, Guthaben leer oder Schlüssel falsch (Vercel → Logs) |
