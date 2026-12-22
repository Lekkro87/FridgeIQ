import { RECIPE_INDEX } from '../lib/recipeMatch'
import type { Plan, PlanPeriod, Recipe } from '../types'

// Abo-Modelle (nur Demo/Vorschau: Auswahl wird lokal gespeichert, es gibt keine Zahlung).

export interface PlanInfo {
  name: string
  /** Kurzer Satz unter dem Namen */
  tagline: string
  /** Hinweis-Plakette auf der Karte (z. B. „Beliebt“) */
  badge?: string
  /** Preis pro Monat im Monatsabo (€) */
  monthly: number
  /** Rabatt im Jahresabo (0,25 = 25 %) */
  yearlyDiscount: number
  features: string[]
  /** Funktion ist nur angekündigt (in der Demo noch nicht gebaut) */
  soon?: string[]
}

/** Anzahl der eingebauten Rezepte im Basis-Abo (eigene Rezepte zählen nicht) */
export const BASIS_RECIPE_LIMIT = 30

export const PLANS: Record<Plan, PlanInfo> = {
  basis: {
    name: 'FridgeIQ Basis',
    tagline: 'Der günstige Einstieg',
    monthly: 2.99,
    yearlyDiscount: 0.15,
    features: [
      'Ablaufwarnungen für Lebensmittel',
      `${BASIS_RECIPE_LIMIT} Rezepte`,
      'Barcode-Scanner für Lebensmittel',
      'Digitale Lebensmittelliste',
      'Kalorienziel passend zu dir',
      'Kalorientracker: Tagebuch, was du gegessen hast',
      'Familie: bis zu 6 Personen teilen Vorrat und Einkaufsliste',
    ],
  },
  premium: {
    name: 'FridgeIQ Premium',
    tagline: 'Alles drin, auch die KI-Funktionen',
    badge: 'Alles drin',
    monthly: 6.99,
    yearlyDiscount: 0.25,
    features: [
      'Alle Funktionen von Basis',
      'Alle 100 Rezepte',
      'WG gründen: mit „Wem gehört das?“ und gemeinsamen eigenen Rezepten',
      'Konservierungstipps für Lebensmittel',
      'Aufbewahrungstipps für Lebensmittel',
      'Einkaufsrechnung fotografieren: gekaufte Lebensmittel landen nach dem Prüfen im Vorrat',
      'Kühlschrankfoto: die KI erkennt, was im Kühlschrank liegt, und trägt es nach dem Prüfen in den Vorrat ein',
      'KI-Rezepte: Claude schlägt ein Rezept aus deinem Vorrat vor, am liebsten mit dem, was bald abläuft',
    ],
  },
}

export const PERIODS: { value: PlanPeriod; label: string }[] = [
  { value: 'monat', label: 'Monatlich' },
  { value: 'jahr', label: 'Jährlich' },
]

const euro = (n: number) => `${n.toFixed(2).replace('.', ',')} €`
const cents = (n: number) => Math.round(n * 100) / 100
/** Auf ,99 runden (Preis wie im Laden): 80,91 → 80,99 */
const to99 = (n: number) => Math.floor(cents(n)) + 0.99

/**
 * Preis zum Anzeigen. Jahresabo: 12 Monate, abzüglich Rabatt (Basis 15 %, Premium 25 %).
 * Jahrespreise werden auf ,99 gerundet.
 * Beispiel Premium jährlich: 12 × 6,99 € = 83,88 € → 83,99 €, minus 25 % = 62,99 € (≈ 5,24 € pro Monat), Ersparnis 21,00 €.
 */
export interface PriceInfo {
  price: string
  unit: string
  perMonth?: string
  was?: string
  discount?: string
  /** Ersparnis gegenüber 12 Monatszahlungen, z. B. „Du sparst 21,00 €“ */
  saving?: string
}

export function planPrice(plan: Plan, period: PlanPeriod): PriceInfo {
  const { monthly, yearlyDiscount } = PLANS[plan]
  if (period === 'monat') return { price: euro(monthly), unit: 'pro Monat' }
  const full = to99(monthly * 12)
  const total = to99(full * (1 - yearlyDiscount))
  return {
    price: euro(total),
    unit: 'pro Jahr',
    perMonth: `entspricht ${euro(Math.floor((total / 12) * 100) / 100)} pro Monat`,
    // Nur mit Rabatt: alter Preis zum Durchstreichen und Rabatt in Prozent
    ...(yearlyDiscount > 0 ? { was: euro(full), discount: `−${Math.round(yearlyDiscount * 100)} %`, saving: `Du sparst ${euro(cents(full - total))}` } : {}),
  }
}

/** Im Basis-Abo nur die ersten Rezepte, eigene Rezepte immer */
export function recipeAllowed(recipe: Recipe, plan: Plan | undefined): boolean {
  if (plan !== 'basis' || recipe.own) return true
  return (RECIPE_INDEX.get(recipe.id) ?? Infinity) < BASIS_RECIPE_LIMIT
}

/** Eine WG gründen geht nur mit Premium (oder ohne gewähltes Abo). Beitreten geht immer. */
export const wgAllowed = (plan: Plan | undefined) => plan !== 'basis'

/** Tipps zum Lagern und Haltbarmachen gibt es nur in Premium (oder ohne gewähltes Abo) */
export const tipsAllowed = (plan: Plan | undefined) => plan !== 'basis'
