import type { ReactNode } from 'react'
import { DrawnCheck } from './DrawnCheck'

/** Runder Haken. Ersetzt CheckCircle in ui.tsx, gleiche Größe und Farben. */
export function CheckCircle({ checked }: { checked: boolean }) {
  return <span className="anim-circle" data-checked={checked || undefined}><DrawnCheck /></span>
}

/** Text, durch den beim Abhaken ein Strich gezogen wird. */
export function StrikeText({ done, children }: { done: boolean; children: ReactNode }) {
  return <span className="anim-strike" data-done={done || undefined}>{children}</span>
}
