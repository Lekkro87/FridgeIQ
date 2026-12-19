// Test der Aktions-Regeln: node scripts/test-deals.ts
import assert from 'node:assert/strict'
import { dealsFor, dealText, type Deal } from '../src/lib/deals.ts'

const d = (o: Partial<Deal>): Deal => ({
  id: '1', store: 'Billa', product: 'Vollmilch', keyword: 'milch', discount_percent: 5, price_text: null,
  valid_from: '2026-12-14', valid_until: '2026-12-24', ...o,
})
const today = '2026-12-19'

assert.equal(dealsFor('Milch', [d({})], today).length, 1)
assert.equal(dealsFor('Haferdrink', [d({})], today).length, 0)
// abgelaufen und noch nicht gültig
assert.equal(dealsFor('Milch', [d({ valid_until: '2026-12-18' })], today).length, 0)
assert.equal(dealsFor('Milch', [d({ valid_from: '2026-12-20' })], today).length, 0)
// letzter Tag zählt noch
assert.equal(dealsFor('Milch', [d({ valid_until: today })], today).length, 1)
// Umlaute und Groß-/Kleinschreibung
assert.equal(dealsFor('Käse gerieben', [d({ keyword: 'Käse' })], today).length, 1)
// größter Rabatt zuerst
const sorted = dealsFor('Milch', [d({ id: 'a', discount_percent: 5 }), d({ id: 'b', discount_percent: 20 })], today)
assert.equal(sorted[0].id, 'b')
// zu kurzer Name
assert.equal(dealsFor('ei', [d({ keyword: 'ei' })], today).length, 0)
assert.equal(dealText(d({})), 'Billa: −5 % auf Vollmilch')
assert.equal(dealText(d({ discount_percent: null, price_text: '1,29 €' })), 'Billa: Vollmilch 1,29 €')
console.log('Aktionen: alle Tests bestanden')
