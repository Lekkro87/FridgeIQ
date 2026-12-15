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
- Icons: `lucide-react`. Schriften (selbst ausgeliefert, offline): `@fontsource-variable/fraunces` (Überschriften, `.font-display`) und `@fontsource-variable/plus-jakarta-sans` (Fließtext)
- `react-router` 8 (BrowserRouter; `vercel.json` leitet alle Pfade auf `index.html` um)
- `vite-plugin-pwa` 2 (Manifest + Service Worker in `vite.config.ts`, precacht auch die `.wasm`-Datei)
- Dexie 4 + `dexie-react-hooks` (IndexedDB, alles lokal, kein Login/Server)
- Scanner: `barcode-detector` (Ponyfill auf Basis zxing-wasm); die WASM-Datei wird selbst ausgeliefert (`zxing-wasm/reader/zxing_reader.wasm?url`), damit es offline geht
- Produktdaten: Open Food Facts API v2, Ergebnis wird in Tabelle `products` gecacht
- Hosting: GitHub `Lekkro87/FridgeIQ` + Vercel-Projekt `fridge-iq/fridgeiq`, live unter https://fridgeiq-inky.vercel.app (HTTPS nötig für die Kamera am iPhone). Jeder Push auf `main` veröffentlicht automatisch. `vercel.json` legt Vite-Preset und Ausgabeordner `dist` fest (ohne das sucht Vercel nach `build/` und der Deploy scheitert).
- Projekt liegt bewusst **nicht** in OneDrive (`C:\Projekte\FridgeIQ`), wegen `node_modules`.

## Befehle
- `npm run dev`: Entwicklungsserver (mit `--host`, damit das Handy im WLAN zugreifen kann; Kamera braucht aber https)
- `npm run build`: Typprüfung + Produktions-Build nach `dist/`
- `npm run icons`: App-Icons aus `scripts/make-icons.mjs` neu erzeugen

## Struktur
- `src/screens/`: Home, Fridge, Scan, Recipes, RecipeDetail, Shopping, Settings, Onboarding
- `src/components/`: ui.tsx (Card, Button, IconButton, PageHeader, Sheet, FoodTile, Countdown, Segmented, Chip, CheckCircle, Toast …), BottomNav, Scanner, AddItemSheet, ItemRow, ItemDetailSheet, InstallHint
- `src/db/`: db.ts (Dexie-Schema), backup.ts (JSON Export/Import)
- `src/data/`: recipes.json (42 Rezepte), freshFoods.ts (Schnellauswahl mit Haltbarkeit), categories.ts (Kategorien, Standard-Haltbarkeit, Schätzpreis, OFF-Mapping)
- `src/lib/`: date.ts, expiry.ts (Ampel), items.ts (Aktionen + Statistik), recipeMatch.ts (Rezept-Abgleich), openFoodFacts.ts, demo.ts, hooks.ts

## Datenmodell (Dexie, Version 1)
- `items`: Inventar. `status` aktiv | verbraucht | weggeworfen, `expiryDate` als `YYYY-MM-DD`, `price` (Schätzwert €). „Gerettet“ = verbraucht mit `closedAt` ≤ `expiryDate`.
- `shopping`: Einkaufsliste (`source` manuell | rezept | nachkaufen). Booleans NICHT indizieren (IndexedDB kann das nicht).
- `products`: Barcode-Cache. `diary`: Kalorien-Tagebuch (für Phase 2 schon angelegt). `settings`: eine Zeile mit `id: 'app'`.
- Schemaänderungen immer als neue `db.version(n)` anlegen, nie Version 1 ändern.

## Rezepte
Zutaten haben `match` (Suchwörter, mit `|` getrennt, Umlaute werden normalisiert: ä→ae …) und optional `basic: true` (Salz, Öl …, zählt nicht bei „X von Y“). Sortierung: Rezepte mit Zutaten, die in ≤ 3 Tagen ablaufen, zuerst.

## Designregeln
- Farben (in `src/index.css`): `wald #24503A` (Hauptfarbe, Buttons), `gruen #4C8B5A` / `gruen-hell #E2EDDA`, Hintergrund `beige #F5EFE4`, `sand #ECE3D3`, Linien `linie #E6DCCB`, Nebentexte `braun #7B5537` / `braun-hell #A88A6C`, `kakao #F0E4D6`, `himmel #E2ECEB`, Warnung `tomate #D9483B` / `tomate-hell`, `gelb #D99A2B` / `gelb-hell`. Text `tinte #2B2118`.
- Überschriften in Fraunces (`font-display`), kleine Überzeilen in Großbuchstaben mit Sperrung (`tracking-[0.14em]`).
- Weiße Karten mit `rounded-[1.5rem]`–`[1.75rem]` und `shadow-card`, keine Ränder. Lebensmittel als Emoji auf farbiger Kachel (`FoodTile`, Farbe je Kategorie über `CATEGORIES[k].tint`).
- UI-Icons nur aus lucide-react (keine Emojis für Bedienelemente). Lagerorte: Refrigerator / Snowflake / Archive (`LOCATION_ICONS`).
- Neue Bausteine immer zuerst in `src/components/ui.tsx` suchen, nicht neu bauen.
- Ampel: grün > 3 Tage, gelb 1–3 Tage, rot heute fällig / abgelaufen. Anzeige als `Countdown` (große Zahl + „Tage“).
- Mobile-first: schwebende Bottom-Navigation mit rundem Scan-Knopf in der Mitte, große Touch-Flächen (min. 48 px), Eingabefelder mind. 16 px (sonst zoomt iOS; Regel steht in `@layer base`), Safe Areas über `.pt-safe` / `.pb-safe`.
- Komplett Deutsch, Datum TT.MM.JJJJ, Euro.

## Phasenplan
- **Phase 1 – MVP ✅**: Onboarding, Dashboard, Scannen (Kamera, manuell, Frisch-Schnellauswahl, Suche), Inventar mit Ampel, Rezepte (Vorschläge, Filter, Detail, Gekocht!, fehlende Zutaten), Einkaufsliste (Gruppen, Übernahme in Kühlschrank, „Du hast noch …“), Einstellungen (Demo-Daten, Backup, Installationshinweis), PWA.
- **Phase 2**: Kalorien-Tagebuch, Ernährungsprofil (Mifflin-St-Jeor, Sicherheitsgrenzen 1.500/1.200 kcal, max. 0,5–0,75 kg/Woche, neutrale Sprache), Wochenplan-Generator, Statistik & Rettungs-Punkte.
- **Phase 3 (nur nach Rückfrage)**: KI-Kühlschrankfoto & KI-Rezepte (Vercel Function + Claude API, Key nur als Env-Variable), Push-Benachrichtigungen, Demo-Screens (Bestellen, Rabatte, FridgeIQ Pro).
