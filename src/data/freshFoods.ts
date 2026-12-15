import type { CategoryKey, Location } from '../types'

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

/** Passendes frisches Lebensmittel zu einem Namen finden (z. B. für Emoji/Haltbarkeit) */
export function findFreshFood(name: string): FreshFood | undefined {
  const n = name.toLowerCase()
  return FRESH_FOODS.find((f) => {
    const base = f.name.toLowerCase().replace(/(n|en|e)$/, '')
    return n.includes(base) || f.name.toLowerCase().includes(n)
  })
}
