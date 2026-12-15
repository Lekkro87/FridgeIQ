// Datums-Hilfen. Intern speichern wir Daten als "YYYY-MM-DD" (lokale Zeit).

export function todayISO(): string {
  return toISO(new Date())
}

export function toISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso)
  d.setDate(d.getDate() + days)
  return toISO(d)
}

export function addMonths(iso: string, months: number): string {
  const d = parseISO(iso)
  d.setMonth(d.getMonth() + months)
  return toISO(d)
}

/** TT.MM.JJJJ */
export function formatDate(iso: string): string {
  const d = parseISO(iso)
  return d.toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** z. B. „Fr., 18.12.“ */
export function formatShort(iso: string): string {
  const d = parseISO(iso)
  return d.toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit' })
}

/** Tage bis zum Datum (heute = 0, gestern = -1) */
export function daysUntil(iso: string): number {
  const today = parseISO(todayISO()).getTime()
  return Math.round((parseISO(iso).getTime() - today) / 86_400_000)
}

/** Montag der aktuellen Woche */
export function startOfWeekISO(): string {
  const d = parseISO(todayISO())
  const diff = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - diff)
  return toISO(d)
}

/** „1 Produkt“ / „3 Produkte“ */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

export function formatEuro(value: number): string {
  return value.toLocaleString('de-AT', { style: 'currency', currency: 'EUR' })
}
