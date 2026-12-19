import { createClient } from '@supabase/supabase-js'

// Verbindung zu Supabase (nur für den gemeinsamen WG-Vorrat).
// Adresse und „Publishable Key“ kommen aus Umgebungsvariablen (.env.local bzw. Vercel).
// Der Publishable Key darf öffentlich sein: Wer was sehen darf, regeln die
// Zugriffsregeln in der Datenbank (supabase/wg-setup.sql).
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** null, wenn Supabase (noch) nicht eingerichtet ist – dann läuft die App wie bisher nur lokal */
// Wurde die Seite über den Link aus der „Passwort vergessen“-Mail geöffnet? Das merken wir uns
// gleich beim Laden, bevor Supabase die Adresse verarbeitet und aufräumt.
const urlParts = typeof location === 'undefined' ? '' : location.hash + location.search
export const openedRecoveryLink = /type=recovery/.test(urlParts)
/** Fehler aus einem Mail-Link, z. B. „otp_expired“ (Link abgelaufen oder schon benutzt) */
export const linkErrorCode = /error_code=([a-z_]+)/.exec(urlParts)?.[1] ?? null

export const supabase = url && key ? createClient(url, key) : null
