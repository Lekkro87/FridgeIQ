import type { CategoryKey, Item } from '../types'
import { addDays, parseISO, toISO } from './date.ts'

// Statistik und Rettungs-Punkte. Ohne Datenbank, damit man es testen kann
// (scripts/test-savings.ts). „Gerettet“ = verbraucht am oder vor dem Ablaufdatum.

/** Punkte pro gerettetem Produkt. Weggeworfenes gibt keine Minuspunkte. */
export const POINTS_PER_RESCUE = 10

/** Stufen: ab dieser Punktzahl gilt der Name */
export const LEVELS = [
  { from: 0, name: 'Starter' },
  { from: 50, name: 'Aufsteiger' },
  { from: 150, name: 'Retter' },
  { from: 300, name: 'Küchenprofi' },
  { from: 600, name: 'Rettungsmeister' },
]

export function isRescued(item: Item): boolean {
  if (item.status !== 'verbraucht' || !item.closedAt) return false
  return item.closedAt.slice(0, 10) <= item.expiryDate
}

/** Montag der Woche, in der `iso` liegt */
export function weekStartOf(iso: string): string {
  const d = parseISO(iso)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return toISO(d)
}

export interface WeekBar {
  start: string // Montag
  rescued: number
  wasted: number
}

export interface Impact {
  rescuedCount: number
  rescuedValue: number
  wastedCount: number
  wastedValue: number
  /** Anteil gerettet an allem Erledigten (0–1), ohne Daten undefined */
  rate?: number
  points: number
  level: string
  /** Punkte bis zur nächsten Stufe und deren Name, auf der höchsten Stufe undefined */
  next?: { name: string; missing: number }
  /** Anteil am Weg zur nächsten Stufe (0–1) */
  progress: number
  weeks: WeekBar[]
  /** Tage seit dem letzten weggeworfenen Produkt (undefined, wenn noch nie etwas erledigt wurde) */
  daysWithoutWaste?: number
  /** Kategorie, in der am meisten weggeworfen wurde */
  topWasted?: { category: CategoryKey; count: number }
}

/** Alle Kennzahlen aus der Liste aller Produkte. `today` = JJJJ-MM-TT, `weekCount` = Wochen im Verlauf. */
export function impact(all: Item[], today: string, weekCount = 8): Impact {
  const rescued = all.filter(isRescued)
  const wasted = all.filter((i) => i.status === 'weggeworfen' && i.closedAt)
  const sum = (list: Item[]) => list.reduce((s, i) => s + (i.price || 0), 0)

  const points = rescued.length * POINTS_PER_RESCUE
  let li = 0
  LEVELS.forEach((l, i) => { if (points >= l.from) li = i })
  const nextLevel = LEVELS[li + 1]
  const progress = nextLevel ? (points - LEVELS[li].from) / (nextLevel.from - LEVELS[li].from) : 1

  // Verlauf: die letzten Wochen, die aktuelle zuletzt
  const thisWeek = weekStartOf(today)
  const weeks: WeekBar[] = []
  for (let n = weekCount - 1; n >= 0; n--) weeks.push({ start: addDays(thisWeek, -7 * n), rescued: 0, wasted: 0 })
  const bump = (list: Item[], key: 'rescued' | 'wasted') => {
    for (const i of list) {
      const w = weeks.find((x) => x.start === weekStartOf(i.closedAt!.slice(0, 10)))
      if (w) w[key]++
    }
  }
  bump(rescued, 'rescued')
  bump(wasted, 'wasted')

  const lastWaste = wasted.map((i) => i.closedAt!.slice(0, 10)).sort().pop()
  const anyClosed = rescued.length + wasted.length > 0
  const daysWithoutWaste = !anyClosed
    ? undefined
    : lastWaste
      ? Math.max(0, Math.round((parseISO(today).getTime() - parseISO(lastWaste).getTime()) / 86_400_000))
      : Math.max(0, Math.round((parseISO(today).getTime() - parseISO(rescued.map((i) => i.closedAt!.slice(0, 10)).sort()[0]).getTime()) / 86_400_000))

  const counts = new Map<CategoryKey, number>()
  for (const i of wasted) counts.set(i.category, (counts.get(i.category) ?? 0) + 1)
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]

  return {
    rescuedCount: rescued.length,
    rescuedValue: sum(rescued),
    wastedCount: wasted.length,
    wastedValue: sum(wasted),
    rate: anyClosed ? rescued.length / (rescued.length + wasted.length) : undefined,
    points,
    level: LEVELS[li].name,
    next: nextLevel ? { name: nextLevel.name, missing: nextLevel.from - points } : undefined,
    progress,
    weeks,
    daysWithoutWaste,
    topWasted: top ? { category: top[0], count: top[1] } : undefined,
  }
}
