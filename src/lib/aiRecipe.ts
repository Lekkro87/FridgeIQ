import type { RecipeDraft } from './recipeImport'
import { daysUntil } from './date'
import { formatQuantity } from './receiptParse'
import { supabase } from './supabase'
import type { Item } from '../types'

// „KI-Rezept“: schickt den Vorrat (nur Name, Menge, Tage bis Ablauf) und einen Wunsch an api/recipe.ts
// und bekommt einen Rezept-Entwurf zurück. Gespeichert wird erst nach dem Prüfen im Rezept-Fenster.

/** Mahlzeiten für den Wunsch; Anteil am Tagesziel wie im Wochenplan (25/35/30 %, Snack 10 %) */
export const AI_MEALS = [
  { label: 'Frühstück', share: 0.25 },
  { label: 'Mittagessen', share: 0.35 },
  { label: 'Abendessen', share: 0.3 },
  { label: 'Snack', share: 0.1 },
] as const

export interface AiOptions {
  meal?: string
  /** Tagesziel in kcal (aus dem Profil): ergibt mit der Mahlzeit das Ziel pro Portion */
  kcalGoal?: number
  /** Titel schon gezeigter Vorschläge */
  avoid?: string[]
}

export async function suggestRecipe(wish: string, servings: number, stock: Item[], opts: AiOptions = {}): Promise<RecipeDraft> {
  if (!supabase) throw new Error('KI-Rezepte brauchen ein Konto. Es ist in dieser Version nicht eingerichtet.')
  const token = (await supabase.auth.getSession()).data.session?.access_token
  if (!token) throw new Error('Bitte melde dich an.')
  if (!navigator.onLine) throw new Error('Keine Internetverbindung. Dafür braucht es Internet.')

  // Bald Ablaufendes zuerst, höchstens 60 Produkte
  const items = [...stock]
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
    .slice(0, 60)
    .map((i) => ({ name: i.name, amount: formatQuantity(i.quantity, i.unit), days: daysUntil(i.expiryDate) }))

  let res: Response
  try {
    res = await fetch('/api/recipe', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({
        wish, servings, items, meal: opts.meal, avoid: opts.avoid,
        kcalTarget: kcalTarget(opts),
      }),
    })
  } catch {
    throw new Error('Keine Verbindung zum Server. Versuch es nochmal.')
  }
  const body = await res.json().catch(() => null) as { draft?: RecipeDraft; error?: string } | null
  if (!res.ok || !body?.draft || !Array.isArray(body.draft.ingredients)) {
    throw new Error(body?.error ?? 'Das Rezept konnte gerade nicht erstellt werden. Versuch es später nochmal.')
  }
  return body.draft
}

/** kcal pro Portion: Anteil der Mahlzeit am Tagesziel (nur mit Mahlzeit und Ziel, sonst keins) */
export function kcalTarget(opts: AiOptions): number | undefined {
  const share = AI_MEALS.find((m) => m.label === opts.meal)?.share
  return share && opts.kcalGoal ? Math.round((opts.kcalGoal * share) / 10) * 10 : undefined
}
