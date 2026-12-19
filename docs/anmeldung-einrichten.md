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
- Passwort vergessen? Beim Anmelden auf **Passwort vergessen?** tippen (Einrichtung siehe unten). Ohne Mail-Absender geht das nicht, dann im Dashboard unter **Authentication → Users** das Konto löschen und neu anlegen.
- Wer schon als Gast in einer WG war (ältere App-Version), tippt auf **Konto erstellen**: E-Mail und Passwort werden an das Gast-Konto gehängt, die WG bleibt.

## Gut zu wissen

- E-Mail-Adressen werden nicht geprüft, es gehen also auch erfundene. Für Tests und die Präsentation ist das praktisch, für eine echte App würde man die Bestätigung wieder einschalten.
- Dafür bräuchte Supabase einen eigenen Mail-Absender (Authentication → Emails → SMTP Settings), z. B. Brevo mit eigener Domain oder ein Gmail-Konto mit App-Passwort (`smtp.gmail.com`, Port 587). Danach **Confirm email** wieder einschalten.

## 3. „Passwort vergessen“ einrichten (braucht einen Mail-Absender)

Die App schickt den Link über Supabase. Der eingebaute Absender von Supabase verschickt aber nur an Mitglieder deines Supabase-Teams, also an fast niemanden. Darum:

1. **Absender-Konto**: am besten ein eigenes Gmail-Konto nur für die App. Dort **Bestätigung in zwei Schritten** einschalten und unter Google-Konto → Sicherheit → **App-Passwörter** ein App-Passwort erzeugen (16 Zeichen). Das Passwort gehört nur in Supabase, nie in den Chat und nie ins Projekt.
2. Supabase → **Authentication → Emails → SMTP Settings** → **Enable custom SMTP**:
   - Host `smtp.gmail.com`, Port `587`
   - Username: die Gmail-Adresse, Password: das App-Passwort
   - Sender email: dieselbe Adresse, Sender name: `FridgeIQ`
3. Supabase → **Authentication → URL Configuration**: **Site URL** = `https://fridgeiq-inky.vercel.app`. Unter **Redirect URLs** zusätzlich `http://localhost:5173` (nur zum Testen am Rechner).
4. Optional: **Authentication → Emails → Templates → Reset Password** auf Deutsch umschreiben (der Link `{{ .ConfirmationURL }}` muss drinbleiben).
5. Testen: App öffnen → Anmelden → **Passwort vergessen?** → Adresse eingeben → Mail öffnen → Link antippen → neues Passwort zweimal eingeben.

Gmail erlaubt nur wenige hundert Mails am Tag, für ein Schulprojekt reicht das. Die Reset-Mails kommen oft im Spam-Ordner an.
