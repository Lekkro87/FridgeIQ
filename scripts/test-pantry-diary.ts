// Tests für die Verbindung Vorrat ↔ Kalorien-Tagebuch (ohne Test-Bibliothek).
// Aufruf: node scripts/test-pantry-diary.ts
import assert from 'node:assert/strict'
import { makeEntry } from '../src/lib/diary.ts'
import { foodFromItem, planStock, stockAmountFor } from '../src/lib/pantryDiary.ts'
import type { Item } from '../src/types.ts'

const item = (patch: Partial<Item>): Item => ({
  uid: 'u1', name: 'Hühnerbrust', emoji: '🍗', category: 'fleisch', quantity: 500, unit: 'g',
  location: 'kuehlschrank', expiryDate: '2026-12-20', addedAt: '2026-12-15T10:00:00Z', price: 6, status: 'aktiv',
  ...patch,
})

// Beispiel des Nutzers: 500 g Hühnerbrust, 150 g gegessen → 350 g übrig, Nährwerte wie frisch (USDA)
const huhn = item({})
const food = foodFromItem(huhn)!
assert.equal(food.stockUid, 'u1')
assert.equal(food.source, 'frisch')
assert.equal(food.base, 'g')
const entry = makeEntry(food, 150, 'g', 'mittag', '2026-12-16')
assert.equal(entry.kcal, Math.round(food.per100.kcal * 1.5))
const want = stockAmountFor(huhn.unit, entry)
assert.equal(want, 150)
assert.deepEqual(planStock(huhn, undefined, want), { quantity: 350, unit: 'g', taken: 150, close: false, reopen: false, closed: false })

// Vorrat in kg: 150 g = 0,15 kg
assert.equal(stockAmountFor('kg', entry), 0.15)
assert.deepEqual(planStock(item({ quantity: 0.5, unit: 'kg' }), undefined, 0.15)?.quantity, 0.35)

// Nie unter 0: mehr gegessen als da ist → 0, als verbraucht markieren, nur das Vorhandene merken
assert.deepEqual(planStock(item({ quantity: 100 }), undefined, 150), { quantity: 0, unit: 'g', taken: 100, close: true, reopen: false, closed: true })

// Ändern: alte Menge zurückbuchen, neue abziehen (350 g übrig, vorher 150 g, jetzt 200 g → 300 g)
const link = { uid: 'u1', taken: 150, unit: 'g' }
assert.equal(planStock(item({ quantity: 350 }), link, 200)?.quantity, 300)
// Einheit wurde inzwischen auf kg umgestellt: Rückbuchung trotzdem richtig
assert.equal(planStock(item({ quantity: 0.35, unit: 'kg' }), link, 0.2)?.quantity, 0.3)
// Löschen bzw. Abziehen abgewählt: alles zurück
assert.equal(planStock(item({ quantity: 350 }), link, undefined)?.quantity, 500)

// Durch das Tagebuch verbraucht, Eintrag gelöscht → wieder in den Vorrat
const closed = { uid: 'u1', taken: 100, unit: 'g', closed: true }
assert.deepEqual(planStock(item({ quantity: 0, status: 'verbraucht' }), closed, undefined), { quantity: 100, unit: 'g', taken: 0, close: false, reopen: true, closed: false })
// … Menge geändert, ist immer noch alles: bleibt verbraucht
assert.deepEqual(planStock(item({ quantity: 0, status: 'verbraucht' }), closed, 120), { quantity: 0, unit: 'g', taken: 100, close: false, reopen: false, closed: true })
// Von Hand verbraucht oder weggeworfen: nicht anfassen
assert.equal(planStock(item({ quantity: 0, status: 'verbraucht' }), link, undefined), undefined)
assert.equal(planStock(item({ status: 'weggeworfen' }), undefined, 100), undefined)

// Stück: Äpfel im Vorrat in Stk, Stückgewicht 180 g (Richtwert)
const aepfel = item({ name: 'Äpfel', emoji: '🍎', category: 'obst', quantity: 6, unit: 'Stk' })
const apfelFood = foodFromItem(aepfel)!
assert.deepEqual(apfelFood.piece, { label: 'Stk', grams: 180 })
assert.equal(stockAmountFor('Stk', makeEntry(apfelFood, 2, 'portion', 'snack', '2026-12-16')), 2)
assert.equal(stockAmountFor('Stk', makeEntry(apfelFood, 90, 'g', 'snack', '2026-12-16')), 0.5)

// Unsicher → nichts abziehen: Brot in Stk (ganzer Laib) vs. Scheiben, Kräuter in Bund, g gegen ml
const brot = foodFromItem(item({ name: 'Brot', emoji: '🍞', category: 'brot', quantity: 1, unit: 'Stk' }))!
assert.equal(stockAmountFor('Stk', makeEntry(brot, 2, 'portion', 'abend', '2026-12-16')), undefined)
assert.equal(stockAmountFor('Bund', entry), undefined)
assert.equal(stockAmountFor('ml', entry), undefined)

// Packung: gescanntes Produkt in Pkg mit Packungsgröße 400 g
const nudeln = item({ name: 'Fusilli', barcode: '9001', unit: 'Pkg', quantity: 2, nutrition: { kcal: 359, protein: 12, carbs: 71, fat: 2 }, nutritionSource: 'Open Food Facts' })
const nudelFood = foodFromItem(nudeln, '400 g')!
assert.equal(nudelFood.source, 'produkt')
assert.deepEqual(nudelFood.piece, { label: 'Packung', grams: 400 })
assert.equal(stockAmountFor('Pkg', makeEntry(nudelFood, 100, 'g', 'mittag', '2026-12-16')), 0.25)
// Ohne bekannte Packungsgröße: kein Abziehen möglich
assert.equal(stockAmountFor('Pkg', makeEntry(foodFromItem(nudeln)!, 100, 'g', 'mittag', '2026-12-16')), undefined)

// Milch in l: Nährwerte pro 100 ml, 250 ml = 0,25 l
const milch = foodFromItem(item({ name: 'Milch', emoji: '🥛', category: 'milch', quantity: 1, unit: 'l' }))!
assert.equal(milch.base, 'ml')
assert.equal(stockAmountFor('l', makeEntry(milch, 250, 'ml', 'fruehstueck', '2026-12-16')), 0.25)

// Keine Nährwerte (unbekanntes Produkt ohne Werte, oder Barcode ohne Werte): nichts erfinden
assert.equal(foodFromItem(item({ name: 'Hummus' })), undefined)
assert.equal(foodFromItem(item({ name: 'Hühnerbrust', barcode: '123' })), undefined)
// Nährwerte von der Rechnung (USDA, frisches Lebensmittel) gelten als „frisch“
assert.equal(foodFromItem(item({ nutrition: { kcal: 112 }, nutritionSource: 'USDA FoodData Central' }))?.source, 'frisch')

console.log('Alle Tests für Vorrat ↔ Tagebuch bestanden ✔')
