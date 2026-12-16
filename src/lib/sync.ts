import type { PostgrestError, RealtimeChannel } from '@supabase/supabase-js'
import { db, getSettings, saveSettings } from '../db/db'
import type { Item, Member, Recipe, ShoppingEntry } from '../types'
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

type Table = 'items' | 'shopping'
interface RemoteRow { id: string; data: Record<string, unknown>; deleted: boolean }
interface HouseholdInfo { household_id: string; name: string; invite_code: string; member_id: string }

const localTable = (t: Table) => db.table<Item | ShoppingEntry, number>(t)

// Eigene Rezepte heißen lokal „eigen-<uuid>“, in Supabase nur „<uuid>“
export const recipeUid = (id: string) => id.replace(/^eigen-/, '')
const recipeKey = (uid: string) => `eigen-${uid}`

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
        if (!local) return { id: uid, household_id: s.householdId, data: {}, deleted: true }
        const { id: _key, ...data } = local
        return { id: uid, household_id: s.householdId, data, deleted: false }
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

/** Wie applyRows, für eigene Rezepte (lokaler Schlüssel „eigen-<uuid>“) */
async function applyRecipes(rows: RemoteRow[], complete: boolean) {
  const pending = new Set((await db.outbox.toArray()).filter((o) => o.table === 'recipes').map((o) => o.uid))
  await db.transaction('rw', db.recipes, async () => {
    const seen = new Set<string>()
    for (const r of rows) {
      seen.add(r.id)
      if (pending.has(r.id)) continue
      if (r.deleted) await db.recipes.delete(recipeKey(r.id))
      else await db.recipes.put({ ...(r.data as unknown as Recipe), id: recipeKey(r.id), own: true })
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
export async function pull() {
  if (!supabase || !navigator.onLine) return
  const s = await getSettings()
  if (!s.householdId) return
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return
  try {
    await flush()
    const members = await refreshMembers(s.householdId)
    // Nicht mehr Mitglied (z. B. WG aufgelöst): lokal aus der WG austreten
    if (!members.some((m) => m.id === s.memberId)) return disconnectLocal()
    const { data: hh } = await supabase.from('households').select('name, invite_code').eq('id', s.householdId).single()
    if (hh && (hh.name !== s.householdName || hh.invite_code !== s.inviteCode)) {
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
    .on('postgres_changes', { event: '*', schema: 'public', table: 'members', filter }, () => void refreshMembers(householdId).catch(() => {}))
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
  if (!s.householdId) return
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return
  subscribe(s.householdId)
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
  if (!e.code) return 'Keine Verbindung. Bist du online?'
  return 'Das hat nicht geklappt. Bitte später nochmal versuchen.'
}

export async function createHousehold(name: string, memberName: string) {
  await ensureSession()
  const { data, error } = await supabase!.rpc('create_household', { p_name: name, p_member_name: memberName })
  if (error) throw new Error(friendly(error))
  await connect(data as HouseholdInfo, memberName)
}

export async function joinHousehold(code: string, memberName: string) {
  await ensureSession()
  const { data, error } = await supabase!.rpc('join_household', { p_code: normalizeCode(code), p_member_name: memberName })
  if (error) throw new Error(friendly(error))
  if (!data) throw new Error('Diesen Einladungscode gibt es nicht.')
  await connect(data as HouseholdInfo, memberName)
}

/** Nach dem Gründen/Beitreten: eigene Daten in die WG hochladen und abgleichen */
async function connect(info: HouseholdInfo, memberName: string) {
  const before = await getSettings()
  const sameHousehold = before.householdId === info.household_id
  if (before.householdId && !sameHousehold) await disconnectLocal()

  if (!sameHousehold) {
    // Dein bisheriger Vorrat und deine Liste kommen mit. Neue IDs, damit nichts mit
    // einer früheren WG kollidiert. Was noch niemandem gehört, gehört dir.
    await db.transaction('rw', [db.items, db.shopping, db.recipes, db.outbox], async () => {
      await db.outbox.clear()
      await db.items.toCollection().modify((i) => {
        i.uid = newId()
        if (i.ownerId === undefined) i.ownerId = info.member_id
      })
      await db.shopping.toCollection().modify((e) => { e.uid = newId() })
      // Deine eigenen Rezepte teilst du mit der WG
      await db.recipes.toCollection().modify((r) => { r.createdBy ??= info.member_id })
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
  await saveSettings({
    householdId: info.household_id, householdName: info.name, inviteCode: info.invite_code,
    memberId: info.member_id, name: memberName, household: 'wg',
  })
  await startSync()
  await pull()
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
  await saveSettings({ householdId: undefined, householdName: undefined, inviteCode: undefined, memberId: undefined })
}

export async function leaveHousehold() {
  if (!supabase || !navigator.onLine) throw new Error('Zum Verlassen der WG brauchst du Internet.')
  await flush()
  const { error } = await supabase.rpc('leave_household')
  if (error) throw new Error(friendly(error))
  await disconnectLocal()
}
