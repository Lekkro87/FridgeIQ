import { daysUntil } from './date'

// Ampel-System: grün = lange haltbar, gelb = 1–3 Tage, rot = heute fällig / abgelaufen
export type Ampel = 'gruen' | 'gelb' | 'rot'

export function ampel(expiryDate: string): Ampel {
  const d = daysUntil(expiryDate)
  if (d <= 0) return 'rot'
  if (d <= 3) return 'gelb'
  return 'gruen'
}

export function expiryText(expiryDate: string): string {
  const d = daysUntil(expiryDate)
  if (d < -1) return `seit ${-d} Tagen abgelaufen`
  if (d === -1) return 'seit gestern abgelaufen'
  if (d === 0) return 'heute fällig'
  if (d === 1) return 'noch 1 Tag'
  return `noch ${d} Tage`
}

/** Kurzform für den Countdown-Baustein: große Zahl + kleines Wort */
export function countdown(expiryDate: string): { value: string; label: string } {
  const d = daysUntil(expiryDate)
  if (d < 0) return { value: '!', label: 'abgelaufen' }
  if (d === 0) return { value: 'Heute', label: 'fällig' }
  if (d === 1) return { value: '1', label: 'Tag' }
  if (d > 60) return { value: String(Math.round(d / 30)), label: 'Monate' }
  return { value: String(d), label: 'Tage' }
}

export const AMPEL_STYLES: Record<Ampel, { dot: string; soft: string; strong: string; text: string }> = {
  gruen: { dot: 'bg-gruen', soft: 'bg-gruen-hell text-wald', strong: 'bg-gruen text-white', text: 'text-gruen' },
  gelb: { dot: 'bg-gelb', soft: 'bg-gelb-hell text-[#8A5A12]', strong: 'bg-gelb text-white', text: 'text-gelb' },
  rot: { dot: 'bg-tomate', soft: 'bg-tomate-hell text-tomate', strong: 'bg-tomate text-white', text: 'text-tomate' },
}
