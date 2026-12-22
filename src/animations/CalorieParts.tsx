import { formatNumber } from '../lib/nutritionGoal'
import { useGrowingValue } from './useGrowingValue'

/** Kalorienring wie in CalorieSummary, wächst aber vom alten zum neuen Wert. */
export function CalorieRing({ id, eaten, goal, size = 132 }: { id: string; eaten: number | undefined; goal: number; size?: number }) {
  const shown = useGrowingValue(`${id}:kcal`, eaten)
  const stroke = size * 0.09
  const radius = (size - stroke) / 2
  const length = 2 * Math.PI * radius
  const over = shown > goal
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-fill" />
        <circle
          cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={length} strokeDashoffset={length * (1 - Math.min(shown / goal, 1))}
          className={`anim-ring ${over ? 'stroke-amber' : 'stroke-brand'}`}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <p className="font-bold leading-none tabular-nums" style={{ fontSize: size * 0.2 }}>{formatNumber(Math.round(Math.abs(goal - shown)))}</p>
        <p className="mt-1 text-[12px] leading-tight text-muted">{over ? 'kcal darüber' : 'kcal übrig'}</p>
      </div>
    </div>
  )
}

/** Nährwert-Balken. Bewegt sich per transform statt über die Breite. */
export function MacroBar({ id, label, value, goal, color }: { id: string; label: string; value: number | undefined; goal?: number; color: string }) {
  const shown = useGrowingValue(`${id}:${label}`, value)
  const part = goal ? Math.min(shown / goal, 1) : 0
  return (
    <div className="min-w-0">
      <p className="truncate text-[13px] font-medium">{label}</p>
      <p className="truncate text-[13px] tabular-nums text-muted">{formatNumber(Math.round(shown))}{goal ? ` / ${formatNumber(goal)}` : ''} g</p>
      {goal ? (
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-fill">
          <div className={`anim-bar h-full rounded-full ${color}`} style={{ transform: `translateX(${(part - 1) * 100}%)` }} />
        </div>
      ) : null}
    </div>
  )
}
