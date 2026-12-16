// Tests für die Rechenregeln des Kalorien-Tagebuchs (ohne Test-Bibliothek).
// Aufruf: node scripts/test-diary.ts
import assert from 'node:assert/strict'
import { changeEntry, macroGoals, makeEntry, mealForTime, nutritionFor, parseAmount, parseQuantity, sumEntries } from '../src/lib/diary.ts'
import type { Food } from '../src/types.ts'

const huhn: Food = {
  key: 'frisch-Hühnerbrust', name: 'Hühnerbrust', emoji: '🍗', base: 'g', source: 'frisch',
  per100: { kcal: 120, protein: 22.5, carbs: 0, fat: 2.6 },
}
const apfel: Food = {
  key: 'frisch-Äpfel', name: 'Äpfel', emoji: '🍎', base: 'g', source: 'frisch',
  per100: { kcal: 52, protein: 0.3, carbs: 13.8, fat: 0.2 }, piece: { label: 'Stk', grams: 180 },
}

// 150 g Hühnerbrust = 1,5 × Werte pro 100 g
assert.deepEqual(nutritionFor(huhn.per100, 150), { kcal: 180, protein: 33.8, carbs: 0, fat: 3.9 })

// 2 Äpfel à 180 g = 360 g
const e = makeEntry(apfel, 2, 'portion', 'snack', '2026-12-16')
assert.equal(e.grams, 360)
assert.equal(e.kcal, 187)
assert.equal(e.carbs, 49.7)

// Menge ändern rechnet neu
const e2 = changeEntry(e, 100, 'g', 'fruehstueck')
assert.equal(e2.grams, 100)
assert.equal(e2.kcal, 52)
assert.equal(e2.meal, 'fruehstueck')

// Summe
const s = sumEntries([makeEntry(huhn, 150, 'g', 'mittag', 'x'), e])
assert.deepEqual(s, { kcal: 367, protein: 34.9, carbs: 49.7, fat: 4.6 })

// Packungsangaben
assert.deepEqual(parseQuantity('500 g'), { grams: 500, base: 'g' })
assert.deepEqual(parseQuantity('1,5 l'), { grams: 1500, base: 'ml' })
assert.deepEqual(parseQuantity('330ml'), { grams: 330, base: 'ml' })
assert.deepEqual(parseQuantity('75 cl'), { grams: 750, base: 'ml' })
assert.deepEqual(parseQuantity('2 x 125 g'), { grams: 250, base: 'g' })
assert.deepEqual(parseQuantity('1 kg'), { grams: 1000, base: 'g' })
assert.equal(parseQuantity('1pcs'), undefined)
assert.equal(parseQuantity(''), undefined)

// Eingaben
assert.equal(parseAmount('150'), 150)
assert.equal(parseAmount('1,5'), 1.5)
assert.ok(Number.isNaN(parseAmount('abc')))
assert.ok(Number.isNaN(parseAmount('')))

// Mahlzeit nach Uhrzeit
assert.equal(mealForTime(new Date('2026-12-16T07:30')), 'fruehstueck')
assert.equal(mealForTime(new Date('2026-12-16T12:30')), 'mittag')
assert.equal(mealForTime(new Date('2026-12-16T16:00')), 'snack')
assert.equal(mealForTime(new Date('2026-12-16T19:00')), 'abend')

// Richtwerte: Justus 80 kg, 2.330 kcal abnehmen → 144 g Eiweiß, 78 g Fett, Rest Kohlenhydrate
const body = { sex: 'm' as const, age: 21, heightCm: 180, weightKg: 80, activity: 'mittel' as const }
assert.deepEqual(macroGoals(2330, body, 'abnehmen'), { protein: 144, carbs: 263, fat: 78 })
// ohne Körperdaten: 20 % Eiweiß
assert.deepEqual(macroGoals(2000), { protein: 100, carbs: 249, fat: 67 })

console.log('Alle Tagebuch-Tests bestanden')
