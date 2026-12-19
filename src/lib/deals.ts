import { normalize } from './recipeMatch.ts'

/** Eine Aktion aus der Supabase-Tabelle `deals` */
export interface Deal {
  id: string
  store: string
  product: string
  keyword: string
  discount_percent: number | null
  price_text: string | null
  valid_from: string // YYYY-MM-DD
  valid_until: string // YYYY-MM-DD
}

/** Gilt die Aktion heute? (Datum als YYYY-MM-DD, Textvergleich reicht) */
export function isActive(d: Deal, today: string): boolean {
  return d.valid_from <= today && today <= d.valid_until
}

/** Aktionen, die zu einem Listeneintrag passen: Suchwort steckt im Namen (Umlaute egal) */
export function dealsFor(name: string, deals: Deal[], today: string): Deal[] {
  const n = normalize(name.trim())
  if (n.length < 3) return []
  return deals
    .filter((d) => isActive(d, today) && n.includes(normalize(d.keyword.trim())))
    // größter Rabatt zuerst
    .sort((a, b) => (b.discount_percent ?? 0) - (a.discount_percent ?? 0))
}

/** Kurztext, z. B. „Billa: −5 % auf Vollmilch“ oder „Spar: Vollmilch 1,29 €“ */
export function dealText(d: Deal): string {
  if (d.discount_percent) return `${d.store}: −${d.discount_percent} % auf ${d.product}`
  return `${d.store}: ${d.product}${d.price_text ? ` ${d.price_text}` : ''}`
}
