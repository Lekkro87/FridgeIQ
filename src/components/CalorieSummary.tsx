import { Target } from 'lucide-react'
import { Link } from 'react-router'
import { CalorieRing, MacroBar } from '../animations/CalorieParts'
import { Group } from './ui'
import type { Totals } from '../lib/diary'
import { formatNumber } from '../lib/nutritionGoal'

// Tagesübersicht fürs Kalorien-Tagebuch: Ring mit verbleibenden kcal und Balken für die Nährwerte.
// Zeigt nur gespeicherte Einträge; ohne Kalorienziel gibt es keinen Ring, nur die Summe.

// Ring und Balken liegen in animations/: sie wachsen sichtbar vom alten zum neuen Wert
export { CalorieRing, MacroBar }

/** Ganze Tageskarte: Ring, gegessen/Ziel und die drei Nährwerte */
export function DaySummary({ id, loading, totals, goal, macros, label = 'Heute gegessen' }: {
  /** Konto + Tag, damit sich der Ring den alten Wert merkt */
  id: string; loading?: boolean
  totals: Totals; goal?: number; label?: string; macros?: { protein: number; carbs: number; fat: number }
}) {
  return (
    <Group className="p-4">
      {goal ? (
        <div className="flex items-center gap-5">
          <CalorieRing id={id} eaten={loading ? undefined : totals.kcal} goal={goal} />
          <div className="min-w-0 flex-1 space-y-2">
            <Figure label="Gegessen" value={totals.kcal} />
            <Figure label="Tagesziel" value={goal} />
          </div>
        </div>
      ) : (
        <div>
          <p className="text-[13px] text-muted">{label}</p>
          <p className="text-[34px] font-bold leading-tight tabular-nums">{formatNumber(totals.kcal)} <span className="text-[17px] font-semibold text-muted">kcal</span></p>
          <Link to="/ziel" className="mt-1 inline-flex items-center gap-1.5 text-[15px] font-medium text-brand">
            <Target size={16} /> Kalorienziel festlegen
          </Link>
        </div>
      )}
      <div className="mt-4 grid grid-cols-3 gap-3">
        <MacroBar id={id} label="Eiweiß" value={loading ? undefined : totals.protein} goal={macros?.protein} color="bg-protein" />
        <MacroBar id={id} label="Kohlenh." value={loading ? undefined : totals.carbs} goal={macros?.carbs} color="bg-carbs" />
        <MacroBar id={id} label="Fett" value={loading ? undefined : totals.fat} goal={macros?.fat} color="bg-fat" />
      </div>
    </Group>
  )
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-[13px] text-muted">{label}</p>
      <p className="text-[22px] font-bold leading-tight tabular-nums">{formatNumber(value)} <span className="text-[15px] font-semibold text-muted">kcal</span></p>
    </div>
  )
}
