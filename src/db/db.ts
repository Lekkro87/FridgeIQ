import Dexie, { type EntityTable } from 'dexie'
import type { CachedProduct, DiaryEntry, Item, Settings, ShoppingEntry } from '../types'

// Lokale Datenbank im Browser (IndexedDB). Alles bleibt auf dem Gerät.
export const db = new Dexie('fridgeiq') as Dexie & {
  items: EntityTable<Item, 'id'>
  shopping: EntityTable<ShoppingEntry, 'id'>
  products: EntityTable<CachedProduct, 'barcode'>
  diary: EntityTable<DiaryEntry, 'id'>
  settings: EntityTable<Settings, 'id'>
}

// Nur die Felder, nach denen gesucht/sortiert wird, stehen hier als Index.
db.version(1).stores({
  items: '++id, status, expiryDate, location, closedAt',
  shopping: '++id, category',
  products: 'barcode',
  diary: '++id, date',
  settings: 'id',
})

export const DEFAULT_SETTINGS: Settings = {
  id: 'app',
  name: '',
  household: 'allein',
  onboardingDone: false,
}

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
