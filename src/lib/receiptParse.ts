import { CATEGORIES } from '../data/categories.ts'
import { FRESH_FOODS, FRESH_NUTRITION, NUTRITION_SOURCE, findFreshFood } from '../data/freshFoods.ts'
import type { CategoryKey, Food, Item, Location, Nutrition, ScannedReceipt } from '../types'
import { addDays } from './date.ts'
import { findSame, mergeByDefault, normName, type StockItem } from './stock.ts'

// Rechenregeln für „Rechnung scannen“: Positionen den Lebensmitteln der App zuordnen,
// doppelte Zeilen zusammenfassen und erkennen, ob es schon im Vorrat ist.
// Ohne Datenbank, damit man sie einfach testen kann (scripts/test-receipt.ts).

/** Eine Zeile der Prüfliste (noch nicht gespeichert) */
export interface ReviewLine {
  key: string
  /** soll in den Vorrat (Pfand, Tüten usw. sind anfangs abgewählt) */
  include: boolean
  name: string
  brand?: string
  /** Text genau wie auf dem Beleg */
  raw: string
  emoji: string
  category: CategoryKey
  quantity: number
  unit: string
  /** bezahlter Betrag der Zeile in €, null = unbekannt */
  price: number | null
  /** Vorschlag aus der typischen Haltbarkeit, vom Nutzer änderbar */
  expiryDate: string
  location: Location
  food: boolean
  /** gleiches Lebensmittel ist schon im Vorrat, z. B. „1 l“ */
  inStock?: string
  /** dazu passendes Produkt im Vorrat (gleicher Ort, Einheit umrechenbar) und ob die Menge dazugezählt wird */
  mergeId?: number
  merge?: boolean
  /** Nährwerte pro 100 g/ml: frisches Lebensmittel (USDA) oder Vorschlag aus Open Food Facts */
  nutrition?: Nutrition
  nutritionSource?: string
  /** Nährwerte werden gerade online gesucht / es wurde nichts Passendes gefunden */
  nutritionStatus?: 'suchen' | 'keine'
}

export { normName }

const round = (n: number) => Math.round(n * 1000) / 1000

/** Name ohne Plural-Endung, z. B. „Tomaten“ → „tomat“ */
const stem = (name: string) => normName(name).replace(/(n|en|e)$/, '')

/** Nährwerte eines frischen Lebensmittels, nur bei gleichem Namen („Vollmilch“ ist nicht „Milch“) */
export function freshNutrition(name: string): Nutrition | undefined {
  const fresh = FRESH_FOODS.find((f) => stem(f.name) === stem(name))
  const n = fresh && FRESH_NUTRITION[fresh.name]
  if (n?.kcal == null) return undefined
  const { fdcId: _, ...values } = n
  return values
}

/** Wörter eines Namens in Vergleichsform: „Hähnchen-Brust, frisch“ → ['haehnchen', 'brust', 'frisch'] */
const words = (name: string) => name.split(/[^\p{L}\p{N}]+/u).map(normName).filter((w) => w.length >= 2)

/** Varianten mit ganz anderen Nährwerten nur nehmen, wenn sie auch auf dem Beleg stehen */
const DIET = ['zero', 'light', 'leicht', 'zuckerfrei', 'diet']

/**
 * Bester Treffer der Online-Suche für eine Position. Alle Wörter vom Beleg müssen im Produktnamen vorkommen
 * („Eistee Pfirsich“ passt zu „Pfirsich Eistee“), höchstens 2 Wörter mehr („Makrelen-Filets in Tomatensauce“
 * ist keine Tomatensauce), keine Zero-/Light-Variante. Gleiche Marke zuerst, dann der kürzeste Name.
 * Passt nichts: kein Treffer (lieber keine Nährwerte als falsche).
 */
export function pickProduct(line: { name: string; brand?: string }, foods: Food[]): Food | undefined {
  const want = words(line.name)
  if (normName(line.name).length < 3 || !want.length) return undefined
  const brand = normName(line.brand ?? '')
  const scored = foods.flatMap((f, index) => {
    const have = words(f.name)
    if (!want.every((w) => have.some((h) => h.includes(w)))) return []
    const extra = have.filter((h) => !want.some((w) => h.includes(w)))
    if (extra.length > 2 || extra.some((h) => DIET.includes(h))) return []
    const sameBrand = !!brand && normName(f.brand ?? '').includes(brand)
    return [{ f, rank: (sameBrand ? 0 : 100) + extra.length * 10 + index / 1000 }]
  })
  return scored.sort((a, b) => a.rank - b.rank)[0]?.f
}

/** Quellenangabe für einen Online-Treffer, z. B. „Open Food Facts: Eistee Pfirsich (Spar)“ */
export const productSource = (f: Food) => `Open Food Facts: ${f.name}${f.brand ? ` (${f.brand})` : ''}`

/** 1.5, 'kg' → „1,5 kg“ */
export function formatQuantity(quantity: number, unit: string): string {
  return `${String(round(quantity)).replace('.', ',')} ${unit}`
}

/** Positionen des Belegs → Zeilen der Prüfliste (gleiche Produkte zusammengefasst) */
/** `bought` = Kaufdatum, ab dem die Haltbarkeit geschätzt wird */
export function toReviewLines(receipt: ScannedReceipt, stock: StockItem[], bought: string): ReviewLine[] {
  const lines = new Map<string, ReviewLine>()
  for (const item of receipt.items) {
    // Frisches Lebensmittel der App nur nehmen, wenn auch die Kategorie passt
    // (sonst würde „Tomatensauce“ wie frische Tomaten behandelt)
    const fresh = findFreshFood(item.name)
    const match = fresh && fresh.category === item.category ? fresh : undefined
    const cat = CATEGORIES[item.category]
    const nutrition = match && freshNutrition(item.name)

    // Menge: mit Packungsgröße in g/kg/ml/l (2 × 500 g = 1000 g), sonst Stück
    let quantity = item.quantity
    let unit = 'Stk'
    if (item.amount != null && item.unit) {
      quantity = item.quantity * item.amount
      unit = item.unit
    }

    const brand = item.brand?.trim() || undefined
    const key = `${normName(item.name)}|${normName(brand ?? '')}|${unit}|${item.category}`
    const existing = lines.get(key)
    if (existing) {
      existing.quantity = round(existing.quantity + quantity)
      existing.price = existing.price != null && item.price != null ? round(existing.price + item.price) : null
      existing.raw += `\n${item.raw}`
      continue
    }
    lines.set(key, {
      key,
      include: item.food,
      name: item.name,
      brand,
      raw: item.raw,
      emoji: match?.emoji ?? cat.emoji,
      category: item.category,
      quantity: round(quantity),
      unit,
      price: item.price,
      expiryDate: addDays(bought, match?.days ?? cat.days),
      location: match?.location ?? cat.location,
      food: item.food,
      ...(nutrition ? { nutrition, nutritionSource: NUTRITION_SOURCE } : {}),
    })
  }

  // Schon im Vorrat? Hinweis, und bei passender Einheit am selben Ort: Menge dazuzählen anbieten
  // (lange Haltbares standardmäßig ja, Frisches als eigene Zeile mit eigenem Ablaufdatum)
  for (const line of lines.values()) {
    const same = stock.filter((s) => normName(s.name) === normName(line.name))
    if (same.length) line.inStock = same.map((s) => formatQuantity(s.quantity, s.unit)).join(' + ')
    const target = findSame(stock, line)
    if (target?.id != null) {
      line.mergeId = target.id
      line.merge = mergeByDefault(line.category)
    }
  }
  return [...lines.values()]
}

/**
 * Erkennungszeichen eines Belegs, um denselben Beleg nicht zweimal einzulesen:
 * Geschäft, Datum und Summe; fehlt etwas davon, die Positionen samt Preisen.
 */
export function receiptHash(receipt: ScannedReceipt): string {
  if (receipt.date && receipt.total != null) {
    return `${normName(receipt.store ?? '')}|${receipt.date}|${receipt.total.toFixed(2)}|${receipt.items.length}`
  }
  return receipt.items.map((i) => `${normName(i.raw || i.name)}:${i.price ?? ''}`).join('|')
}

/** Item für den Vorrat aus einer bestätigten Zeile */
export function lineToItem(line: ReviewLine, now: string, boughtAt?: string): Omit<Item, 'id'> {
  return {
    name: line.name.trim(),
    ...(line.brand?.trim() ? { brand: line.brand.trim() } : {}),
    emoji: line.emoji,
    category: line.category,
    quantity: line.quantity,
    unit: line.unit,
    location: line.location,
    expiryDate: line.expiryDate,
    addedAt: now,
    boughtAt: boughtAt ?? now.slice(0, 10),
    // echter Preis vom Beleg, sonst Schätzwert der Kategorie
    price: line.price != null && line.price >= 0 ? line.price : CATEGORIES[line.category].price,
    status: 'aktiv',
    ...(line.nutrition ? { nutrition: line.nutrition, nutritionSource: line.nutritionSource } : {}),
  }
}
