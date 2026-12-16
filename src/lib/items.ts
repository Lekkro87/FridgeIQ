import { db, getSettings } from '../db/db'
import type { Item } from '../types'
import { daysUntil, startOfWeekISO, todayISO } from './date'
import { convert, mergeAmount } from './stock'
import { deleteItems, insertItems, updateItem } from './store'

// Aktionen rund ums Inventar

export async function addItem(item: Omit<Item, 'id' | 'addedAt' | 'status'>) {
  await insertItems([{ boughtAt: todayISO(), ...item, addedAt: new Date().toISOString(), status: 'aktiv' }])
}

/**
 * Nachgekaufte Menge zum vorhandenen Produkt dazuzählen (500 g + 1 kg = 1500 g).
 * Es bleibt das frühere Ablaufdatum. Gibt false zurück, wenn es nicht passt
 * (Produkt nicht mehr da, anderer Lagerort, Einheit nicht umrechenbar), dann als neue Zeile speichern.
 */
export async function addToExisting(id: number, add: Pick<Item, 'quantity' | 'unit' | 'expiryDate' | 'location'> & { boughtAt?: string; price?: number | null }) {
  const existing = await db.items.get(id)
  if (!existing || existing.status !== 'aktiv' || existing.location !== add.location) return false
  if (convert(add.quantity, add.unit, existing.unit) === undefined) return false
  await updateItem(id, {
    ...mergeAmount(existing, add),
    boughtAt: add.boughtAt ?? todayISO(),
    price: +(existing.price + (add.price ?? 0)).toFixed(2),
  })
  return true
}

/** Falsch eingetragen: ganz löschen (zählt nicht als weggeworfen). Gibt den Eintrag zum Rückgängigmachen zurück. */
export async function deleteItem(id: number) {
  const item = await db.items.get(id)
  await deleteItems([id])
  return item
}

/** Gelöschten Eintrag wiederherstellen (gleiche ID, damit es in der WG wieder auftaucht) */
export async function restoreItem(item: Item) {
  const { id: _id, ...rest } = item
  await insertItems([rest])
}

/** Verbraucht – zählt als „gerettet“, wenn es vor/am Ablaufdatum passiert. In der WG merken wir, wer. */
export async function markConsumed(id: number) {
  const { memberId } = await getSettings()
  await updateItem(id, { status: 'verbraucht', closedAt: new Date().toISOString(), closedBy: memberId })
}

/** Weggeworfen */
export async function markDiscarded(id: number) {
  const { memberId } = await getSettings()
  await updateItem(id, { status: 'weggeworfen', closedAt: new Date().toISOString(), closedBy: memberId })
}

export async function undoClose(id: number) {
  await updateItem(id, { status: 'aktiv', closedAt: undefined, closedBy: undefined })
}

export function isRescued(item: Item): boolean {
  if (item.status !== 'verbraucht' || !item.closedAt) return false
  return item.closedAt.slice(0, 10) <= item.expiryDate
}

/** Aktive Produkte, sortiert nach Ablaufdatum */
export function sortByExpiry(items: Item[]): Item[] {
  return [...items].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
}

export function weekStats(all: Item[]) {
  const weekStart = startOfWeekISO()
  const thisWeek = all.filter((i) => i.closedAt && i.closedAt.slice(0, 10) >= weekStart)
  const rescued = thisWeek.filter(isRescued)
  const wasted = thisWeek.filter((i) => i.status === 'weggeworfen')
  return {
    rescuedCount: rescued.length,
    rescuedValue: rescued.reduce((s, i) => s + (i.price || 0), 0),
    wastedCount: wasted.length,
  }
}

export function urgentItems(active: Item[], withinDays = 3): Item[] {
  return sortByExpiry(active).filter((i) => daysUntil(i.expiryDate) <= withinDays)
}

export function isOverdueOrToday(item: Item) {
  return item.expiryDate <= todayISO()
}
