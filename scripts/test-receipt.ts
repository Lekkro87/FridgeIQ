// Tests für „Rechnung scannen“ (Zuordnung, Zusammenfassen, doppelte Belege). Ohne Test-Bibliothek.
// Aufruf: node scripts/test-receipt.ts
// Der Beleg unten ist nur Testmaterial, er kommt nie in die App.
import assert from 'node:assert/strict'
import { formatQuantity, freshNutrition, lineToItem, normName, pickProduct, productSource, receiptHash, toReviewLines } from '../src/lib/receiptParse.ts'
import type { Food, ScannedReceipt } from '../src/types.ts'

const today = '2026-12-16'
const receipt: ScannedReceipt = {
  isReceipt: true, store: 'BILLA', date: '2026-12-15', total: 14.47,
  items: [
    { brand: null, name: 'Hähnchenbrustfilet', raw: 'HAEHN.BRUSTFIL. 500G', quantity: 1, amount: 500, unit: 'g', price: 6.99, category: 'fleisch', food: true },
    { brand: null, name: 'Vollmilch', raw: 'VOLLMILCH 3,5% 1L', quantity: 2, amount: 1, unit: 'l', price: 2.58, category: 'milch', food: true },
    { brand: null, name: 'Bananen', raw: 'BANANEN 1,234 kg', quantity: 1, amount: 1.234, unit: 'kg', price: 1.84, category: 'obst', food: true },
    { brand: 'Spar', name: 'Tomatensauce', raw: 'SPAR TOMATENSAUCE', quantity: 1, amount: null, unit: null, price: 1.49, category: 'saucen', food: true },
    { brand: null, name: 'Vollmilch', raw: 'VOLLMILCH 3,5% 1L', quantity: 1, amount: 1, unit: 'l', price: 1.29, category: 'milch', food: true },
    { brand: null, name: 'Pfand', raw: 'PFAND 0,25', quantity: 1, amount: null, unit: null, price: 0.25, category: 'sonstiges', food: false },
    { brand: null, name: 'Tragetasche', raw: 'TRAGETASCHE', quantity: 1, amount: null, unit: null, price: 0.29, category: 'sonstiges', food: false },
  ],
}

// Namen vergleichen
assert.equal(normName('Hähnchen-Brust Filet'), 'haehnchenbrustfilet')
assert.equal(formatQuantity(1.5, 'kg'), '1,5 kg')

const stock = [{ brand: null, name: 'vollmilch', quantity: 1, unit: 'l' }]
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

// Marke bleibt getrennt vom Namen und kommt in den Vorrat
assert.equal(sauce.brand, 'Spar')
assert.equal(lineToItem(sauce, 'x').brand, 'Spar')
assert.equal(lineToItem(huhn, 'x').brand, undefined)

// Nährwerte frischer Lebensmittel (USDA) nur bei gleichem Namen
assert.ok(bananen.nutrition?.kcal, 'Bananen haben Nährwerte')
assert.equal(bananen.nutritionSource, 'USDA FoodData Central')
assert.equal((bananen.nutrition as Record<string, unknown>).fdcId, undefined)
assert.equal(freshNutrition('Banane')?.kcal, bananen.nutrition?.kcal)
assert.equal(freshNutrition('Bananenchips'), undefined)
assert.equal(milch.nutrition, undefined, 'Vollmilch ist nicht Milch → online suchen')
assert.equal(sauce.nutrition, undefined)

// Online-Treffer: Name muss passen, gleiche Marke zuerst, sonst lieber nichts
const food = (name: string, brand?: string, kcal = 30): Food => ({ key: name + brand, name, brand, emoji: '🛒', source: 'online', base: 'ml', per100: { kcal } })
const hits = [food('Pfirsich Saft', 'Spar'), food('Eistee Zero Pfirsich', 'Rauch', 2), food('Eistee Zitrone', 'Rauch', 28), food('Pfirsich Eistee', 'Spar', 31)]
assert.equal(pickProduct({ name: 'Eistee', brand: 'SPAR' }, hits)?.name, 'Pfirsich Eistee')
assert.equal(pickProduct({ name: 'Eistee Pfirsich' }, hits)?.name, 'Pfirsich Eistee', 'Reihenfolge egal, Zero nicht')
assert.equal(pickProduct({ name: 'Eistee Zero Pfirsich' }, hits)?.name, 'Eistee Zero Pfirsich')
assert.equal(pickProduct({ name: 'Eistee', brand: 'Clever' }, hits)?.name, 'Eistee Zitrone')
assert.equal(pickProduct({ name: 'Mineralwasser' }, hits), undefined)
assert.equal(pickProduct({ name: 'Ei' }, hits), undefined, 'zu kurze Namen nicht raten')
// echte Treffer aus Open Food Facts: Fisch in Tomatensauce ist keine Tomatensauce
assert.equal(pickProduct({ name: 'Tomatensauce', brand: 'Spar' }, [food('Makrelen-Filets in Tomatensauce', 'spar', 166)]), undefined)
const huhnHits = [food('Hähnchen-Minutenschnitzel', 'Landjunker', 104), food('Hähnchenbrustfilet-Teilstücke, frisch', 'aldi', 104), food('Hähnchenbrustfilet', 'biofino', 101)]
assert.equal(pickProduct({ name: 'Hähnchenbrustfilet' }, huhnHits)?.brand, 'biofino')
assert.equal(productSource(hits[3]), 'Open Food Facts: Pfirsich Eistee (Spar)')
const withN = lineToItem({ ...sauce, nutrition: { kcal: 31 }, nutritionSource: 'Open Food Facts: X', nutritionStatus: undefined }, 'x')
assert.deepEqual([withN.nutrition?.kcal, withN.nutritionSource], [31, 'Open Food Facts: X'])
assert.equal('nutritionStatus' in withN, false)

console.log('Alle Rechnungs-Tests bestanden')
