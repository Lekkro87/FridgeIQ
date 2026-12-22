import { refreshPlan } from '../lib/billing'
import { queueAll } from '../lib/store'
import { leaveHousehold } from '../lib/sync'
import { db, getSettings } from './db'

// Backup: alle Tabellen als JSON-Datei herunterladen bzw. wieder einlesen.

export async function exportBackup() {
  const data = {
    app: 'FridgeIQ',
    version: 1,
    exportedAt: new Date().toISOString(),
    items: await db.items.toArray(),
    shopping: await db.shopping.toArray(),
    products: await db.products.toArray(),
    diary: await db.diary.toArray(),
    recipes: await db.recipes.toArray(),
    receipts: await db.receipts.toArray(),
    mealplan: await db.mealplan.toArray(),
    settings: await db.settings.toArray(),
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `fridgeiq-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function importBackup(file: File) {
  const data = JSON.parse(await file.text())
  if (data?.app !== 'FridgeIQ') throw new Error('Das ist keine FridgeIQ-Backup-Datei.')
  await db.transaction('rw', [db.items, db.shopping, db.products, db.diary, db.recipes, db.receipts, db.mealplan, db.settings], async () => {
    await Promise.all([db.items.clear(), db.shopping.clear(), db.products.clear(), db.diary.clear(), db.recipes.clear(), db.receipts.clear(), db.mealplan.clear(), db.settings.clear()])
    await db.items.bulkAdd(data.items ?? [])
    await db.shopping.bulkAdd(data.shopping ?? [])
    await db.products.bulkPut(data.products ?? [])
    await db.diary.bulkAdd(data.diary ?? [])
    await db.recipes.bulkPut(data.recipes ?? [])
    await db.receipts.bulkAdd(data.receipts ?? [])
    await db.mealplan.bulkPut(data.mealplan ?? [])
    await db.settings.bulkPut(data.settings ?? [])
  })
  // In einer WG: importierte Daten auch hochladen
  await queueAll()
  // Das Abo kommt nie aus der Datei, sondern immer vom Server
  await refreshPlan()
}

export async function deleteAllData() {
  // Erst aus der WG bzw. dem privaten Haushalt austreten (sonst kommen die Daten beim nächsten Abgleich zurück)
  const s = await getSettings()
  if (s.householdId) {
    try {
      await leaveHousehold({ adopt: false })
    } catch (e) {
      // Ohne Internet bliebe der Vorrat im Konto erhalten und käme zurück
      if (s.solo) throw e
    }
  }
  await Promise.all([db.items.clear(), db.shopping.clear(), db.products.clear(), db.diary.clear(), db.settings.clear(),
    db.outbox.clear(), db.members.clear(), db.recipes.clear(), db.receipts.clear(), db.mealplan.clear()])
}
