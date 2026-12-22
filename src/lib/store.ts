import { db, getSettings } from '../db/db'
import type { DiaryEntry, Item, PlanEntry, Recipe, ShoppingEntry } from '../types'
import { newId } from './id'
import { recipeUid, requestFlush } from './sync'

// Alle Änderungen an Vorrat, Einkaufsliste und eigenen Rezepten laufen über diese Funktionen.
// Sie speichern lokal und merken die Änderung für den WG-Abgleich vor.

type Table = 'items' | 'shopping' | 'recipes'

/** Änderungen für den Upload vormerken (nur wenn man in einer WG ist) */
async function queue(table: Table, uids: (string | undefined)[]) {
  const s = await getSettings()
  if (!s.householdId) return
  const ops = uids.filter((u): u is string => !!u).map((uid) => ({ table, uid }))
  if (!ops.length) return
  await db.outbox.bulkAdd(ops)
  requestFlush()
}

/** Alles neu hochladen (z. B. nach Beispieldaten oder Backup-Import) */
export async function queueAll() {
  await queue('items', (await db.items.toArray()).map((i) => i.uid))
  await queue('shopping', (await db.shopping.toArray()).map((e) => e.uid))
  await queue('recipes', (await db.recipes.toCollection().primaryKeys()).map(recipeUid))
}

// ---------- Vorrat ----------

export async function insertItems(items: Omit<Item, 'id'>[]) {
  const s = await getSettings()
  // In der WG gehört Neues standardmäßig dir, in der Familie gibt es keinen Besitzer
  const rows = items.map((i) => ({ ...i, uid: i.uid ?? newId(), ownerId: i.ownerId !== undefined ? i.ownerId : s.family ? undefined : s.memberId }))
  await db.items.bulkAdd(rows)
  await queue('items', rows.map((r) => r.uid))
}

export async function updateItem(id: number, patch: Partial<Item>) {
  await db.items.update(id, patch)
  await queue('items', [(await db.items.get(id))?.uid])
}

/** Einträge ganz löschen (in der WG als gelöscht markiert) */
export async function deleteItems(ids: number[]) {
  const rows = await db.items.bulkGet(ids)
  await db.items.bulkDelete(ids)
  await queue('items', rows.map((r) => r?.uid))
}

// ---------- Einkaufsliste ----------

export async function insertShopping(entries: Omit<ShoppingEntry, 'id'>[]) {
  const rows = entries.map((e) => ({ ...e, uid: e.uid ?? newId() }))
  await db.shopping.bulkAdd(rows)
  await queue('shopping', rows.map((r) => r.uid))
}

export async function updateShopping(id: number, patch: Partial<ShoppingEntry>) {
  await db.shopping.update(id, patch)
  await queue('shopping', [(await db.shopping.get(id))?.uid])
}

export async function deleteShopping(ids: number[]) {
  const rows = await db.shopping.bulkGet(ids)
  await db.shopping.bulkDelete(ids)
  await queue('shopping', rows.map((r) => r?.uid))
}

// ---------- Eigene Rezepte ----------

/** Neues oder bearbeitetes Rezept speichern (in der WG für alle sichtbar) */
export async function saveRecipe(recipe: Recipe) {
  const s = await getSettings()
  const row = { ...recipe, createdBy: recipe.createdBy ?? s.memberId }
  await db.recipes.put(row)
  await queue('recipes', [recipeUid(row.id)])
}

export async function deleteRecipe(id: string) {
  await db.recipes.delete(id)
  await queue('recipes', [recipeUid(id)])
}

// ---- Kalorien-Tagebuch: nur auf diesem Gerät (persönlich, wird nicht mit der WG geteilt) ----

export async function addDiaryEntry(entry: DiaryEntry) {
  return db.diary.add(entry)
}

export async function updateDiaryEntry(entry: DiaryEntry & { id: number }) {
  await db.diary.put(entry)
}

export async function deleteDiaryEntry(id: number) {
  await db.diary.delete(id)
}

// ---- Wochenplan: nur auf diesem Gerät ----

/** Plan ersetzen: alles Alte löschen (auch vergangene Tage), neue Gerichte speichern */
export async function savePlan(entries: PlanEntry[]) {
  await db.transaction('rw', db.mealplan, async () => {
    await db.mealplan.clear()
    await db.mealplan.bulkPut(entries)
  })
}

export async function setPlanEntry(entry: PlanEntry) {
  await db.mealplan.put(entry)
}

export async function removePlanEntry(id: string) {
  await db.mealplan.delete(id)
}
