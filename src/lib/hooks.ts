import { useLiveQuery } from 'dexie-react-hooks'
import { db, DEFAULT_SETTINGS } from '../db/db'
import type { Item, Settings } from '../types'

// useLiveQuery: die Komponente aktualisiert sich automatisch, wenn sich die Datenbank ändert.

export function useActiveItems(): Item[] | undefined {
  return useLiveQuery(() => db.items.where('status').equals('aktiv').sortBy('expiryDate'), [])
}

export function useAllItems(): Item[] {
  return useLiveQuery(() => db.items.toArray(), []) ?? []
}

export function useSettings(): Settings | undefined {
  return useLiveQuery(async () => (await db.settings.get('app')) ?? DEFAULT_SETTINGS, [])
}

export function useShopping() {
  return useLiveQuery(() => db.shopping.toArray(), []) ?? []
}
