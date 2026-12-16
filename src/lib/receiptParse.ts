import { CATEGORIES } from '../data/categories.ts'
import { findFreshFood } from '../data/freshFoods.ts'
import type { CategoryKey, Item, Location, ScannedReceipt } from '../types'
import { addDays } from './date.ts'

// Rechenregeln für „Rechnung scannen“: Positionen den Lebensmitteln der App zuordnen,
// doppelte Zeilen zusammenfassen und erkennen, ob es schon im Vorrat ist.
// Ohne Datenbank, damit man sie einfach testen kann (scripts/test-receipt.ts).

/** Eine Zeile der Prüfliste (noch nicht gespeichert) */
export interface ReviewLine {
  key: string
  /** soll in den Vorrat (Pfand, Tüten usw. sind anfangs abgewählt) */
  include: boolean
  name: string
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
}

/** Vergleichsform eines Namens: klein, ohne Umlaute und Sonderzeichen */
export function normName(name: string): string {
  return name.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]/g, '')
}

const round = (n: number) => Math.round(n * 1000) / 1000

/** 1.5, 'kg' → „1,5 kg“ */
export function formatQuantity(quantity: number, unit: string): string {
  return `${String(round(quantity)).replace('.', ',')} ${unit}`
}

/** Positionen des Belegs → Zeilen der Prüfliste (gleiche Produkte zusammengefasst) */
export function toReviewLines(receipt: ScannedReceipt, stock: Pick<Item, 'name' | 'quantity' | 'unit'>[], today: string): ReviewLine[] {
  const lines = new Map<string, ReviewLine>()
  for (const item of receipt.items) {
    // Frisches Lebensmittel der App nur nehmen, wenn auch die Kategorie passt
    // (sonst würde „Tomatensauce“ wie frische Tomaten behandelt)
    const fresh = findFreshFood(item.name)
    const match = fresh && fresh.category === item.category ? fresh : undefined
    const cat = CATEGORIES[item.category]

    // Menge: mit Packungsgröße in g/kg/ml/l (2 × 500 g = 1000 g), sonst Stück
    let quantity = item.quantity
    let unit = 'Stk'
    if (item.amount != null && item.unit) {
      quantity = item.quantity * item.amount
      unit = item.unit
    }

    const key = `${normName(item.name)}|${unit}|${item.category}`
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
      raw: item.raw,
      emoji: match?.emoji ?? cat.emoji,
      category: item.category,
      quantity: round(quantity),
      unit,
      price: item.price,
      expiryDate: addDays(today, match?.days ?? cat.days),
      location: match?.location ?? cat.location,
      food: item.food,
    })
  }

  // Schon im Vorrat? (nur Hinweis, gespeichert wird trotzdem als neuer Einkauf)
  for (const line of lines.values()) {
    const same = stock.filter((s) => normName(s.name) === normName(line.name))
    if (same.length) line.inStock = same.map((s) => formatQuantity(s.quantity, s.unit)).join(' + ')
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
export function lineToItem(line: ReviewLine, now: string): Omit<Item, 'id'> {
  return {
    name: line.name.trim(),
    emoji: line.emoji,
    category: line.category,
    quantity: line.quantity,
    unit: line.unit,
    location: line.location,
    expiryDate: line.expiryDate,
    addedAt: now,
    // echter Preis vom Beleg, sonst Schätzwert der Kategorie
    price: line.price != null && line.price >= 0 ? line.price : CATEGORIES[line.category].price,
    status: 'aktiv',
  }
}
