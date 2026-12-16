# Anmeldung einrichten (kostenlos, ohne Mail-Versand)

Die App läuft kostenlos im Internet: **Vercel** (https://fridgeiq-inky.vercel.app) für die App und **Supabase** für Konten und Datenbank.
Man meldet sich mit **E-Mail-Adresse und Passwort** an. Damit dafür keine Mails nötig sind (Supabase kann ohne eigenen Mail-Dienst nur an dich selbst schicken), wird die E-Mail-Bestätigung ausgeschaltet.

## 1. In Supabase einen Schalter umlegen

Supabase-Dashboard → dein Projekt → **Authentication → Sign In / Providers** → **Email**:

- **Confirm email** ausschalten
- **Save** klicken

Außerdem prüfen (gleiche Seite bzw. **Authentication → Settings**): **Allow new users to sign up** ist eingeschaltet.

Das war's. Jetzt kann sich jede Person mit irgendeiner E-Mail-Adresse und einem Passwort (mind. 8 Zeichen) ein Konto anlegen und ist sofort angemeldet.

## 2. Testen mit mehreren Handys

Link zur App: **https://fridgeiq-inky.vercel.app**. Am schnellsten aufs Handy kommt man mit diesem QR-Code (Handykamera draufhalten):

![QR-Code zu FridgeIQ](fridgeiq-link-qr.png)

1. Handy A: https://fridgeiq-inky.vercel.app öffnen → **Konto erstellen** → E-Mail und Passwort eingeben → Startfragen beantworten.
2. Einstellungen → **WG gründen** → Einladungslink teilen (z. B. per WhatsApp).
3. Handy B: Link öffnen → mit einer anderen E-Mail-Adresse ein Konto erstellen → WG beitreten.
4. Auf Handy A etwas scannen oder auf die Einkaufsliste setzen: Nach ein paar Sekunden ist es auch auf Handy B.
5. Ein Konto auf einem zweiten Gerät: einfach mit derselben E-Mail und demselben Passwort **anmelden**. Name, Antworten und Ernährungsziel kommen mit.

Tipps:

- iPhone: In Safari → Teilen → **Zum Home-Bildschirm**. Safari und die installierte App speichern getrennt, deshalb in der installierten App einmal anmelden.
- Passwort vergessen? Zurücksetzen per E-Mail gibt es noch nicht. Für Tests im Dashboard unter **Authentication → Users** das Konto löschen und neu anlegen.
- Wer schon als Gast in einer WG war (ältere App-Version), tippt auf **Konto erstellen**: E-Mail und Passwort werden an das Gast-Konto gehängt, die WG bleibt.

## Gut zu wissen

- E-Mail-Adressen werden nicht geprüft, es gehen also auch erfundene. Für Tests und die Präsentation ist das praktisch, für eine echte App würde man die Bestätigung wieder einschalten.
- Dafür bräuchte Supabase einen eigenen Mail-Absender (Authentication → Emails → SMTP Settings), z. B. Brevo mit eigener Domain oder ein Gmail-Konto mit App-Passwort (`smtp.gmail.com`, Port 587). Danach **Confirm email** wieder einschalten.
