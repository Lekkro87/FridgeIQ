// Tests für „Gekocht!“: nur die Rezeptmenge vom Vorrat abziehen (ohne Test-Bibliothek).
// Aufruf: node scripts/test-recipe-stock.ts
import assert from 'node:assert/strict'
import { planStock } from '../src/lib/pantryDiary.ts'
import { cookUses, parseRecipeAmount, recipeStockAmount } from '../src/lib/recipeStock.ts'
import type { Item } from '../src/types.ts'

let nextId = 1
const item = (patch: Partial<Item>): Item => ({
  id: nextId++, uid: `u${nextId}`, name: 'Eier', emoji: '🥚', category: 'eier', quantity: 6, unit: 'Stk',
  location: 'kuehlschrank', expiryDate: '2026-12-28', addedAt: '2026-12-15T10:00:00Z', price: 3, status: 'aktiv',
  ...patch,
})

// Mengenangaben lesen
assert.deepEqual(parseRecipeAmount('200 g'), { quantity: 200, unit: 'g' })
assert.deepEqual(parseRecipeAmount('1,5 kg'), { quantity: 1.5, unit: 'kg' })
assert.deepEqual(parseRecipeAmount('3 Stk'), { quantity: 3, unit: 'Stk' })
assert.deepEqual(parseRecipeAmount('½ Stk'), { quantity: 0.5, unit: 'Stk' })
assert.deepEqual(parseRecipeAmount('1 ½ Stk'), { quantity: 1.5, unit: 'Stk' })
assert.deepEqual(parseRecipeAmount('1/2 Stk'), { quantity: 0.5, unit: 'Stk' })
assert.deepEqual(parseRecipeAmount('2–3 Stk'), { quantity: 2, unit: 'Stk' })
assert.deepEqual(parseRecipeAmount('4'), { quantity: 4, unit: 'Stk' })
assert.deepEqual(parseRecipeAmount('1 kleine Dose'), { quantity: 1, unit: 'Dose' })
assert.deepEqual(parseRecipeAmount('2 Dosen'), { quantity: 2, unit: 'Dose' })
assert.deepEqual(parseRecipeAmount('200 g / 1 Pkg'), { quantity: 200, unit: 'g' })
assert.equal(parseRecipeAmount('nach Geschmack'), undefined)
assert.equal(parseRecipeAmount('2 Zehen'), undefined)
assert.equal(parseRecipeAmount('1 EL'), undefined)
assert.equal(parseRecipeAmount('je 100 g'), undefined)

// Beispiel des Nutzers: Rezept mit 3 Eiern, 6 im Vorrat → 3 übrig (nicht alle weg)
const eier = item({})
const [use] = cookUses([{ ing: { name: 'Eier', amount: '3 Stk', match: 'ei' }, item: eier }], 1)
assert.equal(use.take, 3)
assert.deepEqual(planStock(eier, undefined, use.take), { quantity: 3, unit: 'Stk', taken: 3, close: false, reopen: false, closed: false })
// Doppelte Portionen → 6 Eier → aufgebraucht und als verbraucht markiert
assert.equal(cookUses([{ ing: { name: 'Eier', amount: '3 Stk', match: 'ei' }, item: eier }], 2)[0].take, 6)
assert.equal(planStock(eier, undefined, 6)?.close, true)

// g ↔ kg, ml ↔ l
assert.equal(recipeStockAmount(item({ name: 'Nudeln', unit: 'kg' }), '400 g', 1), 0.4)
assert.equal(recipeStockAmount(item({ name: 'Milch', unit: 'l' }), '250 ml', 1), 0.25)
// Halbe Portionen
assert.equal(recipeStockAmount(item({ name: 'Nudeln', unit: 'g' }), '400 g', 0.5), 200)
// g gegen ml geht nicht
assert.equal(recipeStockAmount(item({ name: 'Sahne', unit: 'g' }), '200 ml', 1), undefined)

// Stück ↔ Gramm über das Stückgewicht frischer Lebensmittel (Tomate ≈ 120 g)
assert.equal(recipeStockAmount(item({ name: 'Tomaten', unit: 'g' }), '2 Stk', 1), 240)
assert.equal(recipeStockAmount(item({ name: 'Tomaten', unit: 'Stk' }), '240 g', 1), 2)
// Ohne bekanntes Stückgewicht nichts erfinden
assert.equal(recipeStockAmount(item({ name: 'Irgendwas', unit: 'g' }), '2 Stk', 1), undefined)
assert.equal(recipeStockAmount(item({ name: 'Irgendwas', unit: 'Stk' }), '200 g', 1), undefined)

// Packung: über die Packungsgröße (400 g Packung, 200 g gebraucht → ½ Packung)
assert.equal(recipeStockAmount(item({ name: 'Spaghetti', unit: 'Pkg', barcode: '123' }), '200 g', 1, '400 g'), 0.5)
assert.equal(recipeStockAmount(item({ name: 'Spaghetti', unit: 'Pkg', barcode: '123' }), '200 g', 1), undefined)
// Dose im Vorrat als Stk oder Pkg
assert.equal(recipeStockAmount(item({ name: 'Kichererbsen', unit: 'Stk' }), '1 Dose', 1), 1)
assert.equal(recipeStockAmount(item({ name: 'Mozzarella', unit: 'Pkg' }), '1 Kugel', 1), 1)
// Bund ↔ Bund, aber Handvoll ↔ Bund nicht
assert.equal(recipeStockAmount(item({ name: 'Petersilie', unit: 'Bund' }), '1 Bund', 1), 1)
assert.equal(recipeStockAmount(item({ name: 'Basilikum', unit: 'Bund' }), '1 Handvoll', 1), undefined)

// Mehrere Zutaten auf dasselbe Produkt werden zusammengezählt, „nach Geschmack“ zählt nicht
const tomaten = item({ name: 'Tomaten', unit: 'Stk', quantity: 5 })
const both = cookUses([
  { ing: { name: 'Tomaten', amount: '2 Stk', match: 'tomate' }, item: tomaten },
  { ing: { name: 'Tomaten zum Garnieren', amount: '1 Stk', match: 'tomate' }, item: tomaten },
  { ing: { name: 'Tomaten extra', amount: 'nach Geschmack', match: 'tomate' }, item: tomaten },
], 1)
assert.equal(both.length, 1)
assert.equal(both[0].take, 3)

// Unbekannte Einheit → Menge unbekannt (nichts abziehen, Nutzer entscheidet)
const knoblauch = item({ name: 'Knoblauch', unit: 'Stk', quantity: 1 })
assert.equal(cookUses([{ ing: { name: 'Knoblauch', amount: '2 Zehen', match: 'knoblauch' }, item: knoblauch }], 1)[0].take, undefined)
// Nur „nach Geschmack“ → ebenfalls unbekannt
assert.equal(cookUses([{ ing: { name: 'Parmesan', amount: 'nach Geschmack', match: 'parmesan' }, item: item({ name: 'Parmesan', unit: 'g' }) }], 1)[0].take, undefined)
// Zutaten ohne Produkt im Vorrat tauchen nicht auf
assert.equal(cookUses([{ ing: { name: 'Mehl', amount: '200 g', match: 'mehl' } }], 1).length, 0)

console.log('Alle Tests für „Gekocht!“ bestanden ✔')
