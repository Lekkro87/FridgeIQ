# Abo mit Stripe (Testmodus)

**Ziel:** Aus der Abo-Demo wird eine echte Abo-Abwicklung, ohne echtes Geld (Schulprojekt).
**Nicht-Ziel:** Live-Zahlungen, Steuer, Rechnungsversand, Testzeiträume.

**Ansätze:** (1) Zahlungslinks ohne eigenen Server: kann nichts sicher freischalten. (2) Stripe Checkout +
Kundenportal + Webhook mit Vercel-Funktion und Supabase: wenig eigener Code, Kartendaten nur bei Stripe.
(3) Eigenes Bezahlformular in der App: viel mehr Code. **Gewählt: 2.**

**Entscheidung des Nutzers (Variante A):** Ohne Abo gilt Basis, Premium nur mit Zahlung.
(Variante B, komplette Sperre ohne Abo, wurde verworfen.)

**Aufbau:** `api/abo.ts` (checkout, portal, sync, cancel, Webhook), Tabelle `subscriptions`
(nur der Server schreibt), `src/lib/billing.ts` (Kopie nach `settings.plan`). KI-Funktionen prüfen
Premium zusätzlich auf dem Server. Schalter `VITE_STRIPE_ENABLED`, ohne ihn bleibt alles wie vorher.
