import type { RecipeDraft } from './recipeImport'
import { daysUntil } from './date'
import { formatQuantity } from './receiptParse'
import { supabase } from './supabase'
import type { Item } from '../types'

// „KI-Rezept“: schickt den Vorrat (nur Name, Menge, Tage bis Ablauf) und einen Wunsch an api/recipe.ts
// und bekommt einen Rezept-Entwurf zurück. Gespeichert wird erst nach dem Prüfen im Rezept-Fenster.

export async function suggestRecipe(wish: string, servings: number, stock: Item[]): Promise<RecipeDraft> {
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
      body: JSON.stringify({ wish, servings, items }),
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
