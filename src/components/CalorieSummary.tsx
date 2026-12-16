import { Target } from 'lucide-react'
import { Link } from 'react-router'
import { Group } from './ui'
import type { Totals } from '../lib/diary'
import { formatNumber } from '../lib/nutritionGoal'

// Tagesübersicht fürs Kalorien-Tagebuch: Ring mit verbleibenden kcal und Balken für die Nährwerte.
// Zeigt nur gespeicherte Einträge; ohne Kalorienziel gibt es keinen Ring, nur die Summe.

/** Ring: Anteil gegessen vom Ziel, in der Mitte die verbleibenden kcal */
export function CalorieRing({ eaten, goal, size = 132 }: { eaten: number; goal: number; size?: number }) {
  const stroke = size * 0.09
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const share = Math.min(eaten / goal, 1)
  const over = eaten > goal
  const left = Math.abs(goal - eaten)
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-fill" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - share)}
          className={`${over ? 'stroke-amber' : 'stroke-brand'} transition-[stroke-dashoffset] duration-500`} />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <p className="font-bold leading-none tabular-nums" style={{ fontSize: size * 0.2 }}>{formatNumber(left)}</p>
        <p className="mt-1 text-[12px] leading-tight text-muted">{over ? 'kcal darüber' : 'kcal übrig'}</p>
      </div>
    </div>
  )
}

/** Balken für einen Nährwert (gegessen / Richtwert) */
export function MacroBar({ label, value, goal, color }: { label: string; value: number; goal?: number; color: string }) {
  const share = goal ? Math.min(value / goal, 1) : 0
  return (
    <div className="min-w-0">
      <p className="truncate text-[13px] font-medium">{label}</p>
      <p className="truncate text-[13px] tabular-nums text-muted">
        {formatNumber(Math.round(value))}{goal ? ` / ${formatNumber(goal)}` : ''} g
      </p>
      {goal ? (
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-fill">
          <div className={`h-full rounded-full ${color}`} style={{ width: `${share * 100}%` }} />
        </div>
      ) : null}
    </div>
  )
}

/** Ganze Tageskarte: Ring, gegessen/Ziel und die drei Nährwerte */
export function DaySummary({ totals, goal, macros, label = 'Heute gegessen' }: {
  totals: Totals; goal?: number; label?: string; macros?: { protein: number; carbs: number; fat: number }
}) {
  return (
    <Group className="p-4">
      {goal ? (
        <div className="flex items-center gap-5">
          <CalorieRing eaten={totals.kcal} goal={goal} />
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
        <MacroBar label="Eiweiß" value={totals.protein} goal={macros?.protein} color="bg-protein" />
        <MacroBar label="Kohlenh." value={totals.carbs} goal={macros?.carbs} color="bg-carbs" />
        <MacroBar label="Fett" value={totals.fat} goal={macros?.fat} color="bg-fat" />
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
