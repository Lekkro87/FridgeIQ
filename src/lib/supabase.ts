import { createClient } from '@supabase/supabase-js'

// Verbindung zu Supabase (nur für den gemeinsamen WG-Vorrat).
// Adresse und „Publishable Key“ kommen aus Umgebungsvariablen (.env.local bzw. Vercel).
// Der Publishable Key darf öffentlich sein: Wer was sehen darf, regeln die
// Zugriffsregeln in der Datenbank (supabase/wg-setup.sql).
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** null, wenn Supabase (noch) nicht eingerichtet ist – dann läuft die App wie bisher nur lokal */
export const supabase = url && key ? createClient(url, key) : null
