import type { AuthError, Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { DEFAULT_SETTINGS, db, getSettings, saveSettings } from '../db/db'
import type { Profile, Settings } from '../types'
import { billing, billingEnabled } from './billing'
import { createMyProfile, rememberPendingAvatar, syncCommunityProfile, type ProfileInput } from './community'
import { resetForOtherAccount, startSync, stopSync } from './sync'
import { openedRecoveryLink, supabase } from './supabase'

// Konto mit E-Mail und Passwort (Supabase Auth). Es werden keine Mails verschickt, wenn in
// Supabase „Confirm email“ ausgeschaltet ist (siehe docs/anmeldung-einrichten.md).
// Wer noch als Gast angemeldet ist (anonym, aus der WG-Version), bekommt E-Mail und Passwort
// an das bestehende Konto gehängt. So bleibt die WG-Mitgliedschaft erhalten.
// Ohne Supabase (keine Umgebungsvariablen) gibt es keine Anmeldung und die App läuft lokal.

// 'recovery' = jemand hat den Link „Passwort zurücksetzen“ aus der Mail geöffnet und muss ein neues Passwort setzen
export type AuthStatus = 'loading' | 'signedOut' | 'signedIn' | 'recovery'

export const accountsEnabled = !!supabase

let sequence = 0
let recovering = openedRecoveryLink

/** Anmeldestatus. Nach dem Anmelden wird einmal das Profil aus dem Konto geladen. */
export function useAuthStatus(): AuthStatus {
  const [status, setStatus] = useState<AuthStatus>(!supabase ? 'signedIn' : recovering ? 'recovery' : 'loading')
  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        recovering = true
        sequence++ // ältere, noch laufende Anmelde-Prüfungen verwerfen
        setStatus('recovery')
        return
      }
      if (event === 'SIGNED_OUT') recovering = false
      if (recovering) return // bis das neue Passwort gesetzt ist, nicht in die App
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
  let s = await getSettings()
  // Anderes Konto als zuletzt auf diesem Gerät: Vorrat und Liste des alten Kontos entfernen,
  // sonst würden sie ins neue Konto hochgeladen (sie liegen im alten Konto auf dem Server)
  if (s.accountUserId && s.accountUserId !== user.id) {
    await resetForOtherAccount()
    await resetPersonalSettings()
    s = await getSettings()
  }
  if (s.accountUserId !== user.id) await loadProfile(user.id, user.email, s)
  else {
    if (s.accountEmail !== user.email) await saveSettings({ accountEmail: user.email })
    if (s.profileDone && !s.profileSynced) void uploadProfile()
  }
  // Benutzername und Profilbild der Community (bei älteren Konten fehlt der Name noch)
  await syncCommunityProfile(user.id, user.email).catch((e) => console.warn('Community-Profil nicht geladen', e))
  void startSync()
  return 'signedIn'
}

/**
 * Persönliche Angaben des vorherigen Kontos entfernen (Name, Antworten der Startfragen, Körperdaten, Abo,
 * Tagebuch, Wochenplan, Rechnungsverlauf),
 * damit ein neues Konto auf demselben Gerät nichts davon vorausgefüllt sieht.
 */
async function resetPersonalSettings() {
  // Nur auf dem Gerät gespeichert, gehört also dem alten Konto: Tagebuch, Wochenplan, Rechnungsverlauf
  await Promise.all([db.diary.clear(), db.mealplan.clear(), db.receipts.clear()])
  await saveSettings({
    name: DEFAULT_SETTINGS.name, household: DEFAULT_SETTINGS.household, goal: undefined,
    profile: undefined, profileDone: false, profileSynced: false, onboardingDone: false,
    plan: undefined, planPeriod: undefined, subscription: undefined, tourPending: false,
    username: undefined, avatar: undefined, avatarPath: undefined, communityMissing: false,
  })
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

/** Mindestlänge für Passwörter (Supabase selbst verlangt mindestens 6) */
export const MIN_PASSWORD = 8

function requireSupabase() {
  if (!supabase) throw new Error('Die Anmeldung ist nicht eingerichtet.')
  if (!navigator.onLine) throw new Error('Keine Verbindung. Bist du online?')
  return supabase
}

/**
 * Neues Konto mit E-Mail und Passwort. Gast-Konten (alte WG-Version) bekommen E-Mail und
 * Passwort dazu, damit die WG-Mitgliedschaft bleibt.
 * 'confirm' heißt: Supabase verlangt noch eine Bestätigung per E-Mail („Confirm email“ ist an).
 */
export async function signUp(email: string, password: string, community?: ProfileInput): Promise<'signedIn' | 'confirm'> {
  const sb = requireSupabase()
  const { data: { session } } = await sb.auth.getSession()
  if (session?.user.is_anonymous) {
    const linked = await sb.auth.updateUser({ email })
    if (linked.error) throw new Error(friendly(linked.error))
    if (linked.data.user?.email !== email) return 'confirm'
    const { error } = await sb.auth.updateUser({ password })
    if (error) throw new Error(friendly(error))
    await sb.auth.refreshSession() // damit das Konto nicht mehr als Gast gilt
    if (community) await createMyProfile(community).catch((e) => console.warn('Community-Profil nicht angelegt', e))
    return 'signedIn'
  }
  // Benutzername und Bild gehen mit: Der Server legt das Profil gleich an und reserviert den Namen
  const preset = community && community.avatar !== 'upload' ? community.avatar : 'preset:1'
  // Eigenes Bild kann erst hochgeladen werden, wenn man angemeldet ist: bis dahin auf dem Gerät merken
  if (community?.avatar === 'upload' && community.avatarBlob) await rememberPendingAvatar(email, community.avatarBlob)
  const { data, error } = await sb.auth.signUp({
    email, password, options: community ? { data: { username: community.username, avatar: preset } } : undefined,
  })
  if (error) throw new Error(friendly(error))
  return data.session ? 'signedIn' : 'confirm'
}

/** Mit bestehendem Konto anmelden. Klappt es, meldet useAuthStatus „signedIn“. */
export async function signIn(email: string, password: string) {
  const sb = requireSupabase()
  const { error } = await sb.auth.signInWithPassword({ email, password })
  if (error) throw new Error(friendly(error))
}

/** Passwort ändern: erst das alte prüfen (erneut anmelden), dann das neue setzen. */
export async function changePassword(email: string, current: string, next: string) {
  const sb = requireSupabase()
  const check = await sb.auth.signInWithPassword({ email, password: current })
  if (check.error) throw new Error(check.error.code === 'invalid_credentials' ? 'Das aktuelle Passwort stimmt nicht.' : friendly(check.error))
  const { error } = await sb.auth.updateUser({ password: next })
  if (error) throw new Error(friendly(error))
  // Alle anderen Geräte abmelden (z. B. falls jemand das alte Passwort kannte)
  await sb.auth.signOut({ scope: 'others' })
}

// Öffentliche Adresse der App. Andere Vercel-Adressen des Projekts (z. B. fridgeiq-fridge-iq.vercel.app)
// sind durch eine Vercel-Anmeldung geschützt, der Mail-Link muss also immer hierher zeigen.
const PUBLIC_URL = 'https://fridgeiq-inky.vercel.app'
/** Öffentliche Adresse der App (für Links zum Teilen und in Mails) */
export const appBaseUrl = () => (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? location.origin : PUBLIC_URL)

/** Mail mit Link zum Zurücksetzen schicken. Aus Datenschutz-Gründen sagt die App nie, ob es das Konto gibt. */
export async function requestPasswordReset(email: string) {
  const sb = requireSupabase()
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: appBaseUrl() })
  if (error) throw new Error(friendly(error))
}

/** Nach dem Link aus der Mail: neues Passwort setzen, andere Geräte abmelden, dann in die App. */
export async function finishPasswordReset(next: string) {
  const sb = requireSupabase()
  const { data: { session } } = await sb.auth.getSession()
  if (!session) throw new Error('Der Link ist abgelaufen oder wurde schon benutzt. Tippe auf „Abbrechen“ und fordere einen neuen an.')
  const { error } = await sb.auth.updateUser({ password: next })
  if (error) throw new Error(error.code === 'same_password' ? 'Das neue Passwort muss anders sein als das alte.' : friendly(error))
  await sb.auth.signOut({ scope: 'others' })
  recovering = false
  await sb.auth.refreshSession() // löst die normale Anmelde-Prüfung aus, danach geht es in die App
}

/** Zurücksetzen abbrechen: wieder abmelden und zur Anmeldung */
export async function cancelPasswordReset() {
  recovering = false
  await supabase?.auth.signOut({ scope: 'local' })
  window.location.replace('/') // Seite neu laden, damit die Adresse des Mail-Links weg ist
}

/**
 * Konto endgültig löschen: Passwort prüfen, eigene Dateien (Avatar, Videos, Fotos) entfernen, dann Konto
 * samt Daten auf dem Server per `delete_my_account()` (supabase/konto-loeschen.sql). Danach wird das Gerät geleert.
 */
export async function deleteAccount(email: string, password: string) {
  const sb = requireSupabase()
  const check = await sb.auth.signInWithPassword({ email, password })
  if (check.error) throw new Error(check.error.code === 'invalid_credentials' ? 'Das Passwort stimmt nicht.' : friendly(check.error))
  const uid = check.data.user.id
  // Zuerst das Abo bei Stripe beenden, sonst liefe es ohne Konto weiter
  if (billingEnabled) await billing('cancel')
  // Dateien liegen in Ordnern namens <user_id>/ (bester Versuch, Fehler hier stoppen das Löschen nicht)
  for (const bucket of ['avatars', 'community-videos', 'community-images']) {
    const { data } = await sb.storage.from(bucket).list(uid, { limit: 1000 })
    if (data?.length) await sb.storage.from(bucket).remove(data.map((f) => `${uid}/${f.name}`))
  }
  const { error } = await sb.rpc('delete_my_account')
  if (error) {
    throw new Error(error.code === 'PGRST202' ? 'Konto löschen ist noch nicht eingerichtet (supabase/konto-loeschen.sql).' : 'Das Konto konnte nicht gelöscht werden. Bitte später nochmal versuchen.')
  }
  stopSync()
  await resetForOtherAccount()
  await resetPersonalSettings()
  await saveSettings({ accountUserId: undefined, accountEmail: undefined })
  await sb.auth.signOut({ scope: 'local' })
}

export async function signOut() {
  stopSync()
  await supabase?.auth.signOut({ scope: 'local' })
}

const isRateLimit = (e: AuthError) => e.status === 429 || /rate_limit/.test(e.code ?? '')

function friendly(e: AuthError): string {
  const code = e.code ?? ''
  if (code === 'invalid_credentials') return 'E-Mail oder Passwort stimmt nicht.'
  if (code === 'user_already_exists' || code === 'email_exists') return 'Für diese E-Mail gibt es schon ein Konto. Melde dich an.'
  if (code === 'weak_password') return `Das Passwort ist zu schwach. Nimm mindestens ${MIN_PASSWORD} Zeichen.`
  if (code === 'email_not_confirmed') return 'Bestätige zuerst deine E-Mail-Adresse über den Link in der Mail.'
  if (code === 'signup_disabled') return 'Neue Konten sind gerade nicht möglich.'
  if (code === 'email_address_not_authorized' || code === 'over_email_send_rate_limit') {
    return 'Das Konto konnte nicht angelegt werden, weil die Bestätigungs-Mail nicht verschickt werden kann.'
  }
  if (isRateLimit(e)) return 'Zu viele Versuche. Bitte warte kurz und versuch es dann nochmal.'
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'Diese E-Mail-Adresse ist ungültig.'
  if (!e.status) return 'Keine Verbindung. Bist du online?'
  return 'Das hat nicht geklappt. Bitte später nochmal versuchen.'
}
