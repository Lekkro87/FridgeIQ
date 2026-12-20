import { useEffect, useRef, type ReactNode } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router'
import { springAnim } from './ui'

// Hauptseiten (Tableiste): nur überblenden. Alles andere schiebt von rechts herein,
// beim Zurückgehen von links. Vom linken Rand nach rechts wischen = zurück (wie am iPhone).
const TAB_ROOTS = ['/', '/kuehlschrank', '/tagebuch', '/rezepte', '/community']

export function PageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const type = useNavigationType()
  const navigate = useNavigate()
  const pageRef = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  const x = useRef(0)
  const stop = useRef<() => void>(() => {})
  const drag = useRef<{ x0: number; y0: number; mode: 'wait' | 'h' | 'v'; samples: { t: number; x: number }[] } | null>(null)

  const kind = first.current ? '' : type === 'POP' ? 'page-back' : TAB_ROOTS.includes(pathname) ? 'page-fade' : 'page-push'
  useEffect(() => { first.current = false }, [])

  // Zurückwischen nur, wenn es eine Seite davor in der App gibt und wir nicht auf einer Hauptseite sind
  const canBack = !TAB_ROOTS.includes(pathname) && (window.history.state?.idx ?? 0) > 0

  const apply = (v: number) => { x.current = v; if (pageRef.current) pageRef.current.style.left = `${v}px` }
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const down = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') return
    stop.current()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x0: e.clientX, y0: e.clientY, mode: 'wait', samples: [{ t: e.timeStamp, x: e.clientX }] }
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.mode === 'v') return
    const dx = e.clientX - d.x0
    if (d.mode === 'wait') {
      if (Math.abs(dx) < 8 && Math.abs(e.clientY - d.y0) < 8) return
      d.mode = Math.abs(dx) > Math.abs(e.clientY - d.y0) && dx > 0 ? 'h' : 'v'
      if (d.mode === 'v') return
    }
    d.samples.push({ t: e.timeStamp, x: e.clientX }); if (d.samples.length > 6) d.samples.shift()
    apply(Math.max(0, dx))
  }
  const up = () => {
    const d = drag.current; drag.current = null
    if (!d || d.mode !== 'h') return
    const w = window.innerWidth
    const f = d.samples[0], l = d.samples[d.samples.length - 1]
    const v = l.t > f.t ? ((l.x - f.x) / (l.t - f.t)) * 1000 : 0
    const end = x.current + (v / 1000) * 0.99 / 0.01               // wohin der Schwung führt
    const back = end > w * 0.4
    const target = back ? w : 0
    if (reduced()) { apply(target); if (back) navigate(-1); return }
    stop.current = springAnim(x.current, target, v, back ? 1 : 0.8, apply, () => { if (back) navigate(-1) })
  }

  return (
    <>
      <div key={pathname} ref={pageRef} className={`relative ${kind}`}>{children}</div>
      {canBack && (
        <div className="fixed inset-y-0 left-0 z-30 w-4" style={{ touchAction: 'none' }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      )}
    </>
  )
}
