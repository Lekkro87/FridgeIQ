import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db, DEFAULT_SETTINGS } from '../db/db'
import { supabase } from './supabase'
import type { Deal } from './deals'
import type { Item, Member, PlanEntry, Recipe, Settings } from '../types'

// useLiveQuery: die Komponente aktualisiert sich automatisch, wenn sich die Datenbank ändert.

export function useActiveItems(): Item[] | undefined {
  return useLiveQuery(() => db.items.where('status').equals('aktiv').sortBy('expiryDate'), [])
}

export function useAllItems(): Item[] {
  return useLiveQuery(() => db.items.toArray(), []) ?? []
}

export function useSettings(): Settings | undefined {
  return useLiveQuery(async () => (await db.settings.get('app')) ?? DEFAULT_SETTINGS, [])
}

export function useShopping() {
  return useLiveQuery(() => db.shopping.toArray(), []) ?? []
}

/** Selbst importierte Rezepte, neueste zuerst */
export function useOwnRecipes(): Recipe[] {
  return useLiveQuery(() => db.recipes.orderBy('createdAt').reverse().toArray(), []) ?? []
}

/** Mitglieder der WG (leer, wenn man in keiner WG ist) */
export function useMembers(): Member[] {
  const members = useLiveQuery(() => db.members.toArray(), []) ?? []
  return members.sort((a, b) => (a.joinedAt ?? '').localeCompare(b.joinedAt ?? ''))
}

/** Anzeigename des Besitzers: Name, „Gemeinsam“ oder nichts (ohne WG) */
export function ownerName(ownerId: string | null | undefined, members: Member[]): string | undefined {
  if (ownerId === null) return 'Gemeinsam'
  if (!ownerId || !members.length) return undefined
  return members.find((m) => m.id === ownerId)?.name ?? 'ehem. Mitbewohner'
}

/** Farbe der Statusleiste (iPhone/Safari) für diese Seite setzen, beim Verlassen zurück */
export function useThemeColor(color: string) {
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    if (!meta) return
    const before = meta.getAttribute('content')
    meta.setAttribute('content', color)
    return () => { if (before) meta.setAttribute('content', before) }
  }, [color])
}

/** Wochenplan ab einem Tag (heutige und kommende Gerichte) */
export function usePlan(from: string): PlanEntry[] {
  return useLiveQuery(() => db.mealplan.where('date').aboveOrEqual(from).toArray(), [from]) ?? []
}

/** Aktuelle Aktionen aus Supabase (Tabelle `deals`). Ohne Supabase, Internet oder SQL: leere Liste. */
export function useDeals(): Deal[] {
  const [deals, setDeals] = useState<Deal[]>([])
  useEffect(() => {
    if (!supabase) return
    let alive = true
    supabase.from('deals').select('*').gte('valid_until', new Date().toISOString().slice(0, 10)).limit(500)
      .then(({ data, error }) => { if (alive && !error && data) setDeals(data as Deal[]) })
    return () => { alive = false }
  }, [])
  return deals
}
