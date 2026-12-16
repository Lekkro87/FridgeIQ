# FridgeIQ 🍅🧊

**SCAN. PLAN. ENJOY.**
Weniger Lebensmittelverschwendung, mehr Geld sparen.

**Live:** https://fridgeiq-inky.vercel.app

FridgeIQ ist eine Handy-App (Progressive Web App) für alle, die nichts mehr wegwerfen wollen: Lebensmittel scannen, die App merkt sich das Ablaufdatum, warnt rechtzeitig und schlägt Rezepte vor, die genau das verwenden, was bald schlecht wird.

## Was die App kann (Version 1 / MVP)

- **Scannen**: Barcode mit der Handykamera scannen. Name, Bild, Marke und Nährwerte kommen automatisch von [Open Food Facts](https://world.openfoodfacts.org). Barcode auch eintippbar.
- **Frische Lebensmittel** ohne Barcode (Tomaten, Salat, Fleisch vom Markt …) mit einem Tipp hinzufügen, inklusive typischer Haltbarkeit und Nährwerten pro 100 g (Quelle: [USDA FoodData Central](https://fdc.nal.usda.gov)).
- **Lagern & haltbar machen**: zu jedem Lebensmittel Tipps, wo und wie man es lagert, wie lange es eingefroren hält und wie man es haltbar macht. Knopf „Einfrieren“ verschiebt bald ablaufende Produkte in den Gefrierschrank mit neuem Datum.
- **Abo-Modelle (Demo)**: Am Ende der Startfragen wählt man sein Abo, ändern geht unter Einstellungen → „FridgeIQ Abo“. Die Seite zeigt FridgeIQ Basis (4,99 €/Monat) und Premium (8,99 €/Monat) mit allen Funktionen, wahlweise monatlich oder jährlich. Im Jahresabo kostet Premium 25 % weniger (80,99 € statt 107,99 € pro Jahr). Man kann eins auswählen, es wird aber nichts bezahlt. In Basis gibt es 30 Rezepte und keine Lager- und Konservierungstipps. Das Kalorien-Tagebuch ist in beiden Abos dabei, Rechnung scannen nur in Premium.
- **Mein Vorrat**: alle Produkte nach Ablaufdatum sortiert, mit Ampel (🟢 lange haltbar, 🟡 1–3 Tage, 🔴 heute fällig). Filter nach Kühlschrank / Gefrierschrank / Vorratsschrank. „Verbraucht ✅“ oder „Weggeworfen 🗑️“.
- **Rette es!**: zu jedem bald ablaufenden Produkt passende Rezepte.
- **75 Rezepte mit Foto** (österreichische Küche, Studentengerichte, Familie, Mealprep, vegetarisch, High-Protein, leichte und kräftige Gerichte). Fotos von [Unsplash](https://unsplash.com), der Fotograf steht beim Rezept. mit Anzeige „Du hast 5 von 7 Zutaten“, Kochvideo-Suche und „Gekocht!“-Knopf.
- **Eigene Rezepte importieren**: Link zu einer Rezeptseite (z. B. Chefkoch, lecker.de) oder zu einem TikTok-Video einfügen, oder Rezepttext hineinkopieren. Die App erkennt Zutaten und Schritte (ohne KI), man kann alles vor dem Speichern anpassen. In einer WG sehen alle Mitbewohner die eigenen Rezepte.
- **Einkaufsliste**: nach Kategorien sortiert, fehlende Rezeptzutaten mit einem Tipp hinzufügen, Gekauftes direkt in den Kühlschrank übernehmen. Hinweis, wenn du etwas noch zu Hause hast.
- **Statistik**: Produkte im Kühlschrank, diese Woche gerettet, gespartes Geld.
- **Konto mit E-Mail und Passwort**. Danach ein paar Startfragen: wofür man die App nutzt, ob sie empfohlen wurde und ob man ein Ernährungsziel hat.
- **Kalorienziel**: Aus Alter, Größe, Gewicht, Geschlecht und Bewegung berechnet die App den Tagesbedarf (Mifflin-St-Jeor) und ein Ziel zum Abnehmen, Halten oder Zunehmen, mit Sicherheitsgrenzen. Der BMI wird nur zur Info angezeigt. Dazu passende Rezeptideen (Filter „Mein Ziel“).
- **Kalorien-Tagebuch**: Essen eintragen per Suche (frische Lebensmittel, schon gescannte Produkte und online in Open Food Facts), Barcode oder von Hand mit den Werten von der Packung. Menge in Gramm/Milliliter oder Stück/Packung, die App rechnet kcal, Eiweiß, Kohlenhydrate und Fett aus. Aufgeteilt in Frühstück, Mittagessen, Abendessen und Snacks, mit Ring „kcal übrig“ zum Tagesziel und Verlauf der letzten 30 Tage. Bleibt nur auf dem eigenen Handy.
- **Rechnung scannen** (Premium): Kassenbon fotografieren oder Online-Rechnung (Bild/PDF) wählen. Claude (KI von Anthropic) liest die Positionen aus, die App ordnet sie Lebensmitteln zu, fasst doppelte Zeilen zusammen, merkt sich die Marke, übernimmt Nährwerte (frische Lebensmittel aus USDA, sonst als Vorschlag aus Open Food Facts), zeigt an, was schon im Vorrat ist, und warnt, wenn der Beleg schon eingelesen wurde. Erst nach dem Prüfen kommt es in den Vorrat. Einrichtung: [docs/rechnung-einrichten.md](docs/rechnung-einrichten.md).
- **Offline nutzbar**: Vorrat und Liste liegen auf dem Handy. Backup als Datei in den Einstellungen.
- **Demo-Modus** in den Einstellungen für Präsentationen.

## Lokal starten

Voraussetzung: [Node.js](https://nodejs.org) (Version 22 oder neuer).

```powershell
npm install
npm run dev
```

Dann im Browser http://localhost:5173 öffnen. Die Handy-Ansicht bekommst du in Chrome mit F12 → Geräte-Symbol.

Weitere Befehle:

| Befehl | Was er macht |
|---|---|
| `npm run build` | Prüft den Code und erstellt die fertige App im Ordner `dist/` |
| `npm run preview` | Startet die fertige App lokal zum Testen |
| `npm run icons` | Erzeugt die App-Icons neu |

## Aufs iPhone bringen

Die Kamera funktioniert am iPhone nur über eine sichere **https**-Adresse. Deshalb veröffentlichen wir die App kostenlos auf **Vercel**:

1. Projekt auf **GitHub** hochladen.
2. Auf [vercel.com](https://vercel.com) mit dem GitHub-Konto anmelden → **Add New → Project** → das Repository `FridgeIQ` importieren → **Deploy**. Vercel erkennt Vite automatisch.
3. Nach ca. einer Minute bekommst du einen Link wie `https://fridgeiq.vercel.app`.
4. Den Link am iPhone in **Safari** öffnen → **Teilen ⬆️** → **„Zum Home-Bildschirm“** → **Hinzufügen**.
5. FridgeIQ hat jetzt ein eigenes Icon und startet im Vollbild wie eine echte App. 🎉

Jeder `git push` auf GitHub veröffentlicht automatisch eine neue Version.

## Mit mehreren Handys und Konten testen

Anmelden geht mit E-Mail und Passwort (Supabase). Damit keine Mails nötig sind, wird in Supabase die E-Mail-Bestätigung ausgeschaltet. Anleitung und Testablauf mit zwei Handys: [docs/anmeldung-einrichten.md](docs/anmeldung-einrichten.md).

## Technik

Vite · React · TypeScript · Tailwind CSS · lucide-react (Icons) · vite-plugin-pwa · Dexie (IndexedDB) · Supabase (Konto, Profil, gemeinsamer WG-Vorrat) · barcode-detector (ZXing) · Open Food Facts API

Die Nährwerte der Rezepte sind Schätzwerte. Produktdaten: © Open Food Facts, Lizenz ODbL.
