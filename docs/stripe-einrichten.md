# Abo mit Stripe einschalten (Testmodus, kein echtes Geld)

Solange diese Schritte fehlen, bleibt die Abo-Seite eine Demo wie bisher.
Die Schlüssel sind geheim: nicht in den Chat, nicht in Git.

## 1. Datenbank
Supabase → SQL Editor → Inhalt von `supabase/abo.sql` einfügen → Run.

## 2. Webhook bei Stripe
Stripe (Sandbox „FridgeIQ“) → Workbench → Webhooks → Ziel hinzufügen

- Adresse: `https://fridgeiq-inky.vercel.app/api/abo`
- Ereignisse: `checkout.session.completed`, `customer.subscription.created`,
  `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`

Fragt Stripe nach dem Format der Daten (Payload), dann **Snapshot** wählen, nicht Thin.

Danach das „Signing secret“ (`whsec_…`) kopieren.

## 3. Vier Umgebungsvariablen bei Vercel
Projekt `fridgeiq` → Settings → Environment Variables (Production):

| Name | Wert |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe → API-Schlüssel → Geheimschlüssel, beginnt mit `sk_test_` |
| `STRIPE_WEBHOOK_SECRET` | das `whsec_…` aus Schritt 2 |
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys → Secret key |
| `VITE_STRIPE_ENABLED` | `1` |

`VITE_STRIPE_ENABLED` erst **zuletzt** anlegen, wenn Schritt 1, 2 und die drei Schlüssel fertig sind.
Sonst lässt sich zum Beispiel kein Konto mehr löschen.

Dann **Deployments → neuestes → Redeploy**, erst dadurch gelten die Werte.

## 4. Ausprobieren
App öffnen → Einstellungen → FridgeIQ Abo → abonnieren.
Testkarte `4242 4242 4242 4242`, Datum in der Zukunft, Prüfziffer beliebig.
Danach „Abo verwalten“ → kündigen.

## Gut zu wissen
- Ohne Abo gilt Basis, Premium nur nach „Bezahlung“. Wer früher in der Demo Premium gewählt hat, muss neu abonnieren.
- Die App nimmt nur Testschlüssel an (`sk_test_`). Für echtes Geld bräuchte es unter anderem Gewerbe,
  geprüfte Rechtstexte und das Widerrufs-Häkchen.
- Ausschalten: `VITE_STRIPE_ENABLED` löschen und neu veröffentlichen.
- Die Preise liegen in Stripe (Suchschlüssel `fridgeiq_basis_monat` usw.). Preis ändern heißt:
  dort und in `src/data/plans.ts`.
