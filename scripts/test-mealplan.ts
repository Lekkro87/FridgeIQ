// Tests für den Wochenplan-Generator (ohne Test-Bibliothek).
// Aufruf: node scripts/test-mealplan.ts
import assert from 'node:assert/strict'
import recipesJson from '../src/data/recipes.json' with { type: 'json' }
import { dayKcal, generatePlan, mealsOf, missingForPlan, PLAN_MEALS } from '../src/lib/mealPlan.ts'
import { addDays, todayISO } from '../src/lib/date.ts'
import type { Item, Recipe } from '../src/types.ts'

const recipes = recipesJson as Recipe[]
const byId = new Map(recipes.map((r) => [r.id, r]))
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const start = todayISO()

// Frühstück-Rezepte nur zum Frühstück, Beilage/Gebäck nirgends
assert.deepEqual(mealsOf(byId.get('overnight-oats')!), ['fruehstueck'])
assert.deepEqual(mealsOf(byId.get('lasagne')!), ['mittag', 'abend'])
assert.deepEqual(mealsOf(byId.get('bananenbrot')!), [])
assert.deepEqual(mealsOf({ ...byId.get('lasagne')!, kcal: 0 }), [])

// 7 Tage = 21 Gerichte, kein Rezept doppelt, Frühstück nur Frühstücks-Rezepte
const plan = generatePlan(start, 7, { recipes, active: [], kcalGoal: 2400, random: seeded(1) })
assert.equal(plan.length, 21)
assert.equal(new Set(plan.map((s) => s.recipeId)).size, 21)
for (const s of plan) assert.ok(mealsOf(byId.get(s.recipeId)!).includes(s.meal), s.id)
assert.equal(plan.filter((s) => s.meal === 'fruehstueck').length, 7)

// Tageswerte liegen grob beim Ziel (Snacks sind nicht eingerechnet: 70 %–110 %)
for (let d = 0; d < 7; d++) {
  const kcal = dayKcal(plan, addDays(start, d), byId)
  assert.ok(kcal > 2400 * 0.55 && kcal < 2400 * 1.15, `Tag ${d}: ${kcal} kcal`)
}

// Kleines Ziel → kleinere Gerichte als bei großem Ziel
const total = (goal: number) => {
  const p = generatePlan(start, 7, { recipes, active: [], kcalGoal: goal, random: seeded(2) })
  return p.reduce((n, s) => n + byId.get(s.recipeId)!.kcal, 0)
}
assert.ok(total(1600) < total(2800))

// Behalten: gesperrtes Gericht bleibt, wird nicht noch einmal geplant
const keep = [plan[1]]
const again = generatePlan(start, 7, { recipes, active: [], kcalGoal: 2400, random: seeded(9) }, keep)
assert.equal(again.find((s) => s.id === plan[1].id)!.recipeId, plan[1].recipeId)
assert.equal(again.filter((s) => s.recipeId === plan[1].recipeId).length, 1)

// Bald ablaufende Zutat: Hähnchen läuft morgen ab → ein Rezept mit Hähnchen kommt früh im Plan
const huhn: Item = { id: 1, name: 'Hühnerbrust', emoji: '🍗', category: 'fleisch', quantity: 500, unit: 'g', location: 'kuehlschrank',
  expiryDate: addDays(start, 1), addedAt: new Date().toISOString(), price: 5, status: 'aktiv' }
const withChicken = generatePlan(start, 7, { recipes, active: [huhn], kcalGoal: 2400, random: seeded(3) })
const firstDays = withChicken.filter((s) => s.date <= addDays(start, 1)).map((s) => byId.get(s.recipeId)!)
assert.ok(firstDays.some((r) => r.ingredients.some((i) => i.match.includes('huhn') || i.match.includes('haehnchen'))), 'Hähnchen früh geplant')

// Wenig Rezepte: Wiederholen erlaubt statt Lücken
const few = recipes.filter((r) => mealsOf(r).includes('fruehstueck')).slice(0, 3)
const fewPlan = generatePlan(start, 7, { recipes: few, active: [] })
assert.equal(fewPlan.filter((s) => s.meal === 'fruehstueck').length, 7)
assert.equal(fewPlan.filter((s) => s.meal !== 'fruehstueck').length, 0)

// Fehlende Zutaten: einmal pro Name, keine Grundzutaten, nichts aus dem Vorrat
const miss = missingForPlan(plan, byId, [])
assert.ok(miss.length > 10)
assert.equal(new Set(miss.map((m) => m.name.toLowerCase())).size, miss.length)
assert.ok(!miss.some((m) => /^salz/i.test(m.name)))
const missWithStock = missingForPlan([{ id: 'a', date: start, meal: 'abend', recipeId: 'spaghetti-pomodoro' }], byId,
  [{ ...huhn, id: 2, name: 'Spaghetti', category: 'trocken' }])
assert.ok(!missWithStock.some((m) => m.name === 'Spaghetti'))
assert.ok(missWithStock.some((m) => m.name === 'Tomaten'))

assert.equal(PLAN_MEALS.length, 3)
console.log('Wochenplan: alle Tests bestanden')
