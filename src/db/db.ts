import Dexie, { type EntityTable } from 'dexie'
import { newId } from '../lib/id'
import type { CachedProduct, DiaryEntry, Item, Member, OutboxOp, PlanEntry, ReceiptRecord, Recipe, Settings, ShoppingEntry } from '../types'

// Lokale Datenbank im Browser (IndexedDB). Die App liest immer von hier.
// In einer WG wird sie zusätzlich mit Supabase abgeglichen (siehe lib/sync.ts).
export const db = new Dexie('fridgeiq') as Dexie & {
  items: EntityTable<Item, 'id'>
  shopping: EntityTable<ShoppingEntry, 'id'>
  products: EntityTable<CachedProduct, 'barcode'>
  diary: EntityTable<DiaryEntry, 'id'>
  settings: EntityTable<Settings, 'id'>
  outbox: EntityTable<OutboxOp, 'seq'>
  members: EntityTable<Member, 'id'>
  recipes: EntityTable<Recipe, 'id'>
  receipts: EntityTable<ReceiptRecord, 'id'>
  mealplan: EntityTable<PlanEntry, 'id'>
}

// Nur die Felder, nach denen gesucht/sortiert wird, stehen hier als Index.
db.version(1).stores({
  items: '++id, status, expiryDate, location, closedAt',
  shopping: '++id, category',
  products: 'barcode',
  diary: '++id, date',
  settings: 'id',
})

// Version 2: eindeutige IDs für den WG-Abgleich, Warteschlange und Mitbewohner
db.version(2).stores({
  items: '++id, status, expiryDate, location, closedAt, &uid',
  shopping: '++id, category, &uid',
  outbox: '++seq',
  members: 'id',
}).upgrade(async (tx) => {
  await tx.table('items').toCollection().modify((i: Item) => { i.uid ??= newId() })
  await tx.table('shopping').toCollection().modify((s: ShoppingEntry) => { s.uid ??= newId() })
})

// Version 3: eigene (importierte) Rezepte. Die eingebauten stehen in data/recipes.json.
db.version(3).stores({
  recipes: 'id, createdAt',
})

// Version 4: Verlauf der eingelesenen Rechnungen (nur auf diesem Gerät, startet leer)
db.version(4).stores({
  receipts: '++id, hash, createdAt',
})

// Version 5: Wochenplan (nur auf diesem Gerät, startet leer)
db.version(5).stores({
  mealplan: 'id, date',
})

// Jeder neue Eintrag bekommt automatisch eine eindeutige ID
db.items.hook('creating', (_key, obj) => { obj.uid ??= newId() })
db.shopping.hook('creating', (_key, obj) => { obj.uid ??= newId() })

export const DEFAULT_SETTINGS: Settings = {
  id: 'app',
  name: '',
  household: 'allein',
  onboardingDone: false,
}

/** Teilt man mit anderen (Familie oder WG), nicht nur mit den eigenen Geräten? */
export const isShared = (s?: Pick<Settings, 'householdId' | 'solo'>) => !!s?.householdId && !s.solo
/** In einer WG? Nur dort gibt es Besitzer pro Produkt und geteilte Rezepte. */
export const isInWg = (s?: Pick<Settings, 'householdId' | 'solo' | 'family'>) => isShared(s) && !s?.family

export async function getSettings(): Promise<Settings> {
  return (await db.settings.get('app')) ?? DEFAULT_SETTINGS
}

export async function saveSettings(patch: Partial<Settings>) {
  const current = await getSettings()
  await db.settings.put({ ...current, ...patch, id: 'app' })
}

/** Bittet den Browser, die Daten nicht automatisch zu löschen (wichtig auf iOS). */
export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist()
    }
  } catch {
    /* nicht unterstützt – egal */
  }
}
