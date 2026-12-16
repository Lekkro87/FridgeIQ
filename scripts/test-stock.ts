// Tests für die Rechenregeln des digitalen Vorrats (ohne Test-Bibliothek).
// Aufruf: node scripts/test-stock.ts
import assert from 'node:assert/strict'
import { toReviewLines } from '../src/lib/receiptParse.ts'
import { convert, findSame, mergeAmount, mergeByDefault, packageAmount, receiptBoughtAt } from '../src/lib/stock.ts'
import type { ScannedReceipt } from '../src/types.ts'

// Einheiten umrechnen: nur g ↔ kg und ml ↔ l
assert.equal(convert(500, 'g', 'kg'), 0.5)
assert.equal(convert(1.5, 'l', 'ml'), 1500)
assert.equal(convert(2, 'Stk', 'Stk'), 2)
assert.equal(convert(500, 'g', 'ml'), undefined)
assert.equal(convert(1, 'Stk', 'g'), undefined)

// Packungsgröße von Open Food Facts
assert.deepEqual(packageAmount('500 g'), { quantity: 500, unit: 'g' })
assert.deepEqual(packageAmount('1,5 l'), { quantity: 1.5, unit: 'l' })
assert.deepEqual(packageAmount('4 x 125 g'), { quantity: 500, unit: 'g' })
assert.deepEqual(packageAmount('33 cl'), { quantity: 330, unit: 'ml' })
assert.equal(packageAmount('6 Stück'), undefined)
assert.equal(packageAmount(undefined), undefined)

// Gleiches Produkt im Vorrat: gleicher Ort, passende Einheit, das früher ablaufende zuerst
const stock = [
  { id: 1, name: 'Spaghetti', quantity: 500, unit: 'g', location: 'vorrat' as const, expiryDate: '2027-06-01' },
  { id: 2, name: 'Spaghetti', quantity: 1, unit: 'kg', location: 'vorrat' as const, expiryDate: '2027-03-01' },
  { id: 3, name: 'Milch', quantity: 1, unit: 'l', location: 'kuehlschrank' as const, expiryDate: '2026-12-20' },
  { id: 4, name: 'Eistee', quantity: 1, unit: 'l', location: 'vorrat' as const, expiryDate: '2027-01-01', barcode: '9001' },
]
assert.equal(findSame(stock, { name: 'spaghetti', unit: 'g', location: 'vorrat' })?.id, 2)
assert.equal(findSame(stock, { name: 'Spaghetti', unit: 'Stk', location: 'vorrat' }), undefined)
assert.equal(findSame(stock, { name: 'Milch', unit: 'ml', location: 'gefrierschrank' }), undefined)
assert.equal(findSame(stock, { name: 'Milch', unit: 'ml', location: 'kuehlschrank' })?.id, 3)
// Barcode zählt vor dem Namen: anderer Barcode = anderes Produkt
assert.equal(findSame(stock, { name: 'Eistee', barcode: '9001', unit: 'ml', location: 'vorrat' })?.id, 4)
assert.equal(findSame(stock, { name: 'Eistee', barcode: '9002', unit: 'ml', location: 'vorrat' }), undefined)

// Dazuzählen: 1 kg + 500 g = 1,5 kg, das frühere Datum bleibt
assert.deepEqual(mergeAmount(stock[1], { quantity: 500, unit: 'g', expiryDate: '2027-09-01' }), { quantity: 1.5, expiryDate: '2027-03-01' })
assert.deepEqual(mergeAmount(stock[2], { quantity: 0.5, unit: 'l', expiryDate: '2026-12-18' }), { quantity: 1.5, expiryDate: '2026-12-18' })
assert.deepEqual(mergeAmount(stock[0], { quantity: 0.1, unit: 'kg', expiryDate: '2027-06-01' }), { quantity: 600, expiryDate: '2027-06-01' })

// Vorschlag: lange Haltbares zusammen, Frisches als eigene Zeile
assert.equal(mergeByDefault('trocken'), true)
assert.equal(mergeByDefault('konserven'), true)
assert.equal(mergeByDefault('fleisch'), false)
assert.equal(mergeByDefault('milch'), false)

// Kaufdatum vom Beleg nur, wenn es in den letzten 30 Tagen liegt
const today = '2026-12-16'
assert.equal(receiptBoughtAt('2026-12-14', today), '2026-12-14')
assert.equal(receiptBoughtAt('2026-12-17', today), today)
assert.equal(receiptBoughtAt('2025-12-14', today), today)
assert.equal(receiptBoughtAt(null, today), today)
assert.equal(receiptBoughtAt('14.12.2026', today), today)

// Beleg: Nudeln sind schon da → dazuzählen vorgeschlagen; Hühnchen frisch → neue Zeile
const receipt: ScannedReceipt = {
  isReceipt: true, store: 'SPAR', date: '2026-12-14', total: 8.48,
  items: [
    { brand: null, name: 'Spaghetti', raw: 'SPAGHETTI 500G', quantity: 1, amount: 500, unit: 'g', price: 1.49, category: 'trocken', food: true },
    { brand: null, name: 'Milch', raw: 'MILCH 1L', quantity: 1, amount: 1, unit: 'l', price: 1.29, category: 'milch', food: true },
  ],
}
const lines = toReviewLines(receipt, stock, receiptBoughtAt(receipt.date, today))
const nudeln = lines.find((l) => l.name === 'Spaghetti')!
assert.deepEqual([nudeln.mergeId, nudeln.merge], [2, true])
const milch = lines.find((l) => l.name === 'Milch')!
assert.deepEqual([milch.mergeId, milch.merge], [3, false])
// Haltbarkeit zählt ab dem Kaufdatum (Milch 7 Tage ab 14.12.)
assert.equal(milch.expiryDate, '2026-12-21')

console.log('Vorrat: alle Tests bestanden')
