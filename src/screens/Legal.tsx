import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import recipes from '../data/recipes.json'
import { billingEnabled } from '../lib/billing'

// Rechtstexte (ENTWÜRFE, vor dem echten Start rechtlich prüfen lassen).
// Kontaktdaten stehen nur hier oben, damit man sie an einer Stelle ändert.
const OWNER = 'Leon Schachinger'
const STREET = 'Gärtnerstraße 4'
const CITY = '4020 Linz, Österreich'
const MAIL = 'fridgeiq.business@gmail.com'
const STAND = '22.12.2026'

export const LEGAL_LINKS = [
  { to: '/datenschutz', label: 'Datenschutz' },
  { to: '/nutzung', label: 'Nutzungsbedingungen' },
  { to: '/widerruf', label: 'Widerruf' },
  { to: '/impressum', label: 'Impressum' },
  { to: '/bildnachweise', label: 'Bildnachweise' },
] as const

/** Zeile mit Links zu allen Rechtstexten (Anmeldung, Einstellungen) */
export function LegalLinks({ className = '' }: { className?: string }) {
  return (
    <nav aria-label="Rechtliches" className={`flex flex-wrap justify-center gap-x-4 ${className}`}>
      {LEGAL_LINKS.map((l) => (
        <Link key={l.to} to={l.to} className="min-h-11 content-center text-[13px] text-muted underline">{l.label}</Link>
      ))}
    </nav>
  )
}

function Page({ title, children }: { title: string; children: ReactNode }) {
  const navigate = useNavigate()
  return (
    <div className="mx-auto max-w-lg pb-10">
      <div className="pt-safe">
        <button type="button" onClick={() => navigate(-1)} className="flex h-11 items-center gap-0.5 pl-2 pr-4 text-[17px] text-brand active:opacity-60">
          <ChevronLeft size={28} strokeWidth={2.2} /> Zurück
        </button>
        <h1 className="px-4 pb-3 text-[34px] font-bold leading-[1.05] tracking-tight">{title}</h1>
      </div>
      <div className="space-y-3 px-4 text-[15px] leading-relaxed [&_h2]:mt-5 [&_h2]:text-[19px] [&_h2]:font-bold [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_a]:text-brand [&_a]:underline">
        {children}
        <p className="pt-4 text-[13px] text-muted">Stand: {STAND}. Entwurf, ohne Gewähr.</p>
      </div>
    </div>
  )
}

export function Impressum() {
  return (
    <Page title="Impressum">
      <p>FridgeIQ ist ein privates, nicht gewerbliches Projekt.</p>
      <h2>Verantwortlich</h2>
      <p>{OWNER}<br />{STREET}<br />{CITY}</p>
      <h2>Kontakt</h2>
      <p>E-Mail: <a href={`mailto:${MAIL}`}>{MAIL}</a></p>
    </Page>
  )
}

export function Datenschutz() {
  return (
    <Page title="Datenschutz">
      <p>Hier steht, welche Daten FridgeIQ verarbeitet, wofür und an wen sie gehen. Verantwortlich ist {OWNER}, {STREET}, {CITY}, <a href={`mailto:${MAIL}`}>{MAIL}</a>.</p>

      <h2>Auf deinem Gerät</h2>
      <p>Vorrat, Einkaufsliste, Tagebuch, Wochenplan und Einstellungen werden im Speicher deines Browsers (IndexedDB, lokaler Speicher) abgelegt. Es gibt keine Werbe-Cookies und keine Tracker zu Werbezwecken. Zur Fehler- und Nutzungsanalyse siehe „Fehler- und Nutzungsanalyse“ unten. Tagebuch, Wochenplan und Rechnungsverlauf bleiben nur auf dem Gerät.</p>

      <h2>Konto</h2>
      <p>Für das Konto speichern wir deine E-Mail-Adresse und dein Passwort (nur als Hash) bei Supabase (Datenbank und Anmeldung). Rechtsgrundlage ist der Nutzungsvertrag (Art. 6 Abs. 1 lit. b DSGVO). Die Bestätigungs- und Passwort-Mails werden über Gmail (Google) verschickt. Wir verschicken keine Werbe- oder Rundmails.</p>

      <h2>Profil und Gesundheitsdaten</h2>
      <p>Für dein Kalorienziel fragen wir Geschlecht, Alter, Größe, Gewicht, Bewegung und Ziel ab. Das sind Gesundheitsdaten. Wir verarbeiten sie nur mit deiner ausdrücklichen Einwilligung (Art. 9 Abs. 2 lit. a DSGVO). Sie werden mit deinem Konto bei Supabase gespeichert, damit sie auf mehreren Geräten da sind. Du kannst die Einwilligung jederzeit widerrufen, indem du das Ernährungsziel entfernst oder dein Konto löschst. Das Kalorienziel ist ein Richtwert und keine medizinische Beratung.</p>

      <h2>Vorrat, Liste und WG</h2>
      <p>Mit Konto werden Vorrat, Einkaufsliste und eigene Rezepte bei Supabase gespeichert, damit sie auf deinen Geräten gleich sind. In einer WG sehen alle Mitglieder dieselben Daten und deinen Namen als Mitglied. In einer Familie sehen sie Vorrat, Einkaufsliste und deinen Namen, nicht aber deine Rezepte.</p>

      <h2>Community</h2>
      <p>Benutzername, Profilbild, Beiträge (Videos, Fotos, Texte, Rezepte), Likes und Kommentare sind für andere sichtbar. Beiträge können ohne Anmeldung über einen geteilten Link angesehen werden. Du kannst Beiträge jederzeit löschen. Mit dem Löschen des Kontos verschwinden auch Profil, Beiträge, Likes und Kommentare. Gemeldete Beiträge prüfe ich von Hand.</p>

      <h2>KI-Funktionen (Premium)</h2>
      <p>Bei „KI-Rezept“, „Rechnung scannen“ und „Kühlschrankfoto“ werden Daten an Anthropic (Claude, USA) übermittelt: bei Rezepten Name, Menge und Resttage deines Vorrats und dein Wunsch, bei Rechnung und Foto das Bild bzw. PDF. Die Übermittlung erfolgt nur nach deiner Einwilligung (Art. 6 Abs. 1 lit. a DSGVO) auf Grundlage von Standardvertragsklauseln. Bilder werden von FridgeIQ nicht gespeichert. Auf Bons können persönliche Angaben stehen, decke sie ggf. ab.</p>

      <h2>Weitere Dienste</h2>
      <ul>
        {billingEnabled && <li><b>Stripe</b> (Abo-Bezahlung im Testmodus): Beim Abonnieren erhält Stripe deine E-Mail-Adresse und eine Konto-Kennung, Kartendaten gibst du direkt bei Stripe ein. Bei uns gespeichert werden nur Abo, Laufzeit und Status.</li>}
        <li><b>Vercel</b> (Hosting, USA): Beim Aufruf der App wird technisch bedingt deine IP-Adresse verarbeitet.</li>
        <li><b>Open Food Facts</b>: Beim Scannen und Suchen werden Barcode bzw. Suchbegriff an openfoodfacts.org gesendet (mit deiner IP-Adresse).</li>
        <li><b>Unsplash</b>: Rezeptfotos werden von images.unsplash.com geladen (mit deiner IP-Adresse).</li>
        <li><b>Rezept-Import</b>: Die Adresse, die du eingibst, wird von unserem Server abgerufen.</li>
      </ul>

      <h2>Fehler- und Nutzungsanalyse</h2>
      <p>Wir nutzen PostHog (EU-Cloud, Server in der EU), um Fehler in der App zu finden und zu sehen, welche Seiten genutzt werden. Dabei werden Seitenaufrufe (Adresse der Seite, Zeitpunkt, Browser und Gerätetyp) und Fehlermeldungen samt technischer Fehlerdaten gesendet, außerdem technisch bedingt deine IP-Adresse. Es werden keine Cookies und kein Speicher auf deinem Gerät verwendet, keine Klicks oder Eingaben aufgezeichnet und keine Sitzungen aufgezeichnet (kein Session Replay). Wir ordnen die Daten nicht deinem Konto zu, jeder Aufruf erhält eine neue anonyme Kennung. Inhalte wie Vorrat, Tagebuch oder Gesundheitsdaten werden nicht gesendet. Rechtsgrundlage ist unser berechtigtes Interesse an einer fehlerfreien und verbesserten App (Art. 6 Abs. 1 lit. f DSGVO). Du kannst widersprechen, indem du eine Mail an <a href={`mailto:${MAIL}`}>{MAIL}</a> schickst oder in deinem Browser bzw. mit einem Werbeblocker Anfragen an posthog.com sperrst. Anbieter ist PostHog Inc. (USA), die Daten werden in der EU verarbeitet.</p>

      <h2>Alter</h2>
      <p>Konten sind ab 14 Jahren möglich. Bei jüngeren Kindern bitte die Eltern fragen.</p>

      <h2>Speicherdauer</h2>
      <p>Wir speichern deine Daten, solange dein Konto besteht. Beim Löschen des Kontos (Einstellungen → Konto → Konto löschen) werden die Daten auf dem Server gelöscht. Daten auf deinem Gerät kannst du über das Backup sichern und über „Alle Daten löschen“ entfernen.</p>

      <h2>Deine Rechte</h2>
      <p>Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch. Schreib dazu an <a href={`mailto:${MAIL}`}>{MAIL}</a>. Du kannst dich außerdem bei der Datenschutzbehörde beschweren (in Österreich: dsb.gv.at).</p>
    </Page>
  )
}

export function Nutzung() {
  return (
    <Page title="Nutzungsbedingungen">
      <h2>Was FridgeIQ ist</h2>
      <p>Eine App, die beim Planen von Lebensmitteln hilft: Vorrat, Ablaufdatum, Rezepte, Einkaufsliste, Tagebuch. Alle Angaben (Haltbarkeit, Nährwerte, Kalorienziel, Preise, KI-Vorschläge) sind Richtwerte und ersetzen weder eigene Prüfung noch ärztliche oder ernährungsfachliche Beratung. Ob ein Lebensmittel noch genießbar ist, entscheidest du.</p>
      <h2>Abos</h2>
      {billingEnabled
        ? <p>Die Abos laufen im Testmodus von Stripe: Es wird nichts bezahlt und nichts abgebucht, bezahlt wird nur mit Testkarten. Gekündigt wird unter Einstellungen → FridgeIQ Abo → Abo verwalten. Sollte FridgeIQ echtes Geld verlangen, werden Preis (inkl. USt.), Laufzeit, Kündigung und Widerrufsrecht vorher klar angezeigt.</p>
        : <p>Die Abo-Seiten sind derzeit eine Demo. Es wird nichts bezahlt und nichts abgebucht. Sollte FridgeIQ kostenpflichtig werden, werden Preis (inkl. USt.), Laufzeit, Kündigung und Widerrufsrecht vorher klar angezeigt.</p>}
      <h2>Community</h2>
      <ul>
        <li>Lade nur Inhalte hoch, an denen du die Rechte hast. Keine Inhalte, die rechtswidrig, beleidigend oder jugendgefährdend sind.</li>
        <li>Du behältst deine Rechte, erlaubst FridgeIQ aber, deine Beiträge in der App zu speichern und anzuzeigen.</li>
        <li>Beiträge, die gegen diese Regeln verstoßen, können gelöscht werden. Melden geht über die Flagge am Beitrag.</li>
      </ul>
      <h2>Haftung</h2>
      <p>FridgeIQ wird ohne Gewähr bereitgestellt. Für leichte Fahrlässigkeit wird, soweit gesetzlich zulässig, nicht gehaftet. Die App kann sich jederzeit ändern oder eingestellt werden.</p>
      <h2>Kontakt</h2>
      <p><a href={`mailto:${MAIL}`}>{MAIL}</a></p>
    </Page>
  )
}

export function Widerruf() {
  return (
    <Page title="Widerrufsbelehrung">
      <p className="rounded-[20px] bg-amber-soft p-3.5">Entwurf für kostenpflichtige Abos (nach österreichischem Fern- und Auswärtsgeschäfte-Gesetz, FAGG). Er gilt erst, wenn FridgeIQ echte Zahlungen anbietet. Derzeit wird nichts bezahlt.</p>
      <h2>Widerrufsrecht</h2>
      <p>Du hast das Recht, binnen 14 Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen. Die Widerrufsfrist beträgt 14 Tage ab dem Tag des Vertragsabschlusses.</p>
      <p>Um dein Widerrufsrecht auszuüben, musst du uns ({OWNER}, {STREET}, {CITY}, E-Mail: <a href={`mailto:${MAIL}`}>{MAIL}</a>) mittels einer eindeutigen Erklärung (z. B. E-Mail) über deinen Entschluss, diesen Vertrag zu widerrufen, informieren. Du kannst dafür das untenstehende Muster-Widerrufsformular verwenden, das aber nicht vorgeschrieben ist. Zur Wahrung der Frist reicht es, die Mitteilung vor Ablauf der Frist abzusenden.</p>
      <h2>Folgen des Widerrufs</h2>
      <p>Wenn du den Vertrag widerrufst, zahlen wir dir alle Zahlungen, die wir von dir erhalten haben, unverzüglich und spätestens binnen 14 Tagen ab dem Tag zurück, an dem uns deine Mitteilung über den Widerruf erreicht hat. Dafür verwenden wir dasselbe Zahlungsmittel wie bei der ursprünglichen Zahlung.</p>
      <p>Hast du verlangt, dass die Leistung (das Abo) schon während der Widerrufsfrist beginnen soll, zahlst du uns einen angemessenen Betrag, der dem Anteil der bis zum Widerruf bereits erbrachten Leistung im Vergleich zum Gesamtumfang entspricht.</p>
      <h2>Vorzeitiges Ende des Widerrufsrechts</h2>
      <p>Das Widerrufsrecht erlischt bei einem Abo, wenn wir die Leistung vollständig erbracht haben und erst begonnen haben, nachdem du ausdrücklich zugestimmt und bestätigt hast, dass du dein Widerrufsrecht mit vollständiger Vertragserfüllung verlierst. Diese Zustimmung holen wir vor dem Kauf mit einem eigenen Häkchen ein.</p>
      <h2>Muster-Widerrufsformular</h2>
      <p>Wenn du den Vertrag widerrufen willst, kannst du dieses Formular ausfüllen und an uns senden:</p>
      <ul>
        <li>An {OWNER}, {STREET}, {CITY}, {MAIL}:</li>
        <li>Hiermit widerrufe(n) ich/wir den von mir/uns abgeschlossenen Vertrag über den Kauf der folgenden Leistung: (Abo-Name)</li>
        <li>Bestellt am / erhalten am:</li>
        <li>Name des/der Verbraucher(s):</li>
        <li>Anschrift des/der Verbraucher(s):</li>
        <li>Datum (und Unterschrift, nur bei Mitteilung auf Papier):</li>
      </ul>
    </Page>
  )
}

export function Bildnachweise() {
  // Fotografen aller Rezeptbilder (einmal pro Person)
  const credits = new Map<string, string>()
  for (const r of recipes as { imageCredit?: { name: string; url: string } }[]) {
    if (r.imageCredit) credits.set(r.imageCredit.name, r.imageCredit.url)
  }
  return (
    <Page title="Bildnachweise">
      <h2>Rezeptfotos</h2>
      <p>Die Fotos stammen von <a href="https://unsplash.com/?utm_source=fridgeiq&utm_medium=referral">Unsplash</a>:</p>
      <ul>
        {[...credits].sort((a, b) => a[0].localeCompare(b[0])).map(([name, url]) => (
          <li key={name}><a href={url} target="_blank" rel="noreferrer">{name}</a></li>
        ))}
      </ul>
      <h2>Daten</h2>
      <ul>
        <li>Produktdaten: <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a> (Open Database License).</li>
        <li>Nährwerte frischer Lebensmittel: USDA FoodData Central (gemeinfrei).</li>
        <li>Symbole: Lucide (ISC-Lizenz).</li>
      </ul>
    </Page>
  )
}
