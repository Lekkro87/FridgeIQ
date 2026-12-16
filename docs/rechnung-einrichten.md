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

Modell: Claude Haiku 5.5 (`claude-haiku-5-5`, 0,10 $ pro Million Eingabe-Tokens, 0,50 $ pro Million Ausgabe-Tokens).
Ein Kassenbon-Foto kostet grob **0,1 bis 0,2 Cent**, ein mehrseitiges PDF etwas mehr (300 Bons ≈ 0,30–0,60 $).
Liest es zu ungenau, in `api/receipt.ts` bei `MODEL` auf `claude-sonnet-5-5` wechseln (ca. 1,5–4 Cent pro Bon).

## Testen

Am Handy: **＋ → Rechnung scannen → Foto machen** (oder **Bild oder PDF wählen**). Nach 10 bis 40 Sekunden kommt
die Prüfliste. Marke steht klein unter dem Namen. Nährwerte werden danach kurz online gesucht (Open Food Facts) und sind ein Vorschlag:
Zeile antippen zeigt Produkt und Quelle, „Nährwerte nicht übernehmen“ nimmt sie raus. Zeilen antippen zum Ändern, Haken für „in den Vorrat“, dann **In den Vorrat**.
Im Abo Basis ist die Funktion gesperrt (nur Premium oder ohne gewähltes Abo).

Meldungen und was sie bedeuten:

| Meldung | Ursache |
|---|---|
| „Rechnung scannen ist noch nicht eingerichtet.“ | Schlüssel bei Vercel fehlt (Schritt 1) oder SQL nicht ausgeführt (Schritt 2) |
| „Bitte melde dich neu an.“ | Anmeldung abgelaufen |
| „Du hast heute schon 20 Rechnungen gescannt.“ | Tageslimit erreicht |
| „Die Rechnung konnte gerade nicht gelesen werden.“ | Claude nicht erreichbar, Guthaben leer oder Schlüssel falsch (Vercel → Logs) |
