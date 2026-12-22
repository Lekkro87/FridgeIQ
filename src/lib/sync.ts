import type { PostgrestError, RealtimeChannel } from '@supabase/supabase-js'
import { db, getSettings, saveSettings } from '../db/db'
import type { Item, Member, Recipe, Settings, ShoppingEntry } from '../types'
import { mixUid } from './familyId'
import { newId } from './id'
import { supabase } from './supabase'

// WG-Abgleich mit Supabase.
// Die App liest und schreibt immer zuerst lokal (Dexie). In einer WG passiert zusätzlich:
//  1. Hochladen: Jede Änderung landet in der Warteschlange „outbox“ und wird hochgeladen,
//     sobald Internet da ist (auch wenn man zwischendurch offline war).
//  2. Herunterladen: Beim Start, beim Zurückkehren in die App und live (Realtime)
//     kommen die Änderungen der Mitbewohner in die lokale Datenbank.
// Gelöscht wird in Supabase nicht wirklich, sondern mit deleted = true markiert.
// Eigene Rezepte werden genauso geteilt (Tabelle recipes, siehe supabase/wg-rezepte.sql).
// Auch ohne WG hat jedes Konto einen privaten Haushalt (solo, siehe supabase/mehrere-geraete.sql):
// Er läuft über denselben Abgleich, so sieht man auf allen eigenen Geräten dieselben Daten.

type Table = 'items' | 'shopping'
interface RemoteRow { id: string; data: Record<string, unknown>; deleted: boolean }
interface HouseholdInfo {
  household_id: string; name: string; invite_code: string; member_id: string
  solo?: boolean; member_name?: string; family?: boolean
}

const localTable = (t: Table) => db.table<Item | ShoppingEntry, number>(t)

// Eigene Rezepte heißen lokal „eigen-<uuid>“, in Supabase nur „<uuid>“
export const recipeUid = (id: string) => id.replace(/^eigen-/, '')
const recipeKey = (uid: string) => `eigen-${uid}`
// In der Familie bekommt jede Person eigene Server-IDs (siehe familyId.ts). Hin und zurück gleich.
const serverRecipeId = (uid: string, s: Settings) => (s.family && s.memberId ? mixUid(uid, s.memberId) : uid)

// ---------- Hochladen ----------

let flushing: Promise<void> | null = null
let flushAgain = false

/** Warteschlange im Hintergrund hochladen */
export function requestFlush() {
  void flush()
}

async function flush(): Promise<void> {
  if (flushing) {
    flushAgain = true
    return flushing
  }
  flushing = (async () => {
    try {
      await flushOnce()
    } finally {
      flushing = null
    }
    if (flushAgain) {
      flushAgain = false
      await flush()
    }
  })()
  return flushing
}

/** Netzwerk- oder Anmeldeproblem → später nochmal versuchen. Andere Fehler sind dauerhaft. */
const isTemporary = (e: PostgrestError) => !e.code || /^(PGRST3|08|5)/.test(e.code)

async function flushOnce() {
  if (!supabase || !navigator.onLine) return
  const s = await getSettings()
  if (!s.householdId) return
  for (;;) {
    const ops = await db.outbox.orderBy('seq').limit(100).toArray()
    if (!ops.length) return
    for (const table of ['items', 'shopping'] as const) {
      const uids = [...new Set(ops.filter((o) => o.table === table).map((o) => o.uid))]
      if (!uids.length) continue
      // Immer den aktuellen lokalen Stand hochladen; fehlt der Eintrag, wurde er gelöscht
      const locals = await localTable(table).where('uid').anyOf(uids).toArray()
      const byUid = new Map(locals.map((l) => [l.uid, l]))
      const rows = uids.map((uid) => {
        const local = byUid.get(uid)
        if (!local) return { id: uid, household_id: s.householdId, data: {}, deleted: true }
        const { id: _localId, ...data } = local
        return { id: uid, household_id: s.householdId, data, deleted: false }
      })
      const { error } = await supabase.from(table).upsert(rows)
      if (error) {
        if (isTemporary(error)) return
        console.warn('WG-Abgleich: Änderung konnte nicht gespeichert werden', error)
      }
    }
    const recipeUids = [...new Set(ops.filter((o) => o.table === 'recipes').map((o) => o.uid))]
    if (recipeUids.length) {
      const locals = await db.recipes.bulkGet(recipeUids.map(recipeKey))
      const rows = recipeUids.map((uid, n) => {
        const local = locals[n]
        const id = serverRecipeId(uid, s)
        if (!local) return { id, household_id: s.householdId, data: {}, deleted: true }
        const { id: _key, ...data } = local
        return { id, household_id: s.householdId, data, deleted: false }
      })
      // Eine Rezept-ID gilt pro WG (Schlüssel aus WG + ID)
      const { error } = await supabase.from('recipes').upsert(rows, { onConflict: 'household_id,id' })
      if (error) {
        if (isTemporary(error)) return
        console.warn('WG-Abgleich: Rezept konnte nicht gespeichert werden', error)
        // Tabelle fehlt noch (wg-rezepte.sql nicht ausgeführt): später erneut teilen
        if (error.code === 'PGRST205' || error.code === '42P01') {
          await db.recipes.where('id').anyOf(recipeUids.map(recipeKey)).modify((r) => { delete r.createdBy })
        }
      }
    }
    await db.outbox.bulkDelete(ops.map((o) => o.seq!))
  }
}

// ---------- Herunterladen ----------

async function fetchAll(table: Table | 'recipes', householdId: string): Promise<RemoteRow[]> {
  const rows: RemoteRow[] = []
  // Supabase liefert höchstens 1000 Zeilen auf einmal → seitenweise laden
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase!.from(table).select('id, data, deleted')
      .eq('household_id', householdId).order('id').range(from, from + 999)
    if (error) throw error
    rows.push(...(data as RemoteRow[]))
    if (data.length < 1000) return rows
  }
}

/**
 * Zeilen aus Supabase in die lokale Datenbank übernehmen.
 * complete = true: Das ist der ganze WG-Bestand, lokal Fehlendes wird entfernt.
 */
async function applyRows(table: Table, rows: RemoteRow[], complete: boolean) {
  const t = localTable(table)
  // Eigene, noch nicht hochgeladene Änderungen haben Vorrang
  const pending = new Set((await db.outbox.toArray()).filter((o) => o.table === table).map((o) => o.uid))
  await db.transaction('rw', t, async () => {
    const locals = await t.toArray()
    const byUid = new Map(locals.map((l) => [l.uid, l]))
    const seen = new Set<string>()
    for (const r of rows) {
      seen.add(r.id)
      if (pending.has(r.id)) continue
      const local = byUid.get(r.id)
      if (r.deleted) {
        if (local) await t.delete(local.id!)
        continue
      }
      const next = { ...r.data, uid: r.id } as Item | ShoppingEntry
      if ('imageUrl' in next) next.imageUrl = safeImage(next.imageUrl)
      if (local) next.id = local.id
      else delete next.id
      await t.put(next)
    }
    if (complete) {
      const gone = locals.filter((l) => l.uid && !seen.has(l.uid) && !pending.has(l.uid)).map((l) => l.id!)
      await t.bulkDelete(gone)
    }
  })
}

/** Bild-Adressen aus der WG nur mit https übernehmen (sonst lädt das Handy Bilder von beliebigen Adressen) */
const safeImage = (u: unknown) => (typeof u === 'string' && /^https:\/\//i.test(u) ? u : undefined)

/** Wie applyRows, für eigene Rezepte (lokaler Schlüssel „eigen-<uuid>“) */
async function applyRecipes(remote: RemoteRow[], complete: boolean) {
  const s = await getSettings()
  const rows = remote.map((r) => ({ ...r, id: serverRecipeId(r.id, s) }))
  const pending = new Set((await db.outbox.toArray()).filter((o) => o.table === 'recipes').map((o) => o.uid))
  await db.transaction('rw', db.recipes, async () => {
    const seen = new Set<string>()
    for (const r of rows) {
      seen.add(r.id)
      if (pending.has(r.id)) continue
      if (r.deleted) await db.recipes.delete(recipeKey(r.id))
      else {
        const recipe = { ...(r.data as unknown as Recipe), id: recipeKey(r.id), own: true }
        recipe.imageUrl = safeImage(recipe.imageUrl)
        await db.recipes.put(recipe)
      }
    }
    if (complete) {
      const keys = await db.recipes.toCollection().primaryKeys()
      await db.recipes.bulkDelete(keys.filter((k) => !seen.has(recipeUid(k)) && !pending.has(recipeUid(k))))
    }
  })
}

/** Rezepte, die noch nie geteilt wurden (gespeichert vor dem WG-Teilen), jetzt teilen */
async function shareUnsharedRecipes(memberId: string) {
  await db.transaction('rw', db.recipes, db.outbox, async () => {
    const unshared = await db.recipes.filter((r) => !r.createdBy).toArray()
    if (!unshared.length) return
    for (const r of unshared) await db.recipes.update(r.id, { createdBy: memberId })
    await db.outbox.bulkAdd(unshared.map((r) => ({ table: 'recipes' as const, uid: recipeUid(r.id) })))
  })
}

async function refreshMembers(householdId: string): Promise<Member[]> {
  const { data, error } = await supabase!.from('members').select('id, name, created_at')
    .eq('household_id', householdId).order('created_at')
  if (error) throw error
  const members: Member[] = data.map((m) => ({ id: m.id, name: m.name, joinedAt: m.created_at }))
  await db.transaction('rw', db.members, async () => {
    await db.members.clear()
    await db.members.bulkPut(members)
  })
  return members
}

/** Kompletten WG-Stand holen (vorher eigene Änderungen hochladen) */
export async function pull(skipCheck = false) {
  if (!supabase || !navigator.onLine) return
  // Gehört dieses Gerät noch zum richtigen Haushalt des Kontos? (sonst wurde schon umgestellt)
  if (!skipCheck && (await syncAccountHousehold())) return
  const s = await getSettings()
  if (!s.householdId) return
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return
  try {
    await flush()
    // Im privaten Haushalt gibt es keine Mitbewohner
    if (!s.solo) {
      const members = await refreshMembers(s.householdId)
      // Nicht mehr Mitglied (z. B. WG aufgelöst): lokal aus der WG austreten
      if (!members.some((m) => m.id === s.memberId)) {
        await disconnectLocal()
        return void syncAccountHousehold()
      }
    }
    const { data: hh } = await supabase.from('households').select('name, invite_code').eq('id', s.householdId).single()
    if (hh && !s.solo && (hh.name !== s.householdName || hh.invite_code !== s.inviteCode)) {
      await saveSettings({ householdName: hh.name, inviteCode: hh.invite_code })
    }
    const [items, shopping, recipes] = await Promise.all([
      fetchAll('items', s.householdId), fetchAll('shopping', s.householdId),
      // Fehlt die Rezept-Tabelle noch (wg-rezepte.sql nicht ausgeführt), klappt der Rest trotzdem
      fetchAll('recipes', s.householdId).catch((e) => { console.warn('WG-Rezepte nicht geladen', e); return null }),
    ])
    await applyRows('items', items, true)
    await applyRows('shopping', shopping, true)
    if (recipes) {
      // Erst vormerken, sonst würden sie beim Abgleich als „gelöscht“ entfernt
      if (s.memberId) await shareUnsharedRecipes(s.memberId)
      await applyRecipes(recipes, true)
      requestFlush()
    }
  } catch (e) {
    console.warn('WG-Abgleich fehlgeschlagen, nächster Versuch später', e)
  }
}

// ---------- Live-Abgleich (Realtime) ----------

let channel: RealtimeChannel | null = null

function subscribe(householdId: string) {
  if (!supabase) return
  if (channel) void supabase.removeChannel(channel)
  const filter = `household_id=eq.${householdId}`
  const apply = (table: Table) => (p: { new: object }) => {
    if ('id' in p.new) void applyRows(table, [p.new as RemoteRow], false)
  }
  channel = supabase
    .channel(`wg-${householdId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'items', filter }, apply('items'))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'shopping', filter }, apply('shopping'))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'recipes', filter }, (p) => {
      if ('id' in p.new) void applyRecipes([p.new as RemoteRow], false)
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'members', filter }, async () => {
      if (!(await getSettings()).solo) void refreshMembers(householdId).catch(() => {})
    })
    // Austritte meldet Supabase nicht gefiltert (nur mit der ID): prüfen, ob es jemand aus unserer WG war
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'members' }, async (p) => {
      const id = (p.old as { id?: string }).id
      if (id && (await db.members.get(id))) void refreshMembers(householdId).catch(() => {})
    })
    // Nach dem (Neu-)Verbinden dauert es kurz, bis Änderungen live gemeldet werden: einmal nachholen
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') setTimeout(() => void pull(), 2000)
    })
}

/** Live-Abgleich beenden (beim Abmelden) */
export function stopSync() {
  if (channel && supabase) void supabase.removeChannel(channel)
  channel = null
}

let listening = false

/** Beim App-Start aufrufen: verbindet sich mit der WG, falls man in einer ist */
export async function startSync() {
  if (!supabase) return
  const s = await getSettings()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return
  // Noch kein Haushalt auf diesem Gerät: pull() holt den des Kontos bzw. legt einen privaten an
  if (s.householdId) subscribe(s.householdId)
  void pull()
  if (listening) return
  listening = true
  // Nach Funkloch oder wenn die App wieder geöffnet wird: nachholen
  window.addEventListener('online', () => void pull())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void pull()
  })
}

// ---------- WG gründen, beitreten, verlassen ----------

/** Anmelden ohne E-Mail (anonymes Konto), falls noch nicht angemeldet */
async function ensureSession() {
  if (!supabase) throw new Error('Der WG-Modus ist noch nicht eingerichtet.')
  const { data } = await supabase.auth.getSession()
  if (data.session) return
  const { error } = await supabase.auth.signInAnonymously()
  if (error) throw new Error('Anmeldung fehlgeschlagen. Bist du online?')
}

/** Einladungscode ohne Bindestriche/Leerzeichen, in Großbuchstaben */
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '')

/** Zum Anzeigen: ABCD-EFGH-JKLM */
export const formatCode = (code: string) => normalizeCode(code).match(/.{1,4}/g)?.join('-') ?? ''

export const CODE_LENGTH = 12

function friendly(e: PostgrestError): string {
  if (e.message.includes('Zu viele Versuche')) return 'Zu viele falsche Codes. Bitte in einer Stunde nochmal versuchen.'
  if (e.message.includes('Familie ist voll')) return 'Diese Familie ist schon voll (höchstens 6 Personen).'
  if (e.code === 'PGRST202') return 'Die Familie ist noch nicht eingerichtet.'
  if (!e.code) return 'Keine Verbindung. Bist du online?'
  return 'Das hat nicht geklappt. Bitte später nochmal versuchen.'
}

export async function createHousehold(name: string, memberName: string) {
  await ensureSession()
  const { data, error } = await supabase!.rpc('create_household', { p_name: name, p_member_name: memberName })
  if (error) throw new Error(friendly(error))
  await connect(data as HouseholdInfo, memberName)
}

export async function createFamily(name: string, memberName: string) {
  await ensureSession()
  const { data, error } = await supabase!.rpc('create_family', { p_name: name, p_member_name: memberName })
  if (error) throw new Error(friendly(error))
  await connect(data as HouseholdInfo, memberName)
}

/** true = es war der Code einer Familie */
export async function joinHousehold(code: string, memberName: string) {
  await ensureSession()
  const { data, error } = await supabase!.rpc('join_household', { p_code: normalizeCode(code), p_member_name: memberName })
  if (error) throw new Error(friendly(error))
  if (!data) throw new Error('Diesen Einladungscode gibt es nicht.')
  const info = data as HouseholdInfo
  await connect(info, memberName)
  return !!info.family
}

/**
 * Haushalt des Kontos auf diesem Gerät übernehmen (falls nötig). Gibt es noch keinen, legt der
 * Server einen privaten an. true = es wurde umgestellt (und dabei schon abgeglichen).
 */
let adopting: Promise<boolean> | null = null
function syncAccountHousehold(): Promise<boolean> {
  adopting ??= (async () => {
    try {
      const { data: { session } } = await supabase!.auth.getSession()
      // Alte Gast-Konten (WG-Version ohne E-Mail) behalten ihre WG wie bisher
      if (!session || session.user.is_anonymous) return false
      const s = await getSettings()
      const { data, error } = await supabase!.rpc('ensure_household', { p_member_name: s.name.trim() || 'Ich' })
      if (error) {
        console.warn('Haushalt des Kontos nicht geholt (supabase/mehrere-geraete.sql ausgeführt?)', error)
        return false
      }
      const info = data as HouseholdInfo
      if (info.household_id === s.householdId) {
        if (!!info.solo !== !!s.solo || !!info.family !== !!s.family) await saveSettings({ solo: !!info.solo, family: !!info.family })
        return false
      }
      // War dieses Gerät im privaten Haushalt, steht alles schon im neuen (das andere Gerät hat es
      // hochgeladen): lokal nur ersetzen, sonst gäbe es alles doppelt
      await connect(info, info.member_name ?? s.name, !!s.solo)
      return true
    } catch (e) {
      console.warn('Haushalt des Kontos nicht übernommen', e)
      return false
    } finally {
      adopting = null
    }
  })()
  return adopting
}

/** Alles Abgeglichene lokal entfernen (Vorrat, Liste, eigene Rezepte, Warteschlange) */
async function clearSynced({ keepRecipes = false } = {}) {
  await db.transaction('rw', [db.items, db.shopping, db.recipes, db.outbox, db.members], async () => {
    await Promise.all([db.items.clear(), db.shopping.clear(), keepRecipes ? null : db.recipes.clear(), db.outbox.clear(), db.members.clear()])
  })
}

/** Anderes Konto angemeldet: Daten des vorherigen Kontos vom Gerät nehmen */
export async function resetForOtherAccount() {
  stopSync()
  await clearSynced()
  await saveSettings({ householdId: undefined, householdName: undefined, inviteCode: undefined, memberId: undefined, solo: false, family: false })
}

/**
 * Nach dem Gründen/Beitreten/Übernehmen: eigene Daten in den Haushalt hochladen und abgleichen.
 * replace = true: lokale Daten nur ersetzen (sie stehen schon auf dem Server).
 */
async function connect(info: HouseholdInfo, memberName: string, replace = false) {
  const before = await getSettings()
  const sameHousehold = before.householdId === info.household_id
  const solo = !!info.solo

  if (replace && !sameHousehold) {
    // In die Familie: eigene Rezepte sind persönlich, die auf diesem Gerät bleiben
    await clearSynced({ keepRecipes: !!info.family })
  } else {
    if (before.householdId && !sameHousehold) await disconnectLocal()
    if (!sameHousehold) {
      // Dein bisheriger Vorrat und deine Liste kommen mit. Neue IDs, damit nichts mit
      // einer früheren WG kollidiert. In der WG gehört, was noch niemandem gehört, dir.
      await db.transaction('rw', [db.items, db.shopping, db.recipes, db.outbox], async () => {
        await db.outbox.clear()
        await db.items.toCollection().modify((i) => {
          i.uid = newId()
          if (!solo && !info.family && i.ownerId === undefined) i.ownerId = info.member_id
        })
        await db.shopping.toCollection().modify((e) => { e.uid = newId() })
        // Deine eigenen Rezepte teilst du mit der WG
        if (!solo) await db.recipes.toCollection().modify((r) => { r.createdBy ??= info.member_id })
        const items = await db.items.toArray()
        const shopping = await db.shopping.toArray()
        const recipes = await db.recipes.toArray()
        await db.outbox.bulkAdd([
          ...items.map((i) => ({ table: 'items' as const, uid: i.uid! })),
          ...shopping.map((e) => ({ table: 'shopping' as const, uid: e.uid! })),
          ...recipes.map((r) => ({ table: 'recipes' as const, uid: recipeUid(r.id) })),
        ])
      })
    }
  }
  await saveSettings({
    householdId: info.household_id, householdName: info.name, inviteCode: info.invite_code,
    // Im privaten Haushalt keine Mitglieder-Rolle: kein Besitzer pro Produkt, Name bleibt dein Profilname
    memberId: solo ? undefined : info.member_id, solo, family: !!info.family,
    ...(solo ? {} : { name: memberName, household: info.family ? 'familie' as const : 'wg' as const }),
  })
  await startSync()
  await pull(true)
}

/** Lokal aus der WG austreten: eigene und gemeinsame Sachen und deine Rezepte behältst du */
async function disconnectLocal() {
  const s = await getSettings()
  if (channel && supabase) {
    void supabase.removeChannel(channel)
    channel = null
  }
  await db.transaction('rw', [db.items, db.recipes, db.outbox, db.members], async () => {
    await db.outbox.clear()
    await db.members.clear()
    await db.items.filter((i) => !!i.ownerId && i.ownerId !== s.memberId).delete()
    await db.items.toCollection().modify((i) => {
      delete i.ownerId
      delete i.closedBy
    })
    await db.recipes.filter((r) => !!r.createdBy && r.createdBy !== s.memberId).delete()
    await db.recipes.toCollection().modify((r) => { delete r.createdBy })
  })
  await saveSettings({ householdId: undefined, householdName: undefined, inviteCode: undefined, memberId: undefined, solo: false, family: false })
}

/** adopt = false: danach keinen neuen privaten Haushalt anlegen (beim Löschen aller Daten) */
export async function leaveHousehold({ adopt = true } = {}) {
  if (!supabase || !navigator.onLine) throw new Error('Dafür brauchst du Internet.')
  await flush()
  const { error } = await supabase.rpc('leave_household')
  if (error) throw new Error(friendly(error))
  await disconnectLocal()
  // Deine Daten bleiben auf dem Gerät und wandern in deinen privaten Haushalt
  if (adopt) await syncAccountHousehold()
}
