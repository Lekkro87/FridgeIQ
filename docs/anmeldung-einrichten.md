# Anmeldung für alle freischalten (kostenlos)

Die App läuft schon kostenlos im Internet: **Vercel** (https://fridgeiq-inky.vercel.app) und **Supabase** (Datenbank, Konten).
Damit sich jede beliebige E-Mail-Adresse anmelden kann, braucht Supabase nur noch einen Mail-Absender.
Der eingebaute Versand von Supabase schickt nämlich nur an Mitglieder des eigenen Supabase-Teams, höchstens 2 Mails pro Stunde, und nur mit Link statt Code.

Lösung ohne Kosten: ein **eigenes Gmail-Konto für FridgeIQ**, über das Supabase die Mails verschickt.
Gmail erlaubt etwa 500 Mails pro Tag, Supabase dann 30 pro Stunde (änderbar). Für Tests und die Präsentation reicht das locker.

> Warum nicht Brevo? Brevo verlangt für zuverlässigen Versand eine eigene Domain (kostet Geld). Mit einer Gmail-Adresse als Absender kommen Brevo-Mails oft nicht an.

**Wichtig:** Das App-Passwort aus Schritt 2 ist wie ein Schlüssel zu diesem Gmail-Konto. Es kommt nur in das Feld bei Supabase, nirgends sonst hin (nicht in den Code, nicht ins Git-Repository, nicht in einen Chat).

---

## 1. Gmail-Konto für FridgeIQ anlegen

Unter https://accounts.google.com/signup ein neues Konto anlegen, zum Beispiel `fridgeiq.app.<dein-name>@gmail.com`.
Ein eigenes Konto statt deinem privaten ist sicherer: Das App-Passwort gilt dann nur für dieses Konto.

## 2. Bestätigung in zwei Schritten und App-Passwort

1. Mit dem neuen Konto auf https://myaccount.google.com/security gehen.
2. **Bestätigung in zwei Schritten** einschalten (z. B. mit deiner Handynummer).
3. Danach https://myaccount.google.com/apppasswords öffnen, als Namen `Supabase` eingeben und **Erstellen** tippen.
4. Google zeigt ein Passwort aus 16 Buchstaben. Gleich bei Schritt 3 einfügen (Leerzeichen sind egal).

## 3. In Supabase den Absender eintragen

Supabase-Dashboard → dein Projekt → **Authentication → Emails → SMTP Settings** → **Enable custom SMTP** einschalten:

| Feld | Eintrag |
|---|---|
| Sender email | die neue Gmail-Adresse |
| Sender name | `FridgeIQ` |
| Host | `smtp.gmail.com` |
| Port number | `587` |
| Minimum interval | `60` Sekunden |
| Username | die neue Gmail-Adresse |
| Password | das App-Passwort aus Schritt 2 |

Auf **Save changes** klicken.

## 4. E-Mail-Vorlagen mit Code

**Authentication → Emails → Templates**. Bei den drei Vorlagen jeweils Betreff und Text ersetzen und speichern.
`{{ .Token }}` ist der Code, `{{ .ConfirmationURL }}` der Link (beides setzt Supabase selbst ein).

### „Magic link“ (Anmelden mit bestehendem Konto)

Betreff:

```
Dein FridgeIQ-Code: {{ .Token }}
```

Text (Source):

```html
<h2>Dein Anmelde-Code für FridgeIQ</h2>
<p>Gib diesen Code in der App ein:</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
<p>Oder tippe auf diesen Link: <a href="{{ .ConfirmationURL }}">Bei FridgeIQ anmelden</a></p>
<p style="color:#78736A">Der Code gilt eine Stunde. Wenn du dich nicht anmelden wolltest, kannst du diese E-Mail ignorieren.</p>
```

### „Confirm sign up“ (neues Konto)

Betreff:

```
Willkommen bei FridgeIQ – dein Code: {{ .Token }}
```

Text (Source):

```html
<h2>Willkommen bei FridgeIQ!</h2>
<p>Gib diesen Code in der App ein, um dein Konto zu erstellen:</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
<p>Oder tippe auf diesen Link: <a href="{{ .ConfirmationURL }}">Konto bestätigen</a></p>
<p style="color:#78736A">Der Code gilt eine Stunde. Wenn du dich nicht registrieren wolltest, kannst du diese E-Mail ignorieren.</p>
```

### „Change email address“ (alte WG-Gastkonten bekommen eine E-Mail)

Betreff:

```
Dein FridgeIQ-Code: {{ .Token }}
```

Text (Source):

```html
<h2>E-Mail-Adresse bestätigen</h2>
<p>Gib diesen Code in FridgeIQ ein, um {{ .NewEmail }} mit deinem Konto zu verbinden:</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
<p>Oder tippe auf diesen Link: <a href="{{ .ConfirmationURL }}">E-Mail-Adresse bestätigen</a></p>
<p style="color:#78736A">Wenn du das nicht warst, kannst du diese E-Mail ignorieren.</p>
```

## 5. Adresse der App eintragen (falls noch nicht gemacht)

**Authentication → URL Configuration**:

- **Site URL:** `https://fridgeiq-inky.vercel.app`
- **Redirect URLs:** `https://fridgeiq-inky.vercel.app/**` und `http://localhost:5173/**`

Sonst führt der Link in der E-Mail ins Leere (der Code funktioniert trotzdem).

## 6. Testen mit mehreren Handys

1. Handy A: https://fridgeiq-inky.vercel.app öffnen, mit E-Mail-Adresse A anmelden, Code aus der Mail eingeben, Startfragen beantworten.
2. Einstellungen → **WG gründen**, Einladungslink teilen (z. B. per WhatsApp).
3. Handy B: Link öffnen, mit E-Mail-Adresse B anmelden (z. B. eine zweite Adresse oder die von Mitschüler:innen), WG beitreten.
4. Auf A etwas scannen oder auf die Einkaufsliste setzen: Es erscheint nach ein paar Sekunden auf B.

Tipps:

- Am iPhone die App über Safari → Teilen → **Zum Home-Bildschirm** installieren. Safari und die installierte App speichern getrennt, deshalb in der installierten App nochmal anmelden (mit dem Code geht das direkt in der App).
- Kommt keine Mail: im Spam-Ordner nachsehen. Pro Adresse geht höchstens ein Code pro Minute.
- Mehr als 30 Anmeldungen pro Stunde: **Authentication → Rate Limits** → „Rate limit for sending emails“ erhöhen.
