# FridgeIQ – SCAN. PLAN. ENJOY.

Schulprojekt: Handy-App gegen Lebensmittelverschwendung. Lebensmittel scannen → Ablaufdatum merken → rechtzeitig warnen → passende Rezepte vorschlagen. Dazu Einkaufsliste (später: Ernährungsplan, Kalorien-Tracking).

Unterzeile: „Weniger Lebensmittelverschwendung, mehr Geld sparen.“
Zielgruppe: junge Erwachsene, Familien, Studierende/WGs. Personas: Marlene Fink (44, Familie, Mealprep), Justus Vincent Braun (21, Student, WG, Gym, will kochen lernen und sparen).

## Zusammenarbeit
- Der Nutzer ist **Programmier-Anfänger**: kurz auf **Deutsch** erklären, was gemacht wird und warum.
- **Nur MVP** bauen, keine unnötigen Bibliotheken, Code sauber und knapp kommentiert.
- Nach jeder Phase: `npm run build` fehlerfrei, kurz testen, sagen, was man ausprobieren kann. Commits mit verständlicher Nachricht.
- Phase 3 nur nach Rückfrage.

## Stack
- Vite 8 + React 19 + TypeScript 7, Tailwind CSS 4 (Theme in `src/index.css` per `@theme`)
- Icons: `lucide-react`. Schrift: Systemschrift (am iPhone SF Pro), keine eigenen Schriftdateien
- `react-router` 8 (BrowserRouter; `vercel.json` leitet alle Pfade auf `index.html` um)
- `vite-plugin-pwa` 2 (Manifest + Service Worker in `vite.config.ts`, precacht auch die `.wasm`-Datei)
- Dexie 4 + `dexie-react-hooks` (IndexedDB). Die App liest immer lokal; ohne WG gibt es keinen Server und kein Login
- Supabase (`@supabase/supabase-js` fest auf 2.120.1) für Konto (E-Mail + Passwort), Profil und den gemeinsamen WG-Vorrat: Postgres mit Row Level Security, Realtime. Einrichtung per `supabase/wg-setup.sql`, danach `supabase/wg-rezepte.sql` und `supabase/profil.sql` im SQL Editor. Umgebungsvariablen `VITE_SUPABASE_URL` und `VITE_SUPABASE_PUBLISHABLE_KEY` (lokal in `.env.local`, online bei Vercel). Ohne sie läuft die App rein lokal. Im Frontend nur der Publishable Key, nie der Secret Key
- Scanner: Vorschau nur bei der Frontkamera/Webcam gespiegelt (`facingMode` bzw. Gerätename), Rückkamera normal. `barcode-detector` (Ponyfill auf Basis zxing-wasm); die WASM-Datei wird selbst ausgeliefert (`zxing-wasm/reader/zxing_reader.wasm?url`), damit es offline geht
- Produktdaten: Open Food Facts API v2, Ergebnis wird in Tabelle `products` gecacht
- Rezept-Import (ohne KI): Vercel Function `api/import.ts` (Web-Handler `export function GET`), lokal über das Vite-Plugin `apiDev` in `vite.config.ts`. Webseiten: JSON-LD `Recipe` aus dem HTML. TikTok: Beschreibung aus den Seitendaten (`__UNIVERSAL_DATA_FOR_REHYDRATION__` → `webapp.video-detail`), weil oEmbed keine Beschreibung mehr liefert. Schutz: nur http/https, Ports 80/443, keine internen Adressen (auch nach Weiterleitungen), 8 s, 3 MB. `vercel.json` leitet `/api/` nicht auf `index.html` um. Typen für `node:dns/promises` in `types/node-dns.d.ts` (statt @types/node)
- Hosting: GitHub `Lekkro87/FridgeIQ` + Vercel-Projekt `fridge-iq/fridgeiq`, live unter https://fridgeiq-inky.vercel.app (HTTPS nötig für die Kamera am iPhone). Jeder Push auf `main` veröffentlicht automatisch. `vercel.json` legt Vite-Preset und Ausgabeordner `dist` fest (ohne das sucht Vercel nach `build/` und der Deploy scheitert).
- Projekt liegt bewusst **nicht** in OneDrive (`C:\Projekte\FridgeIQ`), wegen `node_modules`.

## Befehle
- `npm run dev`: Entwicklungsserver (mit `--host`, damit das Handy im WLAN zugreifen kann; Kamera braucht aber https)
- `npm run build`: Typprüfung + Produktions-Build nach `dist/`
- `npm run icons`: Logo und App-Icons aus `scripts/make-icons.mjs` neu erzeugen (nach `public/icons/` mit Version im Dateinamen, z. B. `icon-512-v2.png`; bei neuem Logo Version erhöhen, sonst zeigen Handys weiter das alte Symbol)

## Struktur
- `src/screens/`: Home, Fridge, Scan, Recipes, RecipeDetail, Shopping, Diary (Kalorien-Tagebuch `/tagebuch`, `?tag=JJJJ-MM-TT`, `?neu=1` öffnet Eintragen), Settings, Login (Konto erstellen / Anmelden mit E-Mail + Passwort), Onboarding (Startfragen; mit `goalOnly` unter `/ziel` zum Ändern des Ernährungsziels)
- `src/components/`: ui.tsx (PageHeader, Section, Group, Row, Button, IconButton, Sheet, FoodIcon, ExpiryPill, Chip, Segmented, SearchField, Stepper, CheckCircle, NutritionGrid, Toast …), BottomNav, Scanner, AddItemSheet, ItemRow, ItemDetailSheet, InstallHint
- `src/db/`: db.ts (Dexie-Schema), backup.ts (JSON Export/Import)
- `src/data/`: recipes.json (75 Rezepte), storageTips.ts (Lager- und Einfrier-Tipps pro frischem Lebensmittel, sonst pro Kategorie; `freezeMonths` = Gefrier-Haltbarkeit, 0 = nicht einfrieren), freshFoods.ts (Schnellauswahl mit Haltbarkeit und Nährwerten pro 100 g aus USDA FoodData Central, gemeinfrei, fest in der App; nur bei genau gleichem Namen verwendet), categories.ts (Kategorien, Standard-Haltbarkeit, Schätzpreis, OFF-Mapping)
- `src/lib/`: date.ts, expiry.ts (Ampel), items.ts (Aktionen + Statistik), recipeMatch.ts (Rezept-Abgleich), openFoodFacts.ts, demo.ts, hooks.ts, portions.ts, id.ts (UUID), store.ts (alle Schreibzugriffe auf Vorrat, Liste und eigene Rezepte), sync.ts (WG-Abgleich), supabase.ts, recipeImport.ts (Text/JSON-LD → Rezept-Entwurf), account.ts (Anmeldung, Profil laden/speichern), nutritionGoal.ts (BMI, Kalorienziel)
- Tagebuch: `lib/diary.ts` (Rechenregeln: Mahlzeiten, Nährwerte für Menge, Richtwerte Eiweiß/Kohlenhydrate/Fett, Packungsgröße lesen; Tests `node scripts/test-diary.ts`), `lib/foodSearch.ts` (Suche: zuletzt gegessen, frische Lebensmittel, gescannte Produkte, online `search.openfoodfacts.org`), `components/FoodLogSheet.tsx` (Suchen/Barcode/von Hand → Menge und Mahlzeit → eintragen; auch Bearbeiten/Löschen), `components/CalorieSummary.tsx` (Ring, Nährwert-Balken; auch auf „Heute“)
- Rezept-Import-Fenster: `components/RecipeImportSheet.tsx` (Link oder Text → bearbeitbare Vorschau → speichern; auch zum Bearbeiten)
- Rechnung scannen (`/rechnung`, Premium): `api/receipt.ts` (Vercel-Funktion, POST, Web-Handler `export function POST`; Anthropic-SDK, Modell `claude-haiku-5-5` (Wunsch des Nutzers wegen Kosten, ca. 0,1–0,2 ct pro Bon; bei schlechter Erkennung `claude-sonnet-5-5`; Haiku hat keinen Server-Fallback, also kein `fallbacks`-Parameter), strukturierte Ausgabe per `output_config.format` JSON-Schema; Schlüssel `ANTHROPIC_API_KEY` nur als Vercel-Umgebungsvariable; prüft Dateityp an den ersten Bytes, max. ca. 3 MB; vorher `claim_receipt_scan()` aus `supabase/rechnung.sql` mit dem Login des Nutzers: 20/Tag pro Konto, 300/Tag gesamt, keine Gast-Konten, ohne Funktion wird nichts ausgelesen), `lib/receipt.ts` (Foto auf 2000 px JPEG verkleinern, senden, speichern), `lib/receiptParse.ts` (Zuordnung zu frischen Lebensmitteln nur bei gleicher Kategorie, gleiche Zeilen zusammenfassen, „schon im Vorrat“, Erkennungszeichen gegen doppelte Belege; Tests `node scripts/test-receipt.ts`), `screens/Receipt.tsx` (Prüfliste: abwählen, ändern, MHD als Vorschlag; erst „In den Vorrat“ speichert über `insertItems`). Anleitung: `docs/rechnung-einrichten.md`. Lokal laufen die Funktionen über `apiDev` in `vite.config.ts` (lädt auch `.env.local`). `allowImportingTsExtensions` ist an, damit Node die Tests mit `.ts`-Importen ausführen kann
- WG-Oberfläche: `components/WgSection.tsx` (Einstellungen, Gründen/Beitreten-Sheet), `screens/Invite.tsx` (`/einladung/:code`)

## Datenmodell (Dexie, Version 4)
- `items`: Inventar. `status` aktiv | verbraucht | weggeworfen, `expiryDate` als `YYYY-MM-DD`, `price` (Schätzwert €). „Gerettet“ = verbraucht mit `closedAt` ≤ `expiryDate`.
- `shopping`: Einkaufsliste (`source` manuell | rezept | nachkaufen). Booleans NICHT indizieren (IndexedDB kann das nicht).
- `products`: Barcode-Cache. `diary`: Kalorien-Tagebuch, nur auf dem Gerät (nicht in der WG). Eintrag speichert Menge (`amount` + `unit` g/ml/portion), `grams`, Werte pro 100 g (`per100`) und die daraus berechneten kcal/Eiweiß/Kohlenhydrate/Fett. Schreiben nur über `addDiaryEntry`/`updateDiaryEntry`/`deleteDiaryEntry` in `store.ts`. Tagesziel = `profile.kcalGoal`; ohne Ziel nur Summe und Link „Kalorienziel festlegen“. Richtwerte: Eiweiß 1,4 g/kg (1,8 beim Ab-/Zunehmen, max. 35 % der kcal), Fett 30 %, Rest Kohlenhydrate. Stückgewichte frischer Lebensmittel (`FRESH_PIECES`) sind Richtwerte, Anzeige „≈“. `settings`: eine Zeile mit `id: 'app'` (auch Konto: `accountUserId`, `accountEmail`, `profile`, `profileDone`, `profileSynced`).
- Version 2: `items`/`shopping` haben `uid` (UUID, eindeutig, = ID in Supabase), dazu `outbox` (Warteschlange zum Hochladen) und `members` (WG-Mitglieder). Item: `ownerId` (Mitglieds-ID, `null` = gemeinsam), `closedBy` (wer verbraucht/weggeworfen hat).
- Vorrat und Einkaufsliste **nur über `src/lib/store.ts` ändern** (insertItems, updateItem, insertShopping, updateShopping, deleteShopping), sonst kommt die Änderung nicht bei den Mitbewohnern an.
- Version 3: `recipes` = eigene, importierte Rezepte (ID `eigen-<uuid>`, `own: true`, optional `source`, `imageUrl`, `createdBy` = Mitglieds-ID in der WG). Im Backup. Ändern nur über `saveRecipe`/`deleteRecipe` in `store.ts`.
- Version 4: `receipts` = Verlauf eingelesener Rechnungen (Geschäft, Datum, Summe, Anzahl, Erkennungszeichen `hash`), nur auf dem Gerät, im Backup, startet leer. Bilder werden nirgends gespeichert.
- Schemaänderungen immer als neue `db.version(n)` anlegen, nie alte Versionen ändern.

## Konto und Startfragen
- Ohne Anmeldung geht nichts (außer Supabase ist nicht eingerichtet, dann läuft alles lokal ohne Login). Reihenfolge in `App.tsx`: Anmeldung (`useAuthStatus`) → Startfragen (`settings.profileDone`) → App.
- Anmeldung mit E-Mail + Passwort (Wunsch des Nutzers statt E-Mail-Code, weil es ohne eigenen Mail-Dienst keine Codes an beliebige Adressen gibt): `signUp` / `signInWithPassword`, Passwort mind. 8 Zeichen. In Supabase ist **„Confirm email“ aus**, deshalb werden keine Mails verschickt und Adressen nicht geprüft; kein Passwort-Zurücksetzen. Ist die Bestätigung an, meldet `signUp` „confirm“ und die App zeigt einen Hinweis. Anleitung: `docs/anmeldung-einrichten.md`.
- Alte Gast-Konten (anonym, WG): „Konto erstellen“ hängt per `updateUser({ email })` und danach `updateUser({ password })` beides an das Gast-Konto (mit „Confirm email“ aus sofort gültig), damit die WG-Mitgliedschaft bleibt. „Anmelden“ mit einem anderen Konto ersetzt das Gast-Konto (WG dann neu beitreten).
- Später echte Bestätigung: eigener Mail-Absender in Supabase (Brevo braucht eigene Domain; Gmail mit App-Passwort geht ohne), dann „Confirm email“ wieder an.
- Knöpfe in `ui.tsx` haben `type="button"`, damit sie in Formularen (Anmeldung) nichts abschicken.
- Profil (Name, Antworten, Ernährungsziel samt Körperdaten) liegt lokal in `settings.profile` und im Konto (Tabelle `profiles`, nur die eigene Zeile sichtbar). Nur über `saveProfile` ändern. Beim ersten Anmelden auf einem Gerät wird es geladen (`accountUserId`), gibt es keins, kommen die Startfragen. Vorrat und Liste bleiben auf dem Gerät (bzw. in der WG), Abmelden löscht nichts.
- Kalorienziel: Mifflin-St-Jeor × Bewegung, abnehmen −500 kcal (nie unter 1.500 m / 1.200 w kcal und nie über dem Bedarf), zunehmen +300 kcal. Kein Abnehmen unter 18 oder bei BMI < 18,5. BMI nur als neutrale Info. Tests mit Beispielpersonen (Justus 21 m 180/80 regelmäßig: halten 2.830, abnehmen 2.330).

## WG-Vorrat (Supabase)
- Tabellen `households` (Name, 12-stelliger Einladungscode), `members`, `items`, `shopping` (Produkt als JSON in `data`), `recipes` (eigene Rezepte, Schlüssel `household_id` + `id` = UUID ohne „eigen-“). Jeder sieht nur die eigene WG (RLS über `private.my_household_id()`).
- Nie echt löschen: `deleted = true`, weil Supabase gefilterte DELETE-Ereignisse nicht live meldet.
- Gründen/Beitreten/Verlassen nur über die Funktionen `create_household`, `join_household`, `leave_household`. Höchstens 10 falsche Codes pro Stunde und Konto.
- Eigene Rezepte gehören allen in der WG (jeder darf bearbeiten/löschen), Anzeige „geteilt von …“. Beim Austreten behält man nur selbst hinzugefügte. Rezepte ohne `createdBy` werden beim nächsten Abgleich nachträglich geteilt (auch wenn beim Hochladen die Tabelle noch fehlte, `PGRST205`).
- Abgleich: lokal speichern → `outbox` → hochladen; holen beim Start, beim Zurückkehren in die App und live (Realtime). Noch nicht hochgeladene eigene Änderungen gewinnen.
- iPhone: Safari und die installierte App speichern getrennt, deshalb Code auch zum Eintippen (Einstellungen → „Einladungscode eingeben“).

## Rezepte
Alle eingebauten Rezepte haben `imageUrl` (Unsplash-Adresse mit `ixid`, wird per `sizedImage` passend verkleinert und offline zwischengespeichert; neue Fotos über den Unsplash-Connector suchen) und `imageCredit` (Fotograf + Profil-Link, Pflicht bei Unsplash, Anzeige „Foto: … auf Unsplash“ im Rezept).

Passend zum Ziel (`fitsGoal` in nutritionGoal.ts, Mahlzeit = Tagesziel / 3, Eiweißanteil = 4 × Eiweiß / kcal): abnehmen 35–105 % einer Mahlzeit und ≥ 20 % Eiweiß; zunehmen ≥ min(80 % einer Mahlzeit, 600 kcal) und ≥ 18 % Eiweiß; halten 60–130 % einer Mahlzeit und ≥ 12 % Eiweiß. Anzeige: Filter „Mein Ziel“ (`/rezepte?filter=ziel`), Abschnitt auf der Startseite, im Rezept „x % deines Tagesziels“.

Zutaten haben `match` (Suchwörter, mit `|` getrennt, Umlaute werden normalisiert: ä→ae …) und optional `basic: true` (Salz, Öl …, zählt nicht bei „X von Y“). Sortierung: Rezepte mit Zutaten, die in ≤ 3 Tagen ablaufen, zuerst.

Importierte Rezepte: `parseIngredient` trennt Menge/Einheit vom Namen und leitet `match` aus den Suchwörtern der eingebauten Rezepte ab (Wortende zählt: „Kirschtomaten“ → `tomate`), sonst aus dem Hauptwort. Grundzutaten (Salz, Öl, Gewürze …) werden `basic`. `parseRecipeText` erkennt Überschriften („Zutaten:“, „So geht's:“ …), trennt Zutaten an Mengenangaben und Kommas und schneidet Hashtags, Emojis und Floskeln weg. Zeit/kcal = 0 heißt unbekannt und wird nicht angezeigt. Testfälle: echte TikTok-Beschreibungen und lecker.de-Seiten.

## Designregeln
Stil wie eine echte iPhone-App (Apple-Listen), bewusst **nicht** verspielt: keine Zierschrift, keine Großbuchstaben-Überzeilen, keine Deko-Kreise, keine Pastell-Kacheln.
- Logo: Scan-Rahmen (weiß) um eine Tomate mit lindgrünem Kelch auf Waldgrün, erzeugt von `scripts/make-icons.mjs`. In der App als `/icons/logo-v2.svg` (Startseite) bzw. `/icons/icon-512-v2.png` (Anmeldung). iPhone übernimmt ein neues Symbol erst, wenn man die App vom Home-Bildschirm entfernt und neu hinzufügt.
- Farben (in `src/index.css`): Hintergrund `bg #F6F5F1`, Listen/Karten `card #FFFFFF`, Text `ink #17211B`, Nebentext `muted #66716A`, `faint #A9AFA9`, Linien `line #E7E4DE`, graue Flächen `fill #ECEAE5`. Hauptfarbe Waldgrün `brand #0F5C3A` (`brand-dark`, `brand-soft`). Akzent Lindgrün `lime #B7E36B` (`lime-soft`, `lime-ink` für Text darauf), nur sparsam. Nährwerte immer `protein` (blau), `carbs` (gelb), `fat` (rosa). Ampel: `red #D93B30`, `amber #C97A00` (je mit `-soft`).
- Große Titel 34 px fett (`PageHeader`), Abschnittstitel 17–20 px fett, Text 17 px, Nebentext 13–15 px `text-muted`.
- Startseite „Heute“: grüner Kopf (`brand`, Statusleiste per `useThemeColor`) mit Logo, Datum, Begrüßung und Wochenbilanz, darunter helle Fläche mit runden Ecken; vier Schnellaktionen (`QuickTile`); Rezeptideen als waagrechte Karten mit Bild (`RecipeCard`).
- Inhalte in weißen `Group`-Flächen (`rounded-[20px]`, ohne Schatten) mit `Row`-Zeilen und feinen Trennlinien. Lebensmittel als Emoji ohne Kachel bzw. Produktfoto (`FoodIcon`).
- UI-Icons nur aus lucide-react (keine Emojis für Bedienelemente). Einstellungen: farbige Quadrate mit weißem Icon (`Badge`).
- Neue Bausteine immer zuerst in `src/components/ui.tsx` suchen, nicht neu bauen.
- Ampel: grün > 3 Tage, gelb 1–3 Tage, rot heute fällig / abgelaufen. Anzeige rechts in der Zeile als `ExpiryPill` („Heute“, „Morgen“, „2 Tage“).
- Mobile-first: Tableiste unten über die ganze Breite: Heute · Vorrat · „+“ · Tagebuch · Rezepte. Einkaufsliste über die Kachel auf „Heute“ und den Knopf oben im Vorrat. „+“ öffnet ein Menü (Essen eintragen, Barcode, Frisches, Suchen/von Hand; `/scan?modus=…`), Touch-Flächen min. 44 px, Eingabefelder mind. 16 px (sonst zoomt iOS; Regel steht in `@layer base`), Safe Areas über `.pt-safe` / `.pb-safe`.
- Komplett Deutsch, Datum TT.MM.JJJJ, Euro.

## Phasenplan
- **Phase 1 – MVP ✅**: Onboarding, Dashboard, Scannen (Kamera, manuell, Frisch-Schnellauswahl, Suche), Inventar mit Ampel, Rezepte (Vorschläge, Filter, Detail, Gekocht!, fehlende Zutaten), Einkaufsliste (Gruppen, Übernahme in Kühlschrank, „Du hast noch …“), Einstellungen (Demo-Daten, Backup, Installationshinweis), PWA.
- **Erweiterungen (Wunsch des Nutzers)**: iOS-Redesign ✅, Portionen +/− im Rezept (`src/lib/portions.ts`) ✅, „Alles eingekauft“ in der Einkaufsliste ✅, gemeinsamer WG-Vorrat (Supabase, Einladungslink/-code, Besitzer pro Produkt, jeder darf alles verbrauchen) ✅. Rezept-Import (Link zu Rezeptseite/TikTok oder Text, ohne KI) ✅. Startseite mit grünem Dashboard-Kopf ✅. Konto mit E-Mail und Passwort, Startfragen (warum, Empfehlung, Ernährungsziel) und Kalorienziel ✅. 75 Rezepte, Rezeptideen passend zum Ziel ✅. Nährwerte für frische Lebensmittel (USDA) ✅. Rezeptfotos von Unsplash für alle 75 Rezepte (mit Fotograf) ✅. Später: Aktionen/Rabatte (z. B. Billa −5 % auf Milch).
- **Konservierungs- und Lagerungstipps ✅** (`src/data/storageTips.ts`, Anzeige `components/StorageTips.tsx`): pro Lebensmittel bzw. Kategorie, wo und wie man es am besten lagert (z. B. Tomaten nicht in den Kühlschrank, Bananen getrennt lagern, Kräuter wie Blumen ins Wasser) und wie man es länger haltbar macht (einfrieren, einkochen, einlegen, trocknen), mit Haltbarkeit im Gefrierschrank. Anzeige beim Hinzufügen (Frisch-Liste) und in der Produktansicht; bei bald ablaufenden Produkten Knopf „Einfrieren“ (Ort Gefrierschrank, neues Ablaufdatum). Ohne KI, Tipps fest in der App (wie die Nährwerte).
- **Abo-Modelle (Demo, ohne Zahlung) ✅** (`src/data/plans.ts`, Seite `screens/Plans.tsx` unter `/abo`, Einstieg in den Einstellungen; außerdem letzter Schritt der Startfragen „Wähle dein Abo“, Pflichtauswahl): FridgeIQ Basis 4,99 €/Monat und Premium 8,99 €/Monat, jeweils monatlich oder jährlich (Frage „Monatlich oder jährlich?“, `PeriodPicker`). Jahresabo = 12 Monatspreise, Premium mit 25 % Rabatt (`yearlyDiscount`, `planPrice`), Jahresbeträge auf ,99 gerundet: Basis 59,99 €/Jahr, Premium 80,99 € statt 107,99 € (≈ 6,74 €/Monat). Auswahl nur lokal in `settings.plan` und `settings.planPeriod`, kein Bezahlen. Ohne Auswahl ist alles frei. Basis: nur die ersten 30 eingebauten Rezepte (`recipeAllowed`, eigene Rezepte immer), keine Lager-/Konservierungstipps und kein Einfrieren-Knopf (`tipsAllowed`). Rechnung scannen gibt es nur in Premium (Basis sieht ein Schloss).
- **Kalorien-Tagebuch ✅** (Schritt 4 des Gesamtauftrags): Suche (auch online), Barcode, von Hand; Menge in g/ml oder Stück/Packung; Frühstück/Mittag/Abend/Snacks; Ring mit übrigen kcal, Eiweiß/Kohlenhydrate/Fett; Verlauf der letzten 30 Tage. In beiden Abos enthalten.
- **Rechnung scannen ✅** (Schritt 5 des Gesamtauftrags, mit Claude nach Rückfrage): Foto oder PDF → Claude liest Positionen → Prüfliste → Vorrat. Einrichtung: `ANTHROPIC_API_KEY` bei Vercel + `supabase/rechnung.sql`.
- **Phase 2**: Ernährungsprofil (Mifflin-St-Jeor ✅ als Kalorienziel, Sicherheitsgrenzen 1.500/1.200 kcal, max. 0,5–0,75 kg/Woche, neutrale Sprache), Wochenplan-Generator, Statistik & Rettungs-Punkte.
- **Konto-Ausbau (offen)**: Passwort ändern, Vorrat und Liste auch ohne WG auf mehreren Geräten desselben Kontos, später echte E-Mail-Bestätigung und „Passwort vergessen“ (braucht Mail-Absender).
- **Phase 3 (nur nach Rückfrage)**: KI-Kühlschrankfoto & KI-Rezepte (Vercel Function + Claude API, Key nur als Env-Variable), Push-Benachrichtigungen, Demo-Screens (Bestellen, Rabatte, FridgeIQ Pro).
