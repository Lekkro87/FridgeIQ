import { getSettings } from '../db/db'
import type { Item } from '../types'
import { daysUntil, startOfWeekISO, todayISO } from './date'
import { insertItems, updateItem } from './store'

// Aktionen rund ums Inventar

export async function addItem(item: Omit<Item, 'id' | 'addedAt' | 'status'>) {
  await insertItems([{ ...item, addedAt: new Date().toISOString(), status: 'aktiv' }])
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
