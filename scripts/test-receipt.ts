// Tests für „Rechnung scannen“ (Zuordnung, Zusammenfassen, doppelte Belege). Ohne Test-Bibliothek.
// Aufruf: node scripts/test-receipt.ts
// Der Beleg unten ist nur Testmaterial, er kommt nie in die App.
import assert from 'node:assert/strict'
import { formatQuantity, lineToItem, normName, receiptHash, toReviewLines } from '../src/lib/receiptParse.ts'
import type { ScannedReceipt } from '../src/types.ts'

const today = '2026-12-16'
const receipt: ScannedReceipt = {
  isReceipt: true, store: 'BILLA', date: '2026-12-15', total: 14.47,
  items: [
    { name: 'Hähnchenbrustfilet', raw: 'HAEHN.BRUSTFIL. 500G', quantity: 1, amount: 500, unit: 'g', price: 6.99, category: 'fleisch', food: true },
    { name: 'Vollmilch', raw: 'VOLLMILCH 3,5% 1L', quantity: 2, amount: 1, unit: 'l', price: 2.58, category: 'milch', food: true },
    { name: 'Bananen', raw: 'BANANEN 1,234 kg', quantity: 1, amount: 1.234, unit: 'kg', price: 1.84, category: 'obst', food: true },
    { name: 'Tomatensauce', raw: 'TOMATENSAUCE', quantity: 1, amount: null, unit: null, price: 1.49, category: 'saucen', food: true },
    { name: 'Vollmilch', raw: 'VOLLMILCH 3,5% 1L', quantity: 1, amount: 1, unit: 'l', price: 1.29, category: 'milch', food: true },
    { name: 'Pfand', raw: 'PFAND 0,25', quantity: 1, amount: null, unit: null, price: 0.25, category: 'sonstiges', food: false },
    { name: 'Tragetasche', raw: 'TRAGETASCHE', quantity: 1, amount: null, unit: null, price: 0.29, category: 'sonstiges', food: false },
  ],
}

// Namen vergleichen
assert.equal(normName('Hähnchen-Brust Filet'), 'haehnchenbrustfilet')
assert.equal(formatQuantity(1.5, 'kg'), '1,5 kg')

const stock = [{ name: 'vollmilch', quantity: 1, unit: 'l' }]
const lines = toReviewLines(receipt, stock, today)

// Doppelte Milch-Zeilen werden eine Zeile: 2 l + 1 l = 3 l, 2,58 + 1,29 = 3,87 €
assert.equal(lines.length, 6)
const milch = lines.find((l) => l.name === 'Vollmilch')!
assert.equal(milch.quantity, 3)
assert.equal(milch.unit, 'l')
assert.equal(milch.price, 3.87)
assert.equal(milch.inStock, '1 l')
assert.equal(milch.emoji, '🥛')

// Packungsgröße wird zur Menge, gewogene Ware in kg
const huhn = lines.find((l) => l.name === 'Hähnchenbrustfilet')!
assert.deepEqual([huhn.quantity, huhn.unit, huhn.location, huhn.inStock], [500, 'g', 'kuehlschrank', undefined])
const bananen = lines.find((l) => l.name === 'Bananen')!
assert.deepEqual([bananen.quantity, bananen.unit, bananen.emoji], [1.234, 'kg', '🍌'])

// Ohne Packungsgröße: Stück. „Tomatensauce“ ist keine frische Tomate (Haltbarkeit der Kategorie Saucen)
const sauce = lines.find((l) => l.name === 'Tomatensauce')!
assert.deepEqual([sauce.quantity, sauce.unit, sauce.emoji, sauce.expiryDate], [1, 'Stk', '🧂', '2027-06-14'])

// Pfand und Tüte sind abgewählt, Lebensmittel angewählt
assert.deepEqual(lines.filter((l) => !l.include).map((l) => l.name), ['Pfand', 'Tragetasche'])

// Gleicher Beleg → gleiches Erkennungszeichen; ohne Datum über die Positionen
assert.equal(receiptHash(receipt), 'billa|2026-12-15|14.47|7')
assert.equal(receiptHash({ ...receipt }), receiptHash(receipt))
const noDate = { ...receipt, date: null }
assert.ok(receiptHash(noDate).startsWith('haehnbrustfil500g:6.99|'))
assert.notEqual(receiptHash(noDate), receiptHash({ ...noDate, items: noDate.items.slice(1) }))

// In den Vorrat: echter Preis vom Beleg, ohne Preis der Schätzwert der Kategorie
const item = lineToItem(huhn, '2026-12-16T10:00:00.000Z')
assert.deepEqual([item.price, item.status, item.quantity, item.unit], [6.99, 'aktiv', 500, 'g'])
assert.equal(lineToItem({ ...huhn, price: null }, 'x').price, 4.5)

console.log('Alle Rechnungs-Tests bestanden')
