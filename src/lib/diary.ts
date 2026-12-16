import type { Body, DiaryEntry, Food, Meal, Nutrition, WeightGoal } from '../types'

// Rechenregeln fürs Kalorien-Tagebuch. Bewusst ohne Datenbank, damit man sie einfach testen kann
// (scripts/test-diary.ts).

export const MEALS: { key: Meal; label: string }[] = [
  { key: 'fruehstueck', label: 'Frühstück' },
  { key: 'mittag', label: 'Mittagessen' },
  { key: 'abend', label: 'Abendessen' },
  { key: 'snack', label: 'Snacks' },
]
export const MEAL_LABEL = Object.fromEntries(MEALS.map((m) => [m.key, m.label])) as Record<Meal, string>

/** Passende Mahlzeit zur Uhrzeit (Vorschlag beim Eintragen) */
export function mealForTime(date = new Date()): Meal {
  const h = date.getHours()
  if (h >= 5 && h < 11) return 'fruehstueck'
  if (h >= 11 && h < 15) return 'mittag'
  if (h >= 17 && h < 22) return 'abend'
  return 'snack'
}

const round1 = (n: number) => Math.round(n * 10) / 10

/** Nährwerte für eine Menge in g/ml aus den Werten pro 100 g/ml */
export function nutritionFor(per100: Nutrition & { kcal: number }, grams: number) {
  const f = grams / 100
  return {
    kcal: Math.round(per100.kcal * f),
    protein: round1((per100.protein ?? 0) * f),
    carbs: round1((per100.carbs ?? 0) * f),
    fat: round1((per100.fat ?? 0) * f),
  }
}

/** Menge in g/ml: bei Portionen Anzahl × Portionsgewicht */
export function gramsFor(amount: number, unit: DiaryEntry['unit'], food: Pick<Food, 'piece'>): number {
  if (unit === 'portion') return Math.round(amount * (food.piece?.grams ?? 0) * 10) / 10
  return amount
}

/** Fertiger Tagebuch-Eintrag aus Lebensmittel, Menge und Mahlzeit */
export function makeEntry(food: Food, amount: number, unit: DiaryEntry['unit'], meal: Meal, date: string): DiaryEntry {
  const grams = gramsFor(amount, unit, food)
  return {
    date, meal, name: food.name, emoji: food.emoji, brand: food.brand, amount, unit, grams,
    per100: food.per100, base: food.base, piece: food.piece, source: food.source, barcode: food.barcode,
    ...nutritionFor(food.per100, grams),
    createdAt: new Date().toISOString(),
  }
}

/** Eintrag mit neuer Menge/Mahlzeit, Nährwerte neu berechnet */
export function changeEntry(e: DiaryEntry, amount: number, unit: DiaryEntry['unit'], meal: Meal): DiaryEntry {
  const grams = gramsFor(amount, unit, e)
  return { ...e, amount, unit, meal, grams, ...nutritionFor(e.per100, grams) }
}

/** Lebensmittel aus einem früheren Eintrag (für „Zuletzt gegessen“) */
export function foodFromEntry(e: DiaryEntry): Food {
  return {
    key: `zuletzt-${e.source}-${e.barcode ?? e.name}`, name: e.name, emoji: e.emoji, brand: e.brand,
    per100: e.per100, base: e.base, piece: e.piece, source: e.source, barcode: e.barcode,
  }
}

export interface Totals { kcal: number; protein: number; carbs: number; fat: number }

export function sumEntries(entries: Pick<DiaryEntry, 'kcal' | 'protein' | 'carbs' | 'fat'>[]): Totals {
  const t = entries.reduce((s, e) => ({
    kcal: s.kcal + e.kcal, protein: s.protein + e.protein, carbs: s.carbs + e.carbs, fat: s.fat + e.fat,
  }), { kcal: 0, protein: 0, carbs: 0, fat: 0 })
  return { kcal: Math.round(t.kcal), protein: round1(t.protein), carbs: round1(t.carbs), fat: round1(t.fat) }
}

/**
 * Richtwerte für Eiweiß, Kohlenhydrate und Fett aus dem Kalorienziel.
 * Eiweiß: 1,4 g pro kg Körpergewicht (1,8 g beim Ab- oder Zunehmen), höchstens 35 % der Kalorien;
 * ohne Körperdaten 20 % der Kalorien. Fett: 30 % der Kalorien. Kohlenhydrate: der Rest.
 */
export function macroGoals(kcal: number, body?: Body, goal?: WeightGoal): Omit<Totals, 'kcal'> {
  const perKg = goal && goal !== 'halten' ? 1.8 : 1.4
  const protein = Math.round(body ? Math.min(body.weightKg * perKg, (kcal * 0.35) / 4) : (kcal * 0.2) / 4)
  const fat = Math.round((kcal * 0.3) / 9)
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
  return { protein, carbs, fat }
}

/**
 * Füllmenge aus einer Packungsangabe wie „500 g“, „1,5 l“, „330ml“, „75 cl“, „2 x 125 g“.
 * Gibt undefined zurück, wenn nichts Sinnvolles drinsteht (z. B. „1 pcs“).
 */
export function parseQuantity(text?: string): { grams: number; base: 'g' | 'ml' } | undefined {
  if (!text) return undefined
  const t = text.toLowerCase().replace(',', '.')
  const m = t.match(/(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kg|g|gr|l|cl|ml)\b/)
  if (!m) return undefined
  const count = m[1] ? Number(m[1]) : 1
  const value = Number(m[2]) * count
  const factor: Record<string, [number, 'g' | 'ml']> = {
    kg: [1000, 'g'], g: [1, 'g'], gr: [1, 'g'], l: [1000, 'ml'], cl: [10, 'ml'], ml: [1, 'ml'],
  }
  const [f, base] = factor[m[3]]
  const grams = Math.round(value * f * 10) / 10
  return grams > 0 && grams <= 20000 ? { grams, base } : undefined
}

/** Zahl aus einem Eingabefeld („150“, „1,5“); ungültig = NaN */
export function parseAmount(text: string): number {
  const t = text.trim().replace(',', '.')
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN
}
