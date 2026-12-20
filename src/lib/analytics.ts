// Fehler- und Nutzungsanalyse mit PostHog (EU). Ohne Schlüssel passiert nichts.
// Datensparsam: keine Cookies/Speicher (persistence 'memory'), keine Klick-Aufzeichnung,
// kein Session Replay, keine Personenprofile. Gesendet werden Seitenaufrufe und Fehler.
import posthog from 'posthog-js'

export function initAnalytics() {
  const token = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN
  if (!token) {
    // Im Entwicklungsmodus laut melden, online bleibt es still
    if (import.meta.env.DEV) console.error('VITE_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once VITE_POSTHOG_PROJECT_TOKEN is configured')
    return
  }
  // Nicht in der lokalen Vorschau senden
  if (import.meta.env.DEV) return
  posthog.init(token, {
    api_host: import.meta.env.VITE_POSTHOG_HOST || 'https://eu.i.posthog.com',
    defaults: '2026-08-30',
    persistence: 'memory',
    person_profiles: 'identified_only',
    autocapture: false,
    disable_session_recording: true,
    disable_surveys: true,
    capture_exceptions: true,
  })
}
