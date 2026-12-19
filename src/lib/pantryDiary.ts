import { FRESH_LIQUIDS, FRESH_NUTRITION, FRESH_PIECES, NUTRITION_SOURCE } from '../data/freshFoods.ts'
import type { DiaryEntry, Food, Item, Piece, StockLink } from '../types'
import { convert, packageAmount } from './stock.ts'

// Rechenregeln, die Vorrat und Kalorien-Tagebuch verbinden: Produkt aus dem Vorrat als
// Lebensmittel zum Eintragen, gegessene Menge in die Einheit des Vorrats umrechnen und abziehen.
// Ohne Datenbank, damit man sie einfach testen kann (scripts/test-pantry-diary.ts).

const round = (n: number) => Math.round(n * 1000) / 1000

/**
 * Produkt aus dem Vorrat als Lebensmittel fürs Tagebuch. Nährwerte: vom Produkt selbst
 * (Barcode/Rechnung), sonst vom frischen Lebensmittel mit genau diesem Namen (wie in der Produktansicht).
 * Ohne kcal-Angabe: undefined, dann fehlen die Werte und es wird nichts erfunden.
 * `packageText` = Packungsgröße vom gescannten Produkt (z. B. „400 g“), für die Einheit „Pkg“.
 */
export function foodFromItem(item: Item, packageText?: string): Food | undefined {
  const fresh = item.barcode ? undefined : FRESH_NUTRITION[item.name]
  const n = item.nutrition ?? fresh
  if (n?.kcal == null) return undefined
  const pkg = packageAmount(packageText)
  const liquid = item.unit === 'ml' || item.unit === 'l' || (pkg && (pkg.unit === 'ml' || pkg.unit === 'l'))
    || (!item.nutrition && FRESH_LIQUIDS.has(item.name))
  const base = liquid ? 'ml' : 'g'
  // Portion: Stückgewicht frischer Lebensmittel (Richtwert) bzw. Packungsgröße des Produkts
  let piece: Piece | undefined = item.barcode ? undefined : FRESH_PIECES[item.name]
  if (!piece && pkg) {
    const grams = convert(pkg.quantity, pkg.unit, base)
    if (grams) piece = { label: 'Packung', grams }
  }
  const usda = item.nutrition ? item.nutritionSource?.includes(NUTRITION_SOURCE) : true
  return {
    key: `vorrat-${item.uid}`, name: item.name, emoji: item.emoji, brand: item.brand, imageUrl: item.imageUrl,
    per100: { kcal: n.kcal, protein: n.protein, carbs: n.carbs, fat: n.fat, sugar: n.sugar, fiber: n.fiber },
    base, piece, source: usda && !item.barcode ? 'frisch' : 'produkt', barcode: item.barcode, stockUid: item.uid,
  }
}

/** Zählbare Einheit im Vorrat passt zur Portion? (Stk ↔ Stk/Becher, Pkg ↔ Packung; „Scheibe“ ≠ ganzes Brot) */
function pieceFits(stockUnit: string, piece?: Piece): piece is Piece {
  if (!piece) return false
  if (stockUnit === 'Stk') return piece.label === 'Stk' || piece.label === 'Becher'
  if (stockUnit === 'Pkg') return piece.label === 'Packung'
  return false
}

/**
 * Gegessene Menge in der Einheit des Vorrats. g/kg/ml/l werden umgerechnet,
 * Stk/Pkg nur über ein passendes Stück- bzw. Packungsgewicht.
 * Geht das nicht sicher (z. B. Vorrat in „Bund“ oder g gegen ml): undefined, dann wird nichts abgezogen.
 */
export function stockAmountFor(
  stockUnit: string,
  eaten: Pick<DiaryEntry, 'amount' | 'unit' | 'grams' | 'base' | 'piece'>,
): number | undefined {
  if (!(eaten.grams > 0)) return undefined
  const direct = convert(eaten.grams, eaten.base, stockUnit)
  if (direct !== undefined) return direct
  if (!pieceFits(stockUnit, eaten.piece)) return undefined
  const pieces = eaten.unit === 'portion' ? eaten.amount : eaten.grams / eaten.piece.grams
  return Math.round(pieces * 100) / 100
}

export interface StockPlan {
  /** neue Menge im Vorrat (nie unter 0), in `unit` */
  quantity: number
  unit: string
  /** wirklich abgezogen (höchstens so viel, wie da war) */
  taken: number
  /** Produkt danach als verbraucht markieren (Menge 0) */
  close: boolean
  /** Produkt war durch das Tagebuch verbraucht und hat jetzt wieder etwas: zurück in den Vorrat */
  reopen: boolean
  /** danach durch das Tagebuch verbraucht (für `StockLink.closed`) */
  closed: boolean
}

/**
 * Was passiert mit dem Produkt im Vorrat, wenn ein Tagebuch-Eintrag gespeichert, geändert oder gelöscht wird?
 * `before` = bisher abgezogen (wird zuerst zurückgebucht), `want` = jetzt abziehen (Einheit des Produkts).
 * undefined = Produkt nicht mehr nutzbar (weggeworfen oder von Hand als verbraucht markiert), nichts ändern.
 */
export function planStock(
  item: Pick<Item, 'quantity' | 'unit' | 'status'>,
  before: StockLink | undefined,
  want: number | undefined,
): StockPlan | undefined {
  const closedByDiary = item.status === 'verbraucht' && !!before?.closed
  if (item.status !== 'aktiv' && !closedByDiary) return undefined
  const back = before ? convert(before.taken, before.unit, item.unit) ?? 0 : 0
  const available = round(Math.max(0, item.quantity) + back)
  const taken = round(Math.min(Math.max(0, want ?? 0), available))
  const quantity = round(available - taken)
  const empty = taken > 0 && quantity <= 0
  const reopen = closedByDiary && quantity > 0
  return { quantity, unit: item.unit, taken, close: empty && !closedByDiary, reopen, closed: closedByDiary ? !reopen : empty }
}
