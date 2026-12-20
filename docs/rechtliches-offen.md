# Rechtliches und Barrierefreiheit: Stand 20.12.2026

Alle Texte (`src/screens/Legal.tsx`) sind **Entwürfe** und von keinem Anwalt geprüft.

## Erledigt
- Impressum, Datenschutz, Nutzungsbedingungen, Bildnachweise (Routen `/impressum`, `/datenschutz`, `/nutzung`, `/bildnachweise`, auch ohne Anmeldung lesbar; Links auf der Anmeldeseite und in den Einstellungen).
- Registrierung: Pflicht-Häkchen „mind. 14 Jahre, Datenschutz und Nutzung gelesen“.
- Startfragen: ausdrückliche Einwilligung für Gesundheitsdaten (Pflicht-Häkchen); Abo-Wahl freiwillig.
- KI (Rezept, Rechnung, Kühlschrankfoto): einmalige Einwilligung vor dem Senden (`lib/consent.ts`, `settings.aiConsent`).
- Konto löschen (Einstellungen), braucht `supabase/konto-loeschen.sql` einmal im SQL Editor.
- Barrierefreiheit: Fokusrahmen, Escape im Fenster, Tastatur für Löschen-Symbol, Alt-Texte für Inhaltsbilder, Plakette „Beliebt“ entfernt.

## Offen
- **PLZ und Ort** im Impressum ergänzen (`CITY` in `Legal.tsx`) und Land/Datenschutzbehörde prüfen.
- Kontrast der Farben (muted, amber, red) mit Prüfwerkzeug messen.
- Alternative zum Wischen für Tastatur/Bedienhilfen.
- Widerrufsbelehrung, sobald echte Zahlungen kommen.
- Rechtliche Prüfung der Texte; ggf. Auftragsverarbeitung mit Supabase/Vercel/Anthropic prüfen.
