# Rechtliches und Barrierefreiheit: Stand 20.12.2026

Alle Texte (`src/screens/Legal.tsx`) sind **Entwürfe** und von keinem Anwalt geprüft.

## Erledigt
- Impressum, Datenschutz, Nutzungsbedingungen, Bildnachweise (Routen `/impressum`, `/datenschutz`, `/nutzung`, `/bildnachweise`, auch ohne Anmeldung lesbar; Links auf der Anmeldeseite und in den Einstellungen).
- Registrierung: Pflicht-Häkchen „mind. 14 Jahre, Datenschutz und Nutzung gelesen“.
- Startfragen: ausdrückliche Einwilligung für Gesundheitsdaten (Pflicht-Häkchen); Abo-Wahl freiwillig.
- KI (Rezept, Rechnung, Kühlschrankfoto): einmalige Einwilligung vor dem Senden (`lib/consent.ts`, `settings.aiConsent`).
- Konto löschen (Einstellungen), braucht `supabase/konto-loeschen.sql` einmal im SQL Editor.
- Barrierefreiheit: Fokusrahmen, Escape im Fenster, Tastatur für Löschen-Symbol, Alt-Texte für Inhaltsbilder, Plakette „Beliebt“ entfernt.

- Kontrast gemessen (WCAG AA 4,5:1 auf Weiß/Hintergrund): muted #5B665F, faint #6A726C, red #C0302A, amber #9A5A00 (auf grauen Flächen `fill` knapp darunter bei faint).
- Wischen hat Alternativen: Vorrat über Produktansicht („Verbraucht“/„Weggeworfen“), Liste über Haken und X.

## Offen
- Impressum: PLZ, Ort und Land sind eingetragen.
- Widerrufsbelehrung: Entwurf steht unter `/widerruf` (FAGG, 14 Tage, Muster-Formular). Vor echten Zahlungen noch nötig: Häkchen beim Kauf „Leistung sofort beginnen, Widerrufsrecht erlischt bei voller Erfüllung“, Bestätigungs-Mail mit der Belehrung, Preis inkl. USt., Button „zahlungspflichtig bestellen“, Kündigung leicht auffindbar; Text prüfen lassen.
- Rechtliche Prüfung der Texte; ggf. Auftragsverarbeitung mit Supabase/Vercel/Anthropic prüfen.
