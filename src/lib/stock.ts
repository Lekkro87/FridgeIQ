import { CATEGORIES } from '../data/categories.ts'
import type { CategoryKey, Item, Location } from '../types'
import { addDays } from './date.ts'

// Rechenregeln für den digitalen Vorrat: Einheiten umrechnen, Packungsgröße lesen und
// gleiche Produkte nach dem Einkauf zusammenrechnen. Ohne Datenbank, damit man sie
// einfach testen kann (scripts/test-stock.ts).

/** Einheiten im Vorrat (g/kg/ml/l zum Rechnen, Stk/Pkg/Bund zum Zählen) */
export const UNITS = ['g', 'kg', 'ml', 'l', 'Stk', 'Pkg', 'Bund']

/** Umrechnung in die Grundeinheit: 1 kg = 1000 g, 1 l = 1000 ml */
const FACTOR: Record<string, [number, string]> = { g: [1, 'g'], kg: [1000, 'g'], ml: [1, 'ml'], l: [1000, 'ml'] }

const round = (n: number) => Math.round(n * 1000) / 1000

/** Vergleichsform eines Namens: klein, ohne Umlaute und Sonderzeichen */
export function normName(name: string): string {
  return name.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]/g, '')
}

/** Menge in eine andere Einheit derselben Art umrechnen (500 g → 0,5 kg). Passt nicht zusammen: undefined */
export function convert(quantity: number, from: string, to: string): number | undefined {
  if (from === to) return quantity
  const a = FACTOR[from]
  const b = FACTOR[to]
  if (!a || !b || a[1] !== b[1]) return undefined
  return round((quantity * a[0]) / b[0])
}

/** Packungsgröße von Open Food Facts lesen: „500 g“ → 500 g, „1,5 l“ → 1,5 l, „4 x 125 g“ → 500 g, „33 cl“ → 330 ml */
export function packageAmount(text?: string): { quantity: number; unit: string } | undefined {
  if (!text) return undefined
  const m = text.toLowerCase().replace(',', '.').match(/(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kg|g|gr|l|cl|ml)\b/)
  if (!m) return undefined
  let quantity = Number(m[2]) * (m[1] ? Number(m[1]) : 1)
  let unit = m[3] === 'gr' ? 'g' : m[3]
  if (unit === 'cl') { quantity *= 10; unit = 'ml' }
  quantity = round(quantity)
  return quantity > 0 && quantity <= 20000 ? { quantity, unit } : undefined
}

/** Zum Rechnen passende Schrittweite der +/−-Knöpfe (kg und l in halben Schritten) */
export function stepFor(unit: string): number | undefined {
  return unit === 'kg' || unit === 'l' ? 0.5 : undefined
}

export type StockItem = Pick<Item, 'name' | 'quantity' | 'unit' | 'location' | 'expiryDate'> & { id?: number; barcode?: string }

/**
 * Gleiches Produkt schon im Vorrat? Gleicher Barcode oder gleicher Name, am selben Ort
 * und mit einer Einheit, die sich umrechnen lässt. Bei mehreren: das, was zuerst abläuft.
 */
export function findSame<T extends StockItem>(
  stock: T[], want: { name: string; barcode?: string; unit: string; location: Location },
): T | undefined {
  const name = normName(want.name)
  if (!name) return undefined
  return stock
    .filter((s) => (want.barcode && s.barcode ? s.barcode === want.barcode : normName(s.name) === name)
      && s.location === want.location && convert(1, want.unit, s.unit) !== undefined)
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))[0]
}

/**
 * Vorschlag: lange Haltbares (Nudeln, Konserven, Getränke …) wird zusammengerechnet,
 * Frisches bekommt eine eigene Zeile mit eigenem Ablaufdatum.
 */
export function mergeByDefault(category: CategoryKey): boolean {
  return CATEGORIES[category].days > 30
}

/**
 * Neue Menge nach dem Dazuzählen, in der Einheit des vorhandenen Produkts.
 * Es bleibt das frühere Ablaufdatum, damit rechtzeitig gewarnt wird.
 */
export function mergeAmount(existing: StockItem, add: { quantity: number; unit: string; expiryDate: string }) {
  const extra = convert(add.quantity, add.unit, existing.unit) ?? 0
  return {
    quantity: round(existing.quantity + extra),
    expiryDate: add.expiryDate < existing.expiryDate ? add.expiryDate : existing.expiryDate,
  }
}

/**
 * Kaufdatum für einen Beleg: das Datum vom Beleg, wenn es in den letzten 30 Tagen liegt,
 * sonst heute (falsch gelesene Daten sollen nicht alles „abgelaufen“ machen).
 */
export function receiptBoughtAt(date: string | null | undefined, today: string): string {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return today
  return date <= today && date >= addDays(today, -30) ? date : today
}
