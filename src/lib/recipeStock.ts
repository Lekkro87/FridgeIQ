import { FRESH_PIECES } from '../data/freshFoods.ts'
import type { Item, Piece, RecipeIngredient } from '../types'
import { stockAmountFor } from './pantryDiary.ts'
import { convert, packageAmount } from './stock.ts'

// Rechenregeln für „Gekocht!“: Rezeptmenge („3 Stk“, „200 g“) in die Einheit des Vorrats
// umrechnen, damit nur das abgezogen wird, was das Rezept braucht (3 von 6 Eiern statt alle).
// Ohne Datenbank, damit man sie einfach testen kann (scripts/test-recipe-stock.ts).

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75 }

// Wörter im Rezept → Einheit. „Dose“ und „Kugel“ passen im Vorrat zu Stk und Pkg.
const UNIT_WORDS: Record<string, string> = {
  g: 'g', gr: 'g', kg: 'kg', ml: 'ml', l: 'l',
  stk: 'Stk', 'stück': 'Stk', kopf: 'Stk', 'köpfe': 'Stk',
  pkg: 'Pkg', packung: 'Pkg', packungen: 'Pkg',
  dose: 'Dose', dosen: 'Dose', kugel: 'Dose', kugeln: 'Dose',
  bund: 'Bund',
}

/** Steht überhaupt eine Zahl in der Mengenangabe? („nach Geschmack“, „etwas“ → nein) */
export const hasNumber = (text: string) => /\d|[½¼¾]/.test(text)

/**
 * Mengenangabe aus dem Rezept lesen: „200 g“ → 200 g, „1 ½ Stk“ → 1,5 Stk, „2–3 Stk“ → 2 Stk
 * (lieber zu wenig als zu viel abziehen), „3“ → 3 Stk, „1 kleine Dose“ → 1 Dose.
 * Unbekannte Einheit („2 Zehen“, „1 EL“) oder „je 100 g“: undefined.
 */
export function parseRecipeAmount(text: string): { quantity: number; unit: string } | undefined {
  const t = text.trim().replace(/(\d),(\d)/g, '$1.$2')
  if (/^je\b/i.test(t)) return undefined
  const m = t.match(/^(\d+\s*\/\s*\d+|\d+(?:\.\d+)?)?\s*([½¼¾])?(?:\s*[–-]\s*[\d½¼¾.]+)?\s*(?:(?:kleine|große|grosse)[rn]?\s+)?([A-Za-zÄÖÜäöüß]+)?/)
  if (!m || (!m[1] && !m[2])) return undefined
  let quantity = FRACTIONS[m[2]] ?? 0
  if (m[1]) quantity += m[1].includes('/') ? Number(m[1].split('/')[0]) / Number(m[1].split('/')[1]) : Number(m[1])
  const unit = m[3] ? UNIT_WORDS[m[3].toLowerCase()] : 'Stk'
  return unit && quantity > 0 ? { quantity, unit } : undefined
}

/**
 * Rezeptmenge (schon auf die Portionen umgerechnet über `factor`) in der Einheit des Produkts.
 * g/kg/ml/l direkt, Stk über das Stückgewicht frischer Lebensmittel, Pkg über die Packungsgröße
 * (`packageText`, z. B. „400 g“). Geht das nicht sicher: undefined, dann wird nichts abgezogen.
 */
export function recipeStockAmount(
  item: Pick<Item, 'name' | 'unit' | 'barcode'>, amountText: string, factor: number, packageText?: string,
): number | undefined {
  const a = parseRecipeAmount(amountText)
  if (!a) return undefined
  const q = a.quantity * factor
  // Gleiche Zähleinheit: Stk ↔ Stk, Pkg ↔ Pkg, Bund ↔ Bund; eine Dose ist im Vorrat 1 Stk bzw. 1 Pkg
  if (a.unit === item.unit || (a.unit === 'Dose' && (item.unit === 'Stk' || item.unit === 'Pkg'))) {
    return Math.round(q * 100) / 100
  }
  // Sonst über das Gewicht rechnen
  const fresh = item.barcode ? undefined : FRESH_PIECES[item.name]
  const pkg = packageAmount(packageText)
  let base: 'g' | 'ml'
  let grams: number | undefined
  if (a.unit === 'Stk') {
    // „3 Stk Tomaten“ bei Tomaten in g: nur mit bekanntem Stückgewicht
    if (!fresh || (fresh.label !== 'Stk' && fresh.label !== 'Becher')) return undefined
    base = 'g'
    grams = q * fresh.grams
  } else {
    base = a.unit === 'ml' || a.unit === 'l' ? 'ml' : 'g'
    grams = convert(q, a.unit, base)
  }
  if (!grams) return undefined
  const pkgGrams = pkg ? convert(pkg.quantity, pkg.unit, base) : undefined
  const piece: Piece | undefined = item.unit === 'Pkg' ? (pkgGrams ? { label: 'Packung', grams: pkgGrams } : undefined) : fresh
  return stockAmountFor(item.unit, { amount: grams, unit: base, grams, base, piece })
}

export interface CookUse {
  item: Item
  /** abzuziehende Menge in der Einheit des Produkts; undefined = Menge nicht umrechenbar */
  take?: number
}

/**
 * Welche Produkte aus dem Vorrat ein Rezept verwendet und wie viel davon.
 * Mehrere Zutaten auf dasselbe Produkt werden zusammengezählt. Zutaten ohne Zahl („nach Geschmack“)
 * zählen nicht mit; ist eine Zahl da, aber die Einheit nicht umrechenbar („2 Zehen“), ist die Menge unbekannt.
 */
export function cookUses(
  found: { ing: RecipeIngredient; item?: Item }[], factor: number, packageOf: (item: Item) => string | undefined = () => undefined,
): CookUse[] {
  const uses = new Map<number, { item: Item; take: number; unknown: boolean; counted: boolean }>()
  for (const { ing, item } of found) {
    if (!item?.id) continue
    const u = uses.get(item.id) ?? { item, take: 0, unknown: false, counted: false }
    uses.set(item.id, u)
    if (!hasNumber(ing.amount)) continue
    const take = recipeStockAmount(item, ing.amount, factor, packageOf(item))
    if (take === undefined) u.unknown = true
    else { u.take += take; u.counted = true }
  }
  return [...uses.values()].map(({ item, take, unknown, counted }) => ({
    item, take: unknown || !counted ? undefined : Math.round(take * 1000) / 1000,
  }))
}
