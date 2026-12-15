import { daysUntil } from './date'

// Ampel-System: grün = lange haltbar, gelb = 1–3 Tage, rot = heute fällig / abgelaufen
export type Ampel = 'gruen' | 'gelb' | 'rot'

export function ampel(expiryDate: string): Ampel {
  const d = daysUntil(expiryDate)
  if (d <= 0) return 'rot'
  if (d <= 3) return 'gelb'
  return 'gruen'
}

/** Lange Form, z. B. „noch 2 Tage“ */
export function expiryText(expiryDate: string): string {
  const d = daysUntil(expiryDate)
  if (d < -1) return `seit ${-d} Tagen abgelaufen`
  if (d === -1) return 'seit gestern abgelaufen'
  if (d === 0) return 'heute fällig'
  if (d === 1) return 'noch 1 Tag'
  return `noch ${d} Tage`
}

/** Kurze Form für die Listen, z. B. „2 Tage“, „Heute“, „3 Mon.“ */
export function expiryShort(expiryDate: string): string {
  const d = daysUntil(expiryDate)
  if (d < 0) return 'Abgelaufen'
  if (d === 0) return 'Heute'
  if (d === 1) return 'Morgen'
  if (d > 60) return `${Math.round(d / 30)} Mon.`
  return `${d} Tage`
}

/** Farben je Ampelstufe: Punkt, weiche Pille, Textfarbe */
export const AMPEL_STYLES: Record<Ampel, { dot: string; pill: string; text: string }> = {
  rot: { dot: 'bg-red', pill: 'bg-red text-white', text: 'text-red' },
  gelb: { dot: 'bg-amber', pill: 'bg-amber-soft text-amber', text: 'text-amber' },
  gruen: { dot: 'bg-brand', pill: 'text-muted', text: 'text-brand' },
}
