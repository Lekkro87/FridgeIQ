import type { Piece, CategoryKey, Location, Nutrition } from '../types'

// Frische Lebensmittel ohne Barcode (Markt, Obst & Gemüse …) mit typischer Haltbarkeit.
export interface FreshFood {
  name: string
  emoji: string
  category: CategoryKey
  days: number
  location: Location
  unit: string
  hint?: string
}

export const FRESH_FOODS: FreshFood[] = [
  { name: 'Tomaten', emoji: '🍅', category: 'gemuese', days: 7, location: 'vorrat', unit: 'Stk' },
  { name: 'Salat', emoji: '🥬', category: 'gemuese', days: 4, location: 'kuehlschrank', unit: 'Stk' },
  { name: 'Gurke', emoji: '🥒', category: 'gemuese', days: 7, location: 'kuehlschrank', unit: 'Stk' },
  { name: 'Paprika', emoji: '🫑', category: 'gemuese', days: 7, location: 'kuehlschrank', unit: 'Stk' },
  { name: 'Karotten', emoji: '🥕', category: 'gemuese', days: 14, location: 'kuehlschrank', unit: 'Stk' },
  { name: 'Zucchini', emoji: '🥒', category: 'gemuese', days: 7, location: 'kuehlschrank', unit: 'Stk' },
  { name: 'Brokkoli', emoji: '🥦', category: 'gemuese', days: 5, location: 'kuehlschrank', unit: 'Stk' },
  { name: 'Champignons', emoji: '🍄', category: 'gemuese', days: 4, location: 'kuehlschrank', unit: 'g' },
  { name: 'Spinat', emoji: '🌿', category: 'gemuese', days: 3, location: 'kuehlschrank', unit: 'g' },
  { name: 'Zwiebeln', emoji: '🧅', category: 'gemuese', days: 30, location: 'vorrat', unit: 'Stk' },
  { name: 'Knoblauch', emoji: '🧄', category: 'gemuese', days: 30, location: 'vorrat', unit: 'Stk' },
  { name: 'Kartoffeln', emoji: '🥔', category: 'gemuese', days: 30, location: 'vorrat', unit: 'kg' },
  { name: 'Avocado', emoji: '🥑', category: 'obst', days: 4, location: 'vorrat', unit: 'Stk' },
  { name: 'Äpfel', emoji: '🍎', category: 'obst', days: 21, location: 'kuehlschrank', unit: 'Stk' },
  { name: 'Bananen', emoji: '🍌', category: 'obst', days: 5, location: 'vorrat', unit: 'Stk' },
  { name: 'Beeren', emoji: '🫐', category: 'obst', days: 3, location: 'kuehlschrank', unit: 'g' },
  { name: 'Erdbeeren', emoji: '🍓', category: 'obst', days: 3, location: 'kuehlschrank', unit: 'g' },
  { name: 'Zitronen', emoji: '🍋', category: 'obst', days: 21, location: 'kuehlschrank', unit: 'Stk' },
  { name: 'Weintrauben', emoji: '🍇', category: 'obst', days: 7, location: 'kuehlschrank', unit: 'g' },
  { name: 'Milch', emoji: '🥛', category: 'milch', days: 7, location: 'kuehlschrank', unit: 'l', hint: 'ca. 7 Tage nach Öffnen' },
  { name: 'Joghurt', emoji: '🥣', category: 'milch', days: 10, location: 'kuehlschrank', unit: 'Stk' },
  { name: 'Butter', emoji: '🧈', category: 'milch', days: 30, location: 'kuehlschrank', unit: 'Stk' },
  { name: 'Käse', emoji: '🧀', category: 'kaese', days: 21, location: 'kuehlschrank', unit: 'g' },
  { name: 'Eier', emoji: '🥚', category: 'eier', days: 21, location: 'kuehlschrank', unit: 'Stk' },
  { name: 'Hühnerbrust', emoji: '🍗', category: 'fleisch', days: 2, location: 'kuehlschrank', unit: 'g' },
  { name: 'Faschiertes', emoji: '🥩', category: 'fleisch', days: 1, location: 'kuehlschrank', unit: 'g', hint: 'am Kauftag verarbeiten' },
  { name: 'Schinken', emoji: '🥓', category: 'fleisch', days: 5, location: 'kuehlschrank', unit: 'g' },
  { name: 'Lachs', emoji: '🐟', category: 'fisch', days: 2, location: 'kuehlschrank', unit: 'g' },
  { name: 'Brot', emoji: '🍞', category: 'brot', days: 4, location: 'vorrat', unit: 'Stk' },
  { name: 'Semmeln', emoji: '🥖', category: 'brot', days: 2, location: 'vorrat', unit: 'Stk' },
  { name: 'Kräuter', emoji: '🌱', category: 'gemuese', days: 5, location: 'kuehlschrank', unit: 'Bund' },
  { name: 'Reste', emoji: '🍲', category: 'sonstiges', days: 3, location: 'kuehlschrank', unit: 'Portion', hint: 'gekochte Reste ca. 3 Tage' },
]

/**
 * Nährwerte pro 100 g (roh) für die frischen Lebensmittel.
 * Quelle: USDA FoodData Central (gemeinfrei, https://fdc.nal.usda.gov), abgerufen am 16.12.2026.
 * fdcId = Nummer des Eintrags dort. Käse = Emmentaler-Art, Faschiertes = Rind mit 20 % Fett,
 * Brot = Mehrkornbrot, Semmeln = Weißbrot, Kräuter = Petersilie.
 */
export const FRESH_NUTRITION: Record<string, Nutrition & { fdcId: number }> = {
  Tomaten: { kcal: 19, protein: 0.7, carbs: 3.8, fat: 0.4, fiber: 1, fdcId: 1999634 },
  Salat: { kcal: 19, protein: 1.1, carbs: 4.1, fat: 0.2, fdcId: 2346391 },
  Gurke: { kcal: 14, protein: 0.6, carbs: 3, fat: 0.2, fdcId: 2346406 },
  Paprika: { kcal: 27, protein: 0.9, carbs: 6.7, fat: 0.1, fiber: 1.2, fdcId: 2258590 },
  Karotten: { kcal: 45, protein: 0.9, carbs: 10.3, fat: 0.4, fiber: 3.1, fdcId: 2258586 },
  Zucchini: { kcal: 16, protein: 1, carbs: 3.3, fat: 0.2, fiber: 0.8, fdcId: 2685568 },
  Brokkoli: { kcal: 31, protein: 2.6, carbs: 6.3, fat: 0.3, sugar: 1.4, fiber: 2.4, fdcId: 747447 },
  Champignons: { kcal: 25, protein: 2.9, carbs: 4.1, fat: 0.4, fiber: 1.7, fdcId: 1999629 },
  Spinat: { kcal: 22, protein: 2.9, carbs: 2.6, fat: 0.6, fiber: 1.6, fdcId: 1999633 },
  Zwiebeln: { kcal: 38, protein: 0.8, carbs: 8.6, fat: 0.1, sugar: 5.8, fiber: 1.9, fdcId: 790646 },
  Knoblauch: { kcal: 143, protein: 6.6, carbs: 28.2, fat: 0.4, fiber: 2.7, fdcId: 1104647 },
  Kartoffeln: { kcal: 72, protein: 1.8, carbs: 16, fat: 0.3, sugar: 0.6, fdcId: 2346403 },
  Avocado: { kcal: 206, protein: 1.8, carbs: 8.3, fat: 20.3, fdcId: 2710824 },
  'Äpfel': { kcal: 55, protein: 0.1, carbs: 14.8, fat: 0.2, sugar: 11.8, fiber: 2.1, fdcId: 1750341 },
  Bananen: { kcal: 97, protein: 0.7, carbs: 23, fat: 0.3, sugar: 15.8, fiber: 1.7, fdcId: 1105314 },
  Beeren: { kcal: 57, protein: 0.7, carbs: 14.6, fat: 0.3, sugar: 9.4, fdcId: 2346411 },
  Erdbeeren: { kcal: 33, protein: 0.6, carbs: 8, fat: 0.2, sugar: 4.9, fdcId: 2346409 },
  Zitronen: { kcal: 29, protein: 1.1, carbs: 9.3, fat: 0.3, sugar: 2.5, fiber: 2.8, fdcId: 167746 },
  Weintrauben: { kcal: 72, protein: 0.9, carbs: 18.6, fat: 0.2, sugar: 16.1, fdcId: 2346413 },
  Milch: { kcal: 60, protein: 3.3, carbs: 4.6, fat: 3.2, sugar: 4.8, fdcId: 746782 },
  Joghurt: { kcal: 77, protein: 3.8, carbs: 5.6, fat: 4.5, sugar: 4.1, fdcId: 2259793 },
  Butter: { kcal: 717, protein: 0.9, carbs: 0.1, fat: 81.1, sugar: 0.1, fiber: 0, fdcId: 173430 },
  'Käse': { kcal: 393, protein: 27, carbs: 1.4, fat: 31, sugar: 0, fdcId: 746767 },
  Eier: { kcal: 148, protein: 12.4, carbs: 1, fat: 10, sugar: 0.2, fiber: 0, fdcId: 748967 },
  'Hühnerbrust': { kcal: 112, protein: 22.5, carbs: 0, fat: 1.9, fdcId: 2646170 },
  Faschiertes: { kcal: 248, protein: 17.5, carbs: 0, fat: 19.4, fdcId: 2514744 },
  Schinken: { kcal: 106, protein: 16.7, carbs: 0.3, fat: 3.7, fdcId: 332397 },
  Lachs: { kcal: 203, protein: 20.3, carbs: 0, fat: 13.1, fdcId: 2684441 },
  Brot: { kcal: 271, protein: 12.9, carbs: 43.9, fat: 4.8, sugar: 6.9, fiber: 5.9, fdcId: 2758995 },
  Semmeln: { kcal: 263, protein: 9.5, carbs: 50, fat: 2.8, sugar: 7.4, fiber: 2.2, fdcId: 2758993 },
  'Kräuter': { kcal: 36, protein: 3, carbs: 6.3, fat: 0.8, sugar: 0.9, fiber: 3.3, fdcId: 170416 },
}

export const NUTRITION_SOURCE = 'USDA FoodData Central'

/**
 * Übliches Gewicht pro Stück (essbarer Teil, mittlere Größe) fürs Kalorien-Tagebuch.
 * Richtwerte, in der App als „≈“ angezeigt; man kann jederzeit auf Gramm umstellen.
 */
export const FRESH_PIECES: Record<string, Piece> = {
  Tomaten: { label: 'Stk', grams: 120 },
  Gurke: { label: 'Stk', grams: 300 },
  Paprika: { label: 'Stk', grams: 150 },
  Karotten: { label: 'Stk', grams: 60 },
  Zucchini: { label: 'Stk', grams: 200 },
  Zwiebeln: { label: 'Stk', grams: 110 },
  Kartoffeln: { label: 'Stk', grams: 170 },
  Avocado: { label: 'Stk', grams: 140 },
  'Äpfel': { label: 'Stk', grams: 180 },
  Bananen: { label: 'Stk', grams: 120 },
  Zitronen: { label: 'Stk', grams: 80 },
  Joghurt: { label: 'Becher', grams: 180 },
  Eier: { label: 'Stk', grams: 50 },
  Brot: { label: 'Scheibe', grams: 45 },
  Semmeln: { label: 'Stk', grams: 55 },
}

/** Flüssig (Nährwerte pro 100 ml) */
export const FRESH_LIQUIDS = new Set(['Milch'])

/** Passendes frisches Lebensmittel zu einem Namen finden (z. B. für Emoji/Haltbarkeit) */
export function findFreshFood(name: string): FreshFood | undefined {
  const n = name.toLowerCase()
  return FRESH_FOODS.find((f) => {
    const base = f.name.toLowerCase().replace(/(n|en|e)$/, '')
    return n.includes(base) || f.name.toLowerCase().includes(n)
  })
}
