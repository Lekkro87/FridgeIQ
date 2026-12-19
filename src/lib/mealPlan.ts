import type { Item, Meal, Recipe } from '../types'
import { addDays, daysUntil } from './date.ts'
import { matchRecipe, normalize } from './recipeMatch.ts'

// Wochenplan-Generator (ohne KI): wählt für jeden Tag Frühstück, Mittag und Abend ein Rezept.
// Regeln: passt zum Kalorienziel, bald ablaufende Zutaten zuerst, kein Rezept doppelt, etwas Zufall.

export type PlanMeal = Extract<Meal, 'fruehstueck' | 'mittag' | 'abend'>
export const PLAN_MEALS: PlanMeal[] = ['fruehstueck', 'mittag', 'abend']
export const PLAN_MEAL_LABEL: Record<PlanMeal, string> = { fruehstueck: 'Frühstück', mittag: 'Mittagessen', abend: 'Abendessen' }

/** Anteil am Tagesziel; der Rest (10 %) bleibt für Snacks */
export const MEAL_SHARE: Record<PlanMeal, number> = { fruehstueck: 0.25, mittag: 0.35, abend: 0.3 }

/** Tagesziel, wenn die Person keins festgelegt hat (nur für die Auswahl, wird nicht angezeigt) */
export const DEFAULT_KCAL = 2000

/** Eingebaute Rezepte, die zum Frühstück passen */
const BREAKFAST = new Set([
  'overnight-oats', 'bananen-pancakes', 'protein-quark', 'joghurt-bowl', 'french-toast', 'apfel-porridge',
  'smoothie', 'erdnuss-bananen-shake', 'erdnuss-porridge', 'avocado-ei-toast', 'gemuese-omelett',
  'palatschinken', 'eiersalat-brot', 'kaiserschmarrn',
  'ruehrei-tomaten', 'griessbrei-apfel', 'chia-pudding', 'protein-pancakes',
])
/** Keine eigene Mahlzeit: Beilage bzw. Gebäck für mehrere Tage */
const NOT_A_MEAL = new Set(['gurkensalat', 'bananenbrot'])

/** Für welche Mahlzeiten eignet sich das Rezept? Eigene Rezepte zählen als Mittag/Abend. */
export function mealsOf(recipe: Recipe): PlanMeal[] {
  if (recipe.kcal <= 0 || NOT_A_MEAL.has(recipe.id)) return []
  return BREAKFAST.has(recipe.id) ? ['fruehstueck'] : ['mittag', 'abend']
}

/** Ein geplantes Gericht (Schlüssel `datum:mahlzeit`) */
export interface PlanSlot {
  id: string
  date: string
  meal: PlanMeal
  recipeId: string
}

export const slotId = (date: string, meal: PlanMeal) => `${date}:${meal}`

export interface PlanInput {
  /** alle Rezepte, die gewählt werden dürfen (eingebaut + eigene, schon nach Abo gefiltert) */
  recipes: Recipe[]
  /** Vorrat (aktive Produkte) */
  active: Item[]
  kcalGoal?: number
  /** Ziel: Eiweißreiches bevorzugen beim Abnehmen */
  lose?: boolean
  /** Zufallszahlen 0–1, zum Testen ersetzbar */
  random?: () => number
}

/** Wie gut passt das Rezept? Höher = besser. */
function score(r: Recipe, meal: PlanMeal, offset: number, input: PlanInput, claimed: Set<string>, rnd: number): number {
  const target = (input.kcalGoal ?? DEFAULT_KCAL) * MEAL_SHARE[meal]
  const kcalFit = 1 - Math.min(1, Math.abs(r.kcal - target) / target) // 1 = genau getroffen
  const m = matchRecipe(r, input.active)
  const share = m.total ? m.have / m.total : 0
  // Bald ablaufende Zutaten verwenden: je früher im Plan, desto besser; jedes Produkt nur einmal einplanen
  const urgentItems = m.found.filter((f) => f.item?.id !== undefined && !claimed.has(String(f.item.id)))
  const soonest = Math.min(...urgentItems.map((f) => f.item ? daysUntil(f.item.expiryDate) : 99), 99)
  const saves = urgentItems.length && soonest <= 3 && offset <= Math.max(1, soonest) ? 0.5 : 0
  const protein = r.kcal > 0 ? (r.protein * 4) / r.kcal : 0
  const proteinBonus = input.lose && meal !== 'fruehstueck' ? Math.min(0.25, protein) : 0
  return kcalFit * 1.2 + share * 0.5 + saves + proteinBonus + rnd * 0.35
}

/**
 * Plant `days` Tage ab `start`. `keep` sind Gerichte, die bleiben sollen (z. B. von Hand getauscht):
 * sie werden nicht ersetzt und zählen als „schon benutzt“.
 */
export function generatePlan(start: string, days: number, input: PlanInput, keep: PlanSlot[] = []): PlanSlot[] {
  const random = input.random ?? Math.random
  const used = new Set(keep.map((s) => s.recipeId))
  const claimed = new Set<string>()
  const result: PlanSlot[] = []
  for (let offset = 0; offset < days; offset++) {
    const date = addDays(start, offset)
    for (const meal of PLAN_MEALS) {
      const kept = keep.find((s) => s.date === date && s.meal === meal)
      if (kept) { result.push(kept); continue }
      const pick = pickFor(meal, offset, input, used, claimed, random)
      if (!pick) continue
      used.add(pick.id)
      matchRecipe(pick, input.active).found.forEach((f) => { if (f.item?.id !== undefined) claimed.add(String(f.item.id)) })
      result.push({ id: slotId(date, meal), date, meal, recipeId: pick.id })
    }
  }
  return result
}

/** Das beste Rezept für einen Platz (nicht in `used`); undefined, wenn nichts passt */
export function pickFor(meal: PlanMeal, offset: number, input: PlanInput, used: Set<string>, claimed: Set<string> = new Set(), random: () => number = Math.random): Recipe | undefined {
  let best: Recipe | undefined
  let bestScore = -Infinity
  for (const r of input.recipes) {
    if (used.has(r.id) || !mealsOf(r).includes(meal)) continue
    const s = score(r, meal, offset, input, claimed, random())
    if (s > bestScore) { best = r; bestScore = s }
  }
  // Gibt es zu wenig Rezepte (z. B. Frühstück), darf sich ein Rezept wiederholen
  if (!best && used.size) return pickFor(meal, offset, input, new Set(), claimed, random)
  return best
}

/** Kalorien pro Tag (eine Portion je Gericht) */
export function dayKcal(slots: PlanSlot[], date: string, byId: Map<string, Recipe>): number {
  return slots.filter((s) => s.date === date).reduce((sum, s) => sum + (byId.get(s.recipeId)?.kcal ?? 0), 0)
}

/** Zutaten, die für den Plan noch fehlen: einmal pro Name, ohne Grundzutaten und ohne das, was im Vorrat ist */
export function missingForPlan(slots: PlanSlot[], byId: Map<string, Recipe>, active: Item[]): { name: string; amounts: string[] }[] {
  const shortName = (n: string) => n.replace(/\s*\(.*?\)/g, '').trim() || n
  const out = new Map<string, { name: string; amounts: string[] }>()
  for (const slot of slots) {
    const recipe = byId.get(slot.recipeId)
    if (!recipe) continue
    for (const f of matchRecipe(recipe, active).found) {
      if (f.item || f.ing.basic) continue
      const name = shortName(f.ing.name)
      const key = normalize(name)
      const entry = out.get(key) ?? { name, amounts: [] }
      entry.amounts.push(f.ing.amount)
      out.set(key, entry)
    }
  }
  return [...out.values()]
}
