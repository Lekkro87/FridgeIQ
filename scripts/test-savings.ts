// Tests für Statistik und Rettungs-Punkte (ohne Test-Bibliothek).
// Aufruf: node scripts/test-savings.ts
import assert from 'node:assert/strict'
import { impact, isRescued, weekStartOf } from '../src/lib/savings.ts'
import type { Item } from '../src/types.ts'

const base = { emoji: '🥛', quantity: 1, unit: 'Stk', location: 'kuehlschrank' as const, addedAt: '2026-12-01T10:00:00.000Z' }
const item = (p: Partial<Item>): Item => ({ name: 'X', category: 'milch', expiryDate: '2026-12-20', price: 2, status: 'aktiv', ...base, ...p })

// 2026-12-19 ist ein Samstag, die Woche beginnt am Montag 14.12.
assert.equal(weekStartOf('2026-12-19'), '2026-12-14')
assert.equal(weekStartOf('2026-12-14'), '2026-12-14')
assert.equal(weekStartOf('2026-12-20'), '2026-12-14')

// Gerettet = verbraucht am oder vor dem Ablaufdatum
assert.equal(isRescued(item({ status: 'verbraucht', closedAt: '2026-12-20T08:00:00.000Z' })), true)
assert.equal(isRescued(item({ status: 'verbraucht', closedAt: '2026-12-21T08:00:00.000Z' })), false)
assert.equal(isRescued(item({ status: 'weggeworfen', closedAt: '2026-12-18T08:00:00.000Z' })), false)

// Ohne Daten
const none = impact([], '2026-12-19')
assert.equal(none.rate, undefined)
assert.equal(none.points, 0)
assert.equal(none.level, 'Starter')
assert.equal(none.daysWithoutWaste, undefined)
assert.equal(none.weeks.length, 8)
assert.equal(none.weeks[7].start, '2026-12-14')

// Beispiel: 3 gerettet (6 €), 1 weggeworfen (Fleisch, 4,50 €)
const list = [
  item({ status: 'verbraucht', closedAt: '2026-12-15T10:00:00.000Z', price: 2 }),
  item({ status: 'verbraucht', closedAt: '2026-12-17T10:00:00.000Z', price: 3 }),
  item({ status: 'verbraucht', closedAt: '2026-12-02T10:00:00.000Z', price: 1, expiryDate: '2026-12-05' }),
  item({ status: 'weggeworfen', closedAt: '2026-12-10T10:00:00.000Z', price: 4.5, category: 'fleisch' }),
  item({ status: 'aktiv' }),
]
const r = impact(list, '2026-12-19')
assert.equal(r.rescuedCount, 3)
assert.equal(r.rescuedValue, 6)
assert.equal(r.wastedCount, 1)
assert.equal(r.wastedValue, 4.5)
assert.equal(r.rate, 0.75)
assert.equal(r.points, 30)
assert.equal(r.next?.name, 'Aufsteiger')
assert.equal(r.next?.missing, 20)
assert.equal(r.progress, 0.6)
assert.equal(r.daysWithoutWaste, 9) // 10.12. → 19.12.
assert.deepEqual(r.topWasted, { category: 'fleisch', count: 1 })
assert.equal(r.weeks[7].rescued, 2) // Woche ab 14.12.
assert.equal(r.weeks[6].wasted, 1) // Woche ab 07.12.
assert.equal(r.weeks[5].rescued, 1) // Woche ab 30.11.

// Höchste Stufe: nichts mehr zu erreichen
const many = Array.from({ length: 60 }, () => item({ status: 'verbraucht', closedAt: '2026-12-18T10:00:00.000Z' }))
const m = impact(many, '2026-12-19')
assert.equal(m.level, 'Rettungsmeister')
assert.equal(m.next, undefined)
assert.equal(m.progress, 1)
assert.equal(m.daysWithoutWaste, 1)

console.log('Statistik: alle Tests bestanden')
