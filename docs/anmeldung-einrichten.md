# Anmeldung einrichten (kostenlos)

Die App läuft kostenlos im Internet: **Vercel** (https://fridgeiq-inky.vercel.app) für die App und **Supabase** für Konten und Datenbank.
Man meldet sich mit **E-Mail-Adresse und Passwort** an. Ohne eigenen Mail-Absender kann Supabase kaum Mails verschicken, darum war die E-Mail-Bestätigung zuerst ausgeschaltet. Mit dem Gmail-Absender aus Abschnitt 3 ist sie wieder **eingeschaltet**: Beim Konto-Erstellen kommt eine Mail mit einem Bestätigungs-Link, erst danach ist man angemeldet. Reihenfolge beim Einrichten: erst Abschnitt 3 (Absender), dann Abschnitt 1 (Schalter).

## 1. In Supabase einen Schalter umlegen

Supabase-Dashboard → dein Projekt → **Authentication → Sign In / Providers** → **Email**:

- **Confirm email** einschalten (nur, wenn der Mail-Absender aus Abschnitt 3 funktioniert; ohne Absender kann sich sonst niemand mehr registrieren)
- **Save** klicken

Außerdem prüfen (gleiche Seite bzw. **Authentication → Settings**): **Allow new users to sign up** ist eingeschaltet.

Danach legt jede Person mit ihrer echten E-Mail-Adresse und einem Passwort (mind. 8 Zeichen) ein Konto an, tippt in der Bestätigungs-Mail auf den Link und ist dann angemeldet. Bei Tests ohne echte Adresse die Bestätigung kurz wieder ausschalten.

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

- Mit eingeschalteter Bestätigung werden E-Mail-Adressen geprüft, erfundene gehen nicht mehr. Alte Konten bleiben nutzbar.
- Bestätigungs- und Reset-Mails kommen von der Gmail-Adresse aus Abschnitt 3 und landen oft im Spam-Ordner. Gmail erlaubt nur einige hundert Mails pro Tag.
- Alte Gast-Konten aus der WG-Version: „Konto erstellen“ hängt die Adresse an, die Bestätigungs-Mail muss dann ebenfalls bestätigt werden, bevor das Passwort gilt.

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
