import recipesJson from '../data/recipes.json' with { type: 'json' }
import type { Item, Recipe, RecipeIngredient } from '../types'
import { daysUntil } from './date.ts'

export const RECIPES = recipesJson as Recipe[]

/** Position jedes eingebauten Rezepts (für die Rezept-Grenze im Basis-Abo) */
export const RECIPE_INDEX = new Map(RECIPES.map((r, i) => [r.id, i]))

/** Kleinbuchstaben + Umlaute vereinheitlichen, damit „Käse“ = „kaese“ */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
}

/** Passt ein Kühlschrank-Produkt zu einer Rezept-Zutat? */
export function itemMatches(item: Item, ing: RecipeIngredient): boolean {
  const name = normalize(item.name)
  return ing.match.split('|').some((k) => name.includes(normalize(k.trim())))
}

export interface RecipeMatch {
  recipe: Recipe
  /** Zu jeder Zutat das passende Produkt (falls vorhanden) */
  found: { ing: RecipeIngredient; item?: Item }[]
  have: number
  total: number
  /** Kleinste Resthaltbarkeit der verwendeten Produkte (für „bald ablaufend zuerst“) */
  urgency: number
  usesUrgent: boolean
}

export function matchRecipe(recipe: Recipe, active: Item[]): RecipeMatch {
  // Ablaufende Produkte zuerst verwenden
  const sorted = [...active].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
  const found = recipe.ingredients.map((ing) => ({ ing, item: sorted.find((it) => itemMatches(it, ing)) }))
  const counted = found.filter((f) => !f.ing.basic)
  const have = counted.filter((f) => f.item).length
  const days = found.filter((f) => f.item).map((f) => daysUntil(f.item!.expiryDate))
  const urgency = days.length ? Math.min(...days) : 999
  return { recipe, found, have, total: counted.length, urgency, usesUrgent: urgency <= 3 }
}

/** Anteil der vorhandenen Zutaten (0 bis 1) */
const share = (m: RecipeMatch) => (m.total ? m.have / m.total : 0)

/**
 * Rezepte sortiert: bald ablaufende Zutaten zuerst, dann nach Anteil vorhandener Zutaten.
 * `own` sind die selbst importierten Rezepte, sie werden mit abgeglichen.
 */
export function suggestRecipes(active: Item[], own: Recipe[] = []): RecipeMatch[] {
  return [...own, ...RECIPES].map((r) => matchRecipe(r, active)).sort((a, b) => {
    if (a.usesUrgent !== b.usesUrgent) return a.usesUrgent ? -1 : 1
    if (a.usesUrgent && b.usesUrgent && a.urgency !== b.urgency) return a.urgency - b.urgency
    return share(b) - share(a) || b.have - a.have
  })
}

/** Rezepte, die ein bestimmtes Produkt verwenden („Rette es!“) */
export function recipesForItem(item: Item, active: Item[], own: Recipe[] = []): RecipeMatch[] {
  return [...own, ...RECIPES].filter((r) => r.ingredients.some((ing) => itemMatches(item, ing)))
    .map((r) => matchRecipe(r, active))
    .sort((a, b) => share(b) - share(a))
}

/**
 * Rezeptbild in passender Größe. Unsplash-Bilder können über die Adresse verkleinert
 * werden, das spart Datenvolumen (kleine Vorschau in der Liste, großes Bild im Rezept).
 */
export function sizedImage(url: string, width: number): string {
  if (!url.startsWith('https://images.unsplash.com/')) return url
  const u = new URL(url)
  u.searchParams.set('w', String(width))
  u.searchParams.set('q', '70')
  u.searchParams.set('fit', 'crop')
  u.searchParams.set('auto', 'format')
  return u.toString()
}
