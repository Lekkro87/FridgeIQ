import { RECIPE_INDEX } from '../lib/recipeMatch'
import type { Plan, Recipe } from '../types'

// Abo-Modelle (nur Demo/Vorschau: Auswahl wird lokal gespeichert, es gibt keine Zahlung).

export interface PlanInfo {
  name: string
  price: string
  features: string[]
  /** Funktion ist nur angekündigt (in der Demo noch nicht gebaut) */
  soon?: string[]
}

/** Anzahl der eingebauten Rezepte im Basis-Abo (eigene Rezepte zählen nicht) */
export const BASIS_RECIPE_LIMIT = 30

export const PLANS: Record<Plan, PlanInfo> = {
  basis: {
    name: 'FridgeIQ Basis',
    price: '4,99 €',
    features: [
      'Ablaufwarnungen für Lebensmittel',
      `${BASIS_RECIPE_LIMIT} Rezepte`,
      'Barcode-Scanner für Lebensmittel',
      'Digitale Lebensmittelliste',
      'Kalorienziel passend zu dir',
    ],
    soon: ['Kalorientracker: Tagebuch, was du gegessen hast'],
  },
  premium: {
    name: 'FridgeIQ Premium',
    price: '8,99 €',
    features: [
      'Alle Funktionen von Basis',
      'Alle 75 Rezepte',
      'Konservierungstipps für Lebensmittel',
      'Aufbewahrungstipps für Lebensmittel',
    ],
    soon: ['Einkaufsrechnung fotografieren: gekaufte Lebensmittel landen automatisch im Vorrat'],
  },
}

/** Im Basis-Abo nur die ersten Rezepte, eigene Rezepte immer */
export function recipeAllowed(recipe: Recipe, plan: Plan | undefined): boolean {
  if (plan !== 'basis' || recipe.own) return true
  return (RECIPE_INDEX.get(recipe.id) ?? Infinity) < BASIS_RECIPE_LIMIT
}

/** Tipps zum Lagern und Haltbarmachen gibt es nur in Premium (oder ohne gewähltes Abo) */
export const tipsAllowed = (plan: Plan | undefined) => plan !== 'basis'
