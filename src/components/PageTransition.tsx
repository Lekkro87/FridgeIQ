import { useEffect, useRef, type ReactNode } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router'
import { springAnim } from './ui'

// Seitenwechsel wie in einer iPhone-App:
// - Hauptseiten (Tableiste) blenden nur ein, andere Seiten schieben von rechts herein, zurück von links.
// - Auf Unterseiten: nach rechts wischen = zurück. Auf Hauptseiten: links/rechts wischen = nächster/vorheriger Bereich.
// Die Seite folgt dem Finger; weit oder schnell genug = wechseln, sonst federt sie zurück.
const TAB_ROOTS = ['/', '/kuehlschrank', '/tagebuch', '/rezepte', '/community']
const SWIPE_TABS = ['/', '/kuehlschrank', '/tagebuch', '/rezepte']   // Community ist ein Feed mit eigenem Wischen

/** Steckt der Finger in etwas, das selbst waagrecht scrollt oder getippt wird? Dann nicht eingreifen. */
function ownsHorizontal(el: Element | null): boolean {
  for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) {
    if (n.matches('input, textarea, select, video, [data-no-swipe]')) return true
    const s = getComputedStyle(n)
    if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && n.scrollWidth > n.clientWidth + 1) return true
  }
  return false
}

export function PageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const type = useNavigationType()
  const navigate = useNavigate()
  const pageRef = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  const enter = useRef<{ path: string; kind: string } | null>(null)   // Eintritts-Animation nach einem Wisch
  const x = useRef(0)
  const stop = useRef<() => void>(() => {})
  const path = useRef(pathname)
  path.current = pathname

  let kind = first.current ? '' : type === 'POP' ? 'page-back' : TAB_ROOTS.includes(pathname) ? 'page-fade' : 'page-push'
  if (enter.current?.path === pathname) kind = enter.current.kind
  useEffect(() => { first.current = false; enter.current = null }, [pathname])

  useEffect(() => {
    const apply = (v: number) => { x.current = v; if (pageRef.current) pageRef.current.style.left = `${v}px` }
    const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let t: { x0: number; y0: number; mode: 'wait' | 'h' | 'v'; samples: { t: number; x: number }[] } | null = null

    // Wohin führt ein Wisch nach rechts (+1) bzw. links (-1)? undefined = nirgends
    const targetFor = (dir: 1 | -1): { to: string | -1 } | undefined => {
      const p = path.current
      if (!TAB_ROOTS.includes(p)) return dir === 1 && (window.history.state?.idx ?? 0) > 0 ? { to: -1 } : undefined
      const i = SWIPE_TABS.indexOf(p)
      const next = SWIPE_TABS[i - dir]            // nach rechts wischen = Bereich links davon
      return i >= 0 && next ? { to: next } : undefined
    }

    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1 || document.body.style.overflow === 'hidden') { t = null; return }   // Fenster offen
      const tc = e.touches[0]
      const el = e.target as Element
      const edge = tc.clientX < 24                                   // ganz am Rand gewinnt immer
      if (!edge && (ownsHorizontal(el) || el.closest('[data-swipe-row]'))) { t = null; return }
      stop.current()
      t = { x0: tc.clientX, y0: tc.clientY, mode: 'wait', samples: [{ t: e.timeStamp, x: tc.clientX }] }
    }
    const move = (e: TouchEvent) => {
      if (!t || t.mode === 'v') return
      const tc = e.touches[0]
      const dx = tc.clientX - t.x0, dy = tc.clientY - t.y0
      if (t.mode === 'wait') {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
        // Nur eingreifen, wenn deutlich waagrecht und es dort ein Ziel gibt
        t.mode = Math.abs(dx) > Math.abs(dy) * 1.5 && (targetFor(dx > 0 ? 1 : -1) || SWIPE_TABS.includes(path.current)) ? 'h' : 'v'
        if (t.mode === 'v') return
      }
      if (e.cancelable) e.preventDefault()                            // ab jetzt scrollt der Browser nicht mehr
      t.samples.push({ t: e.timeStamp, x: tc.clientX }); if (t.samples.length > 6) t.samples.shift()
      const can = targetFor(dx > 0 ? 1 : -1)
      apply(can ? dx : (dx * 60 * 0.55) / (60 + 0.55 * Math.abs(dx)))   // ohne Ziel: Gummiband
    }
    const end = () => {
      const d = t; t = null
      if (!d || d.mode !== 'h') return
      const w = window.innerWidth
      const f = d.samples[0], l = d.samples[d.samples.length - 1]
      const v = l.t > f.t ? ((l.x - f.x) / (l.t - f.t)) * 1000 : 0
      const projected = x.current + (v / 1000) * 0.99 / 0.01          // wohin der Schwung führt
      const dir = projected > 0 ? 1 : -1
      const go = targetFor(dir)
      if (!go || Math.abs(projected) < w * 0.4) {                      // zu kurz: zurückfedern
        if (reduced()) { apply(0); return }
        stop.current = springAnim(x.current, 0, v, 0.8, apply); return
      }
      const finish = () => {
        if (go.to !== -1) enter.current = { path: go.to, kind: dir === -1 ? 'page-push' : 'page-back' }
        if (go.to === -1) navigate(-1); else navigate(go.to)
      }
      if (reduced()) { apply(dir * w); finish(); return }
      stop.current = springAnim(x.current, dir * w, v, 1, apply, finish)
    }

    document.addEventListener('touchstart', start, { passive: true })
    document.addEventListener('touchmove', move, { passive: false })
    document.addEventListener('touchend', end)
    document.addEventListener('touchcancel', end)
    return () => {
      document.removeEventListener('touchstart', start)
      document.removeEventListener('touchmove', move)
      document.removeEventListener('touchend', end)
      document.removeEventListener('touchcancel', end)
    }
  }, [navigate])

  return <div key={pathname} ref={pageRef} className={`relative ${kind}`}>{children}</div>
}
