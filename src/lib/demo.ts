import { CATEGORIES } from '../data/categories'
import { insertItems, insertShopping } from './store'
import type { CategoryKey, Item, Location, ShoppingEntry } from '../types'
import { addDays, todayISO } from './date'

// Beispieldaten für die Präsentation: ein gut gefüllter Kühlschrank mit ein paar Dringlichkeiten.
// Keine eigenen Nährwerte: frische Lebensmittel bekommen die USDA-Werte über den genauen Namen
// (wie überall in der App), alle anderen haben bewusst keine Werte.
type Demo = [name: string, emoji: string, cat: CategoryKey, days: number, qty: number, unit: string, loc?: Location]

const DEMO_ITEMS: Demo[] = [
  ['Joghurt Natur', '🥣', 'milch', 0, 2, 'Stk'],
  ['Hühnerbrust', '🍗', 'fleisch', 1, 300, 'g'],
  ['Spinat', '🌿', 'gemuese', 1, 200, 'g'],
  ['Tomaten', '🍅', 'gemuese', 2, 5, 'Stk', 'vorrat'],
  ['Bananen', '🍌', 'obst', 2, 3, 'Stk', 'vorrat'],
  ['Feta', '🧀', 'kaese', 3, 200, 'g'],
  ['Milch', '🥛', 'milch', 4, 1, 'l'],
  ['Paprika', '🫑', 'gemuese', 5, 2, 'Stk'],
  ['Zucchini', '🥒', 'gemuese', 6, 1, 'Stk'],
  ['Eier', '🥚', 'eier', 14, 6, 'Stk'],
  ['Gouda', '🧀', 'kaese', 18, 250, 'g'],
  ['Butter', '🧈', 'milch', 25, 1, 'Stk'],
  ['Zwiebeln', '🧅', 'gemuese', 30, 4, 'Stk', 'vorrat'],
  ['Kartoffeln', '🥔', 'gemuese', 25, 1, 'kg', 'vorrat'],
  ['Spaghetti', '🍝', 'trocken', 300, 500, 'g', 'vorrat'],
  ['Reis', '🍚', 'trocken', 400, 1, 'kg', 'vorrat'],
  ['Passierte Tomaten', '🥫', 'konserven', 200, 1, 'Pkg', 'vorrat'],
  ['Tiefkühl-Erbsen', '🫛', 'tiefkuehl', 120, 450, 'g', 'gefrierschrank'],
]

export async function loadDemoData() {
  const today = todayISO()
  const now = new Date()
  const items: Item[] = DEMO_ITEMS.map(([name, emoji, category, days, quantity, unit, loc]) => ({
    name, emoji, category, quantity, unit,
    location: loc ?? CATEGORIES[category].location,
    expiryDate: addDays(today, days),
    addedAt: new Date(now.getTime() - 3 * 86_400_000).toISOString(),
    price: CATEGORIES[category].price,
    status: 'aktiv',
  }))

  // Ein paar bereits gerettete / weggeworfene Produkte für die Statistik
  const closed: [string, string, CategoryKey, 'verbraucht' | 'weggeworfen'][] = [
    ['Salat', '🥬', 'gemuese', 'verbraucht'],
    ['Brot', '🍞', 'brot', 'verbraucht'],
    ['Erdbeeren', '🍓', 'obst', 'verbraucht'],
    ['Schinken', '🥓', 'fleisch', 'verbraucht'],
    ['Topfen', '🥣', 'milch', 'verbraucht'],
    ['Gurke', '🥒', 'gemuese', 'weggeworfen'],
  ]
  for (const [name, emoji, category, status] of closed) {
    items.push({
      name, emoji, category, quantity: 1, unit: 'Stk', location: CATEGORIES[category].location,
      expiryDate: addDays(today, 1), addedAt: now.toISOString(), price: CATEGORIES[category].price,
      status, closedAt: now.toISOString(),
    })
  }

  const shopping: ShoppingEntry[] = [
    ['Haferflocken', 'trocken'], ['Kokosmilch', 'konserven'], ['Brokkoli', 'gemuese'], ['Joghurt', 'milch'],
  ].map(([name, category]) => ({
    name, category: category as CategoryKey, checked: false, source: 'manuell', createdAt: now.toISOString(),
  }))

  // Über store, damit die Beispieldaten in einer WG auch bei den anderen ankommen
  await insertItems(items)
  await insertShopping(shopping)
}
