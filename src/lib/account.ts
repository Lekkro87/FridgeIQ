import type { AuthError, Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { getSettings, saveSettings } from '../db/db'
import type { Profile, Settings } from '../types'
import { startSync, stopSync } from './sync'
import { supabase } from './supabase'

// Konto mit E-Mail-Anmeldung, ohne Passwort.
// Supabase schickt eine E-Mail mit Link und (wenn die E-Mail-Vorlage {{ .Token }} enthält)
// einem Code. Code eingeben oder Link antippen: beides meldet an.
// Wer noch als Gast angemeldet ist (anonym, aus der WG-Version), bekommt die E-Mail an das
// bestehende Konto gehängt. So bleibt die WG-Mitgliedschaft erhalten.
// Ohne Supabase (keine Umgebungsvariablen) gibt es keine Anmeldung und die App läuft lokal.

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn'
/** 'email' = normale Anmeldung, 'email_change' = Gast-Konto bekommt eine E-Mail */
export type CodeType = 'email' | 'email_change'

export const accountsEnabled = !!supabase

/** Hier merkt sich der Anmeldebildschirm die gerade verschickte E-Mail */
export const PENDING_LOGIN_KEY = 'fridgeiq-login'

let sequence = 0

/** Anmeldestatus. Nach dem Anmelden wird einmal das Profil aus dem Konto geladen. */
export function useAuthStatus(): AuthStatus {
  const [status, setStatus] = useState<AuthStatus>(supabase ? 'loading' : 'signedIn')
  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      // Supabase empfiehlt, hier drin keine weiteren Supabase-Aufrufe abzuwarten: darum setTimeout
      const mine = ++sequence
      setTimeout(() => {
        void handleSession(session).then((s) => { if (mine === sequence) setStatus(s) })
      }, 0)
    })
    return () => subscription.unsubscribe()
  }, [])
  return status
}

async function handleSession(session: Session | null): Promise<AuthStatus> {
  const user = session?.user
  if (!user || user.is_anonymous || !user.email) return 'signedOut'
  localStorage.removeItem(PENDING_LOGIN_KEY) // z. B. per Link statt Code angemeldet
  const s = await getSettings()
  if (s.accountUserId !== user.id) await loadProfile(user.id, user.email, s)
  else {
    if (s.accountEmail !== user.email) await saveSettings({ accountEmail: user.email })
    if (s.profileDone && !s.profileSynced) void uploadProfile()
  }
  void startSync()
  return 'signedIn'
}

/** Erste Anmeldung auf diesem Gerät: Profil aus dem Konto holen (falls es schon eins gibt) */
async function loadProfile(userId: string, email: string, s: Settings) {
  const { data, error } = await supabase!.from('profiles').select('data').eq('user_id', userId).maybeSingle()
  if (error) console.warn('Profil nicht geladen', error) // z. B. supabase/profil.sql noch nicht ausgeführt
  const remote = data?.data as { name?: string; profile?: Profile } | undefined
  if (remote?.profile) {
    await saveSettings({
      accountUserId: userId, accountEmail: email, name: remote.name || s.name, profile: remote.profile,
      profileDone: true, profileSynced: true, onboardingDone: true,
    })
  } else {
    // Neues Konto: Startfragen zeigen (schon Vorhandenes wird dort vorausgefüllt)
    await saveSettings({ accountUserId: userId, accountEmail: email, profileDone: false, profileSynced: false })
  }
}

/** Profil lokal speichern und ins Konto hochladen (klappt das nicht, beim nächsten Start nochmal) */
export async function saveProfile(patch: Partial<Settings>) {
  await saveSettings({ ...patch, profileSynced: false })
  void uploadProfile()
}

async function uploadProfile() {
  if (!supabase) return
  const s = await getSettings()
  if (!s.accountUserId || !s.profile) return
  const data = { name: s.name, profile: s.profile }
  const { error } = await supabase.from('profiles').upsert({ user_id: s.accountUserId, data })
  if (error) return console.warn('Profil nicht gespeichert, nächster Versuch beim Start', error)
  // Nur als gespeichert markieren, wenn sich inzwischen nichts geändert hat
  const now = await getSettings()
  if (JSON.stringify({ name: now.name, profile: now.profile }) === JSON.stringify(data)) {
    await saveSettings({ profileSynced: true })
  }
}

export const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)

/** E-Mail mit Code und Link schicken */
export async function sendCode(email: string): Promise<CodeType> {
  if (!supabase) throw new Error('Die Anmeldung ist nicht eingerichtet.')
  if (!navigator.onLine) throw new Error('Keine Verbindung. Bist du online?')
  // Der Link in der E-Mail führt zurück auf diese Seite (z. B. auch auf eine Einladung)
  const emailRedirectTo = location.origin + location.pathname
  const { data: { session } } = await supabase.auth.getSession()
  if (session?.user.is_anonymous) {
    const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo })
    if (!error) return 'email_change'
    // Gibt es schon ein Konto mit dieser Adresse, normal anmelden (die WG muss man dann neu beitreten)
    if (isRateLimit(error)) throw new Error(friendly(error))
  }
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo } })
  if (error) throw new Error(friendly(error))
  return 'email'
}

/** Code aus der E-Mail prüfen. Klappt es, meldet useAuthStatus „signedIn“. */
export async function verifyCode(email: string, code: string, type: CodeType) {
  if (!supabase) return
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type })
  if (error) throw new Error(friendly(error))
}

export async function signOut() {
  stopSync()
  await supabase?.auth.signOut({ scope: 'local' })
}

const isRateLimit = (e: AuthError) => e.status === 429 || /rate_limit/.test(e.code ?? '')

function friendly(e: AuthError): string {
  const code = e.code ?? ''
  if (code === 'over_email_send_rate_limit') return 'Gerade wurden zu viele E-Mails verschickt. Bitte versuch es später nochmal.'
  if (isRateLimit(e)) return 'Bitte warte kurz und versuch es dann nochmal.'
  if (code === 'email_address_not_authorized') return 'An diese Adresse können wir im Moment noch keine E-Mails schicken.'
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'Diese E-Mail-Adresse ist ungültig.'
  if (code === 'otp_expired' || code === 'otp_disabled') return 'Der Code ist falsch oder abgelaufen.'
  if (!e.status) return 'Keine Verbindung. Bist du online?'
  return 'Das hat nicht geklappt. Bitte später nochmal versuchen.'
}
