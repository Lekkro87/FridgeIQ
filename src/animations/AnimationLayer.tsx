import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type CSSProperties, type ReactNode,
} from 'react'
import { DrawnCheck } from './DrawnCheck'
import { FLY_MS, reducedMotion, SLACK_MS } from './motion'

/*
 * Durchsichtige Ebene über der ganzen App. Weil sie außerhalb der Seiten und
 * Fenster liegt, laufen Animationen weiter, wenn sich ein Fenster schließt.
 *
 * Momente (Haken, Punkte, neue Stufe, Einkauf komplett) kommen in eine
 * Warteschlange und spielen nacheinander, nie gleichzeitig.
 */

type Point = { x: number; y: number }
/** Startpunkt: ein Element oder dessen vorher gemerkte Position. */
export type From = Element | DOMRect | null | undefined

type Moment =
  | { kind: 'check' }
  | { kind: 'points'; points: number; at?: Point }
  | { kind: 'level'; name: string }
  | { kind: 'shopping' }
type Flight = { id: number; from: Point; dx: number; dy: number; emoji: string; imageUrl?: string }

const MOMENT_MS: Record<Moment['kind'], number> = { check: 750, points: 950, level: 2200, shopping: 1700 }
const BADGE_MS = 750

export type Animations = {
  /** Emoji/Foto fliegt zum Vorrat-Symbol, dort erscheint ein kleiner Haken. */
  flyToPantry: (what: { from: From; emoji: string; imageUrl?: string }) => void
  /** Grüner Haken in der Mitte. */
  showCheck: () => void
  /** "+10 Punkte" schwebt hoch. Bei 0 Punkten passiert nichts. */
  showPoints: (points: number, from?: From) => void
  showLevelUp: (name: string) => void
  showShoppingDone: () => void
}

const Context = createContext<Animations | null>(null)
const BusyContext = createContext(false)

/** true, solange gerade ein Flug, Haken oder Moment zu sehen ist. */
export const useAnimationBusy = () => useContext(BusyContext)

export function useAnimations(): Animations {
  const value = useContext(Context)
  if (!value) throw new Error('useAnimations braucht <AnimationLayer> weiter oben in der App.')
  return value
}

const rectOf = (from: From) => (from instanceof Element ? from.getBoundingClientRect() : from)

export function AnimationLayer({ children }: { children: ReactNode }) {
  const layer = useRef<HTMLDivElement>(null)
  const nextId = useRef(0)
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
  const [flights, setFlights] = useState<Flight[]>([])
  const [badge, setBadge] = useState<{ id: number; at: Point } | null>(null)
  const [queue, setQueue] = useState<(Moment & { id: number })[]>([])
  const current = queue[0]

  const later = useCallback((ms: number, run: () => void) => {
    const timer = setTimeout(() => { timers.current.delete(timer); run() }, ms)
    timers.current.add(timer)
  }, [])
  useEffect(() => {
    const all = timers.current
    return () => { all.forEach(clearTimeout); all.clear() }
  }, [])

  // Aktuellen Moment nach seiner Dauer entfernen, dann rückt der nächste nach.
  const currentId = current?.id
  const currentKind = current?.kind
  useEffect(() => {
    if (currentId === undefined || !currentKind) return
    const timer = setTimeout(() => setQueue((q) => q.filter((m) => m.id !== currentId)), MOMENT_MS[currentKind] + SLACK_MS)
    return () => clearTimeout(timer)
  }, [currentId, currentKind])

  const api = useMemo<Animations>(() => {
    /** Mitte eines Rechtecks, gemessen ab der linken oberen Ecke der Ebene. */
    const center = (rect: DOMRect | null | undefined): Point | undefined => {
      const box = layer.current?.getBoundingClientRect()
      if (!box || !rect || !rect.width) return
      const point = { x: rect.left + rect.width / 2 - box.left, y: rect.top + rect.height / 2 - box.top }
      // Bei offener iPhone-Tastatur ist der sichtbare Bereich kleiner als die Seite.
      const view = window.visualViewport
      const bottom = Math.min(box.height, view ? view.offsetTop + view.height - box.top : box.height)
      return point.x >= 0 && point.x <= box.width && point.y >= 0 && point.y <= bottom ? point : undefined
    }

    const push = (moment: Moment) => setQueue((q) => {
      const waiting = q.slice(1)
      // Schnell hintereinander: Punkte zusammenzählen statt lange Schlange.
      if (moment.kind === 'points') {
        const open = waiting.find((m) => m.kind === 'points')
        if (open) return q.map((m) => (m === open && m.kind === 'points' ? { ...m, points: m.points + moment.points } : m))
      } else if (waiting.some((m) => m.kind === moment.kind)) {
        return q
      }
      return [...q, { ...moment, id: ++nextId.current }]
    })

    const showCheck = () => push({ kind: 'check' })

    return {
      showCheck,
      flyToPantry: ({ from, emoji, imageUrl }) => {
        // Foto weggescrollt oder unbekannt: aus der Mitte starten.
        const box = layer.current?.getBoundingClientRect()
        const start = center(rectOf(from)) ?? (box && { x: box.width / 2, y: box.height * 0.55 })
        const target = center(document.querySelector('[data-fly-target="vorrat"]')?.getBoundingClientRect())
        if (!start || !target || reducedMotion()) return showCheck()
        const id = ++nextId.current
        setFlights((all) => [...all, { id, from: start, dx: target.x - start.x, dy: target.y - start.y, emoji, imageUrl }])
        later(FLY_MS, () => {
          setFlights((all) => all.filter((f) => f.id !== id))
          setBadge({ id, at: target })
          later(BADGE_MS + SLACK_MS, () => setBadge((b) => (b?.id === id ? null : b)))
        })
      },
      showPoints: (points, from) => {
        if (points > 0) push({ kind: 'points', points, at: center(rectOf(from)) })
      },
      showLevelUp: (name) => push({ kind: 'level', name }),
      showShoppingDone: () => push({ kind: 'shopping' }),
    }
  }, [later])

  return (
    <Context.Provider value={api}>
      <BusyContext.Provider value={queue.length > 0 || flights.length > 0}>{children}</BusyContext.Provider>
      <div ref={layer} className="anim-layer">
        {flights.map((f) => (
          <div key={f.id} className="anim-at anim-fly" style={vars({ x: f.from.x, y: f.from.y, dx: f.dx, dy: f.dy })}>
            <div><FlyingThing emoji={f.emoji} imageUrl={f.imageUrl} /></div>
          </div>
        ))}
        {badge && (
          <div key={badge.id} className="anim-at" style={vars({ x: badge.at.x, y: badge.at.y })}>
            <CheckBubble size={30} ms={BADGE_MS} />
          </div>
        )}
        {current && <MomentView key={current.id} moment={current} />}
      </div>
    </Context.Provider>
  )
}

function MomentView({ moment }: { moment: Moment }) {
  const at = moment.kind === 'points' ? moment.at : undefined
  const place: CSSProperties = at ? vars({ x: at.x, y: at.y }) : { left: '50%', top: '42%' }
  if (moment.kind === 'check') {
    return <div className="anim-at" style={place}><CheckBubble size={76} ms={MOMENT_MS.check} /></div>
  }
  if (moment.kind === 'points') {
    // Waagrecht immer mittig, damit die Pille nie über den Rand ragt.
    return (
      <div className="anim-at anim-moment" style={{ ...place, left: '50%' }} role="status">
        <div className="anim-points">
          <Sparks count={6} radius={52} />
          <div className="anim-pill">+{moment.points} Punkte</div>
        </div>
      </div>
    )
  }
  const out = { '--out': `${MOMENT_MS[moment.kind] - 200}ms` } as CSSProperties
  return (
    <div className="anim-at anim-moment" style={place} role="status">
      <div className="anim-card" style={out}>
        <div style={{ position: 'relative' }}>
          <Sparks count={moment.kind === 'level' ? 10 : 6} radius={moment.kind === 'level' ? 78 : 60} />
          <div className="anim-card-icon" style={{ fontSize: 52, lineHeight: 1 }}>
            {moment.kind === 'level' ? '🏅' : '🛒'}
          </div>
        </div>
        <p style={{ marginTop: 14, fontSize: 14, color: 'var(--color-muted)' }}>
          {moment.kind === 'level' ? 'Neue Stufe' : 'Einkauf komplett'}
        </p>
        <p style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.025em' }}>
          {moment.kind === 'level' ? moment.name : 'Alles im Wagen'}
        </p>
      </div>
    </div>
  )
}

function CheckBubble({ size, ms }: { size: number; ms: number }) {
  return (
    <div className="anim-check" style={{ '--size': `${size}px`, '--show': `${ms}ms` } as CSSProperties}>
      <DrawnCheck className="anim-draw" />
    </div>
  )
}

function FlyingThing({ emoji, imageUrl }: { emoji: string; imageUrl?: string }) {
  const [broken, setBroken] = useState(false)
  if (!imageUrl || broken) return <span style={{ fontSize: 38, lineHeight: 1 }}>{emoji}</span>
  return (
    <img
      src={imageUrl} alt="" onError={() => setBroken(true)}
      style={{ width: 44, height: 44, objectFit: 'contain', borderRadius: 10, background: 'var(--color-white)' }}
    />
  )
}

function Sparks({ count, radius }: { count: number; radius: number }) {
  return (
    <span aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * 2 * Math.PI - Math.PI / 2
        // Etwas breiter als hoch, weil Pille und Karte auch breiter sind.
        return <span key={i} className="anim-spark" style={vars({ dx: Math.cos(angle) * radius * 1.35, dy: Math.sin(angle) * radius })} />
      })}
    </span>
  )
}

/** { x: 5 } wird zur CSS-Variable --x: 5px */
const vars = (values: Record<string, number>) =>
  Object.fromEntries(Object.entries(values).map(([key, px]) => [`--${key}`, `${px}px`])) as CSSProperties
