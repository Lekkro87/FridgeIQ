import { Check, ChevronRight, Minus, Plus, Search, X, type LucideIcon } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { ampel, AMPEL_STYLES, expiryShort } from '../lib/expiry'
import type { Nutrition } from '../types'

// Wiederverwendbare UI-Bausteine im Stil von iOS-Apps:
// große Titel, weiße Listen mit feinen Trennlinien, Systemschrift.

/** Seitenkopf mit großem Titel (wie in den Apple-Apps) */
export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <header className="pt-safe flex items-end justify-between gap-3 px-4 pb-3">
      <div className="min-w-0 pt-3">
        <h1 className="truncate text-[38px] font-bold leading-[1.05] tracking-[-0.022em]">{title}</h1>
        {subtitle && <p className="text-[15px] text-muted">{subtitle}</p>}
      </div>
      {right && <div className="pb-1.5">{right}</div>}
    </header>
  )
}

/** Abschnitt mit Überschrift (optional mit Aktion rechts) */
export function Section({ title, titleClass = '', action, onAction, children, className = '' }: {
  title?: ReactNode; titleClass?: string; action?: string; onAction?: () => void; children: ReactNode; className?: string
}) {
  return (
    <section className={`px-4 ${className}`}>
      {title && (
        <div className="mb-2 flex items-baseline justify-between px-1">
          <h2 className={`text-[22px] font-bold tracking-tight ${titleClass}`}>{title}</h2>
          {action && <button type="button" onClick={onAction} className="text-[16px] text-brand active:opacity-60">{action}</button>}
        </div>
      )}
      {children}
    </section>
  )
}

/** Nährwerte pro 100 g: kcal, Eiweiß, Kohlenhydrate, Fett, darunter Zucker/Ballaststoffe und Quelle */
export function NutritionGrid({ n, source, base = 'g' }: { n: Nutrition; source?: string; base?: 'g' | 'ml' }) {
  const num = (v: number) => v.toLocaleString('de-AT', { maximumFractionDigits: 1 })
  const g = (v?: number) => (v == null ? '–' : `${num(v)} g`)
  const extra = [n.sugar != null && `davon Zucker ${num(n.sugar)} g`, n.fiber != null && `Ballaststoffe ${num(n.fiber)} g`].filter(Boolean)
  return (
    <div>
      <Group className="grid grid-cols-4 divide-x divide-line py-2.5 text-center">
        {[[n.kcal == null ? '–' : String(Math.round(n.kcal)), 'kcal'], [g(n.protein), 'Eiweiß'], [g(n.carbs), 'Kohlenh.'], [g(n.fat), 'Fett']].map(([v, l]) => (
          <div key={l}>
            <p className="text-[16px] font-semibold tabular-nums">{v}</p>
            <p className="text-[12px] text-muted">{l}</p>
          </div>
        ))}
      </Group>
      <p className="mt-1.5 px-4 text-[13px] text-muted">
        Pro 100 {base}{extra.length > 0 && `, ${extra.join(', ')}`}{source && `. Quelle: ${source}`}
      </p>
    </div>
  )
}

/** Weiße Fläche mit runden Ecken (für Listen und Inhalte) */
export function Group({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`overflow-hidden rounded-[20px] bg-card ${className}`}>{children}</div>
}

/**
 * Einheitliche Karte, die man antippt und die eine andere Seite öffnet
 * (Kalorien, Statistik, Wochenplan auf „Heute“): Titel mit Icon, Pfeil, darunter der Inhalt.
 */
export function LinkCard({ icon: Icon, title, onClick, children }: {
  icon?: LucideIcon; title: string; onClick: () => void; children?: ReactNode
}) {
  return (
    <button type="button" onClick={onClick}
      className="block w-full rounded-[20px] bg-card p-4 text-left active:bg-fill/60">
      <div className="flex min-h-[28px] items-center gap-2">
        {Icon && <Icon size={19} strokeWidth={2.2} className="shrink-0 text-brand" />}
        <p className="flex-1 truncate text-[17px] font-semibold">{title}</p>
        <ChevronRight size={18} className="shrink-0 text-faint" />
      </div>
      {children && <div className="mt-3">{children}</div>}
    </button>
  )
}

/** Schmale Zeile mit gleich breiten Schnellaktionen (Icon über Beschriftung) in einer weißen Fläche */
export function QuickRow({ actions }: { actions: { icon: LucideIcon; label: string; onClick: () => void }[] }) {
  return (
    <Group className="grid grid-cols-4">
      {actions.map(({ icon: Icon, label, onClick }) => (
        <button key={label} type="button" onClick={onClick}
          className="flex min-h-[84px] flex-col items-center justify-center gap-1.5 px-1 py-3 text-[13px] font-semibold active:bg-fill/60">
          <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-brand text-white"><Icon size={22} strokeWidth={2.2} /></span>
          <span className="max-w-full truncate">{label}</span>
        </button>
      ))}
    </Group>
  )
}

/**
 * Eine Listenzeile. Die Trennlinie beginnt erst nach dem Icon (wie bei iOS)
 * und fehlt bei der letzten Zeile einer Gruppe.
 */
export function Row({ leading, title, subtitle, trailing, onClick, chevron, className = '' }: {
  leading?: ReactNode; title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode
  onClick?: () => void; chevron?: boolean; className?: string
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag onClick={onClick} className={`group/row flex w-full items-center gap-3 pl-4 text-left ${onClick ? 'active:bg-fill/60' : ''} ${className}`}>
      {leading}
      <div className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 border-b border-line py-2.5 pr-4 group-last/row:border-b-0 group-last/swipe:border-b-0">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[17px] leading-snug">{title}</div>
          {subtitle && <div className="truncate text-[14px] leading-snug text-muted">{subtitle}</div>}
        </div>
        {trailing}
        {chevron && <ChevronRight size={18} className="shrink-0 text-faint" />}
      </div>
    </Tag>
  )
}

/** Feder von x nach target (Antwortzeit ca. 0,3 s). Gibt eine Funktion zum Abbrechen zurück. */
export function springAnim(x0: number, target: number, v0: number, damping: number, onUpdate: (x: number) => void, done?: () => void) {
  const w = (2 * Math.PI) / 0.3, k = w * w, c = 2 * damping * w
  let x = x0, v = v0, last = performance.now(), id = 0
  const step = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30); last = now
    v += (-k * (x - target) - c * v) * dt
    x += v * dt
    if (Math.abs(x - target) < 0.5 && Math.abs(v) < 10) { onUpdate(target); done?.(); return }
    onUpdate(x)
    id = requestAnimationFrame(step)
  }
  id = requestAnimationFrame(step)
  return () => cancelAnimationFrame(id)
}

export interface SwipeAction { label: string; icon: LucideIcon; color: string; run: () => void; stay?: boolean }

/**
 * Zeile mit Wisch-Aktionen wie in iOS: nach rechts wischen = `right`, nach links = `left`.
 * Zeile klebt am Finger, weit genug oder schnell genug = Aktion, sonst federt sie zurück.
 * `stay`: Zeile bleibt in der Liste (federt nach der Aktion zurück), sonst fliegt sie hinaus.
 */
export function SwipeRow({ left, right, children }: { left?: SwipeAction; right?: SwipeAction; children: ReactNode }) {
  const rowRef = useRef<HTMLDivElement>(null)
  const x = useRef(0)
  const cancel = useRef<() => void>(() => {})
  const st = useRef<{ x0: number; y0: number; off: number; mode: 'wait' | 'h' | 'v'; moved: boolean; samples: { t: number; x: number }[] } | null>(null)
  const [dir, setDir] = useState<'left' | 'right' | null>(null)
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const apply = (v: number) => { x.current = v; if (rowRef.current) rowRef.current.style.transform = `translateX(${v}px)` }
  const go = (target: number, v: number, damping: number, done?: () => void) => {
    cancel.current()
    if (reduced()) { apply(target); done?.(); return }
    cancel.current = springAnim(x.current, target, v, damping, apply, done)
  }

  const down = (e: React.PointerEvent) => {
    cancel.current()                                   // mitten in der Animation greifen
    st.current = { x0: e.clientX, y0: e.clientY, off: x.current, mode: 'wait', moved: false, samples: [{ t: e.timeStamp, x: e.clientX }] }
  }
  const move = (e: React.PointerEvent) => {
    const d = st.current
    if (!d || d.mode === 'v') return
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0
    if (d.mode === 'wait') {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return          // erst ab ~10 px entscheiden: waagrecht oder senkrecht
      if (Math.abs(dy) > Math.abs(dx)) { d.mode = 'v'; return }
      d.mode = 'h'; d.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    d.samples.push({ t: e.timeStamp, x: e.clientX }); if (d.samples.length > 6) d.samples.shift()
    let v = d.off + dx
    // Ohne Aktion in diese Richtung: nur ein bisschen nachgeben (Gummiband)
    if ((v > 0 && !right) || (v < 0 && !left)) v = (v * 60 * 0.55) / (60 + 0.55 * Math.abs(v))
    apply(v)
    setDir(v > 0 ? 'right' : v < 0 ? 'left' : null)
  }
  const up = () => {
    const d = st.current; st.current = null
    const el = rowRef.current
    if (!d || d.mode !== 'h' || !el) return
    const w = el.offsetWidth
    const f = d.samples[0], l = d.samples[d.samples.length - 1]
    const v = l.t > f.t ? ((l.x - f.x) / (l.t - f.t)) * 1000 : 0
    const end = x.current + (v / 1000) * 0.99 / 0.01                 // wohin der Schwung führt
    const act = end > w * 0.4 ? right : end < -w * 0.4 ? left : undefined
    const side = end > 0 ? 1 : -1
    if (!act) { go(0, v, 0.8, () => setDir(null)); return }
    if (act.stay) { act.run(); go(0, v, 0.8, () => setDir(null)); return }
    go(side * w, v, 1, () => act.run())                              // hinausfliegen, dann ausführen
  }
  // Nach einem Wisch soll kein Klick auf die Zeile durchgehen
  const swallow = (e: React.MouseEvent) => { if (st.current?.moved || Math.abs(x.current) > 2) { e.stopPropagation(); e.preventDefault() } }

  const a = dir === 'right' ? right : dir === 'left' ? left : undefined
  return (
    <div className="group/swipe relative overflow-hidden">
      {a && (
        <div className={`absolute inset-0 flex items-center px-5 text-white ${a.color} ${dir === 'right' ? 'justify-start' : 'justify-end'}`}>
          <span className="flex items-center gap-1.5 text-[15px] font-semibold"><a.icon size={20} strokeWidth={2.4} />{a.label}</span>
        </div>
      )}
      <div ref={rowRef} className="relative bg-card" style={{ touchAction: 'pan-y' }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={swallow}>
        {children}
        <span className="hidden" />
      </div>
    </div>
  )
}

/** Eingabezeile in einer Gruppe: Beschriftung links, Eingabefeld rechts */
export function InputRow({ label, value, onChange, placeholder, autoFocus, maxLength, upper, inputMode, suffix }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string
  autoFocus?: boolean; maxLength?: number; upper?: boolean
  inputMode?: 'text' | 'numeric' | 'decimal'; suffix?: string
}) {
  return (
    <label className="flex min-h-[52px] items-center gap-3 border-b border-line px-4 last:border-b-0">
      <span className="shrink-0 text-[17px]">{label}</span>
      <input value={value} placeholder={placeholder} autoFocus={autoFocus} maxLength={maxLength} inputMode={inputMode}
        onChange={(e) => onChange(upper ? e.target.value.toUpperCase() : e.target.value)}
        autoCapitalize={upper ? 'characters' : 'words'} autoComplete="off"
        className="min-w-0 flex-1 bg-transparent py-3 text-right text-[17px] outline-none placeholder:text-faint" />
      {suffix && <span className="shrink-0 text-[17px] text-muted">{suffix}</span>}
    </label>
  )
}

/** Farbiges Quadrat mit weißem Icon, wie in den iPhone-Einstellungen */
export function Badge({ icon: Icon, color }: { icon: LucideIcon; color: string }) {
  return (
    <span className={`grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[8px] text-white ${color}`}>
      <Icon size={18} strokeWidth={2.2} />
    </span>
  )
}

type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'plain'
const BTN: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-white active:bg-brand-dark',
  secondary: 'bg-fill text-ink active:bg-line',
  destructive: 'bg-red-soft text-red active:opacity-80',
  plain: 'bg-card text-brand active:bg-fill/60',
}

export function Button({
  children, onClick, variant = 'primary', className = '', type = 'button', disabled, icon: Icon,
}: {
  children: ReactNode; onClick?: () => void; variant?: ButtonVariant; className?: string
  type?: 'button' | 'submit'; disabled?: boolean; icon?: LucideIcon
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-[50px] items-center justify-center gap-2 rounded-[14px] px-5 text-[17px] font-semibold transition-colors disabled:opacity-40 ${BTN[variant]} ${className}`}
    >
      {Icon && <Icon size={20} strokeWidth={2.2} className="shrink-0" />}
      {children}
    </button>
  )
}

/** Runder grauer Knopf nur mit Icon */
export function IconButton({ icon: Icon, onClick, label, className = '' }: {
  icon: LucideIcon; onClick?: () => void; label: string; className?: string
}) {
  return (
    <button type="button" onClick={onClick} aria-label={label}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-fill text-ink active:bg-line ${className}`}>
      <Icon size={19} strokeWidth={2.2} />
    </button>
  )
}

/** Bottom-Sheet, das von unten hereinfährt */
export function Sheet({ open, onClose, title, children }: {
  open: boolean; onClose: () => void; title?: string; children: ReactNode
}) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const scrimRef = useRef<HTMLDivElement>(null)
  const y = useRef(0)                 // aktuelle Verschiebung nach unten (px)
  const raf = useRef(0)               // laufende Feder-Animation
  const drag = useRef<{ startY: number; startOffset: number; samples: { t: number; y: number }[] } | null>(null)

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    y.current = 0
    // Escape schließt das Fenster (Tastatur)
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; cancelAnimationFrame(raf.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Position setzen: Fenster verschieben, Hintergrund wird mit dem Fenster heller/dunkler
  const apply = (v: number) => {
    y.current = v
    const el = sheetRef.current
    if (!el) return
    el.style.transform = `translateY(${v}px)`
    if (scrimRef.current) scrimRef.current.style.opacity = String(Math.max(0, 1 - Math.max(v, 0) / el.offsetHeight))
  }

  // Feder (Wert, Tempo → Ziel). Startet immer vom aktuellen Wert und Tempo, darum jederzeit unterbrechbar.
  const springTo = (target: number, velocity: number, damping: number, done?: () => void) => {
    cancelAnimationFrame(raf.current)
    const w = (2 * Math.PI) / 0.3          // Antwortzeit ca. 0,3 s
    const k = w * w, c = 2 * damping * w
    let v = velocity, last = performance.now()
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30); last = now
      v += (-k * (y.current - target) - c * v) * dt
      apply(y.current + v * dt)
      if (Math.abs(y.current - target) < 0.5 && Math.abs(v) < 10) { apply(target); done?.(); return }
      raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
  }

  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // Schließen: nach unten wegfedern, dann erst onClose (bei „Bewegung reduzieren“ sofort)
  const close = (velocity = 0) => {
    const el = sheetRef.current
    if (!el || reduced()) { onClose(); return }
    springTo(el.offsetHeight, velocity, 1, onClose)
  }

  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return   // Schließen-Knopf nicht ziehen
    e.currentTarget.setPointerCapture(e.pointerId)
    cancelAnimationFrame(raf.current)                          // mitten in der Animation greifen
    drag.current = { startY: e.clientY, startOffset: y.current, samples: [{ t: e.timeStamp, y: e.clientY }] }
  }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current, el = sheetRef.current
    if (!d || !el) return
    d.samples.push({ t: e.timeStamp, y: e.clientY })
    if (d.samples.length > 6) d.samples.shift()
    const raw = d.startOffset + e.clientY - d.startY
    // Nach oben: Gummiband (je weiter, desto zäher), nach unten: 1:1 mit dem Finger
    apply(raw >= 0 ? raw : -((-raw * 120 * 0.55) / (120 + 0.55 * -raw)))
  }
  const onUp = () => {
    const d = drag.current, el = sheetRef.current
    drag.current = null
    if (!d || !el) return
    const first = d.samples[0], last = d.samples[d.samples.length - 1]
    const v = last.t > first.t ? ((last.y - first.y) / (last.t - first.t)) * 1000 : 0   // px/s
    const projected = y.current + (v / 1000) * 0.99 / (1 - 0.99)                 // wohin der Schwung führt
    if (projected > el.offsetHeight * 0.5) close(v)
    else springTo(0, v, 0.8)                                                              // zurück, mit leichtem Nachfedern
  }

  if (!open) return null
  return (
    <div className="animate-fade fixed inset-0 z-50 flex items-end justify-center">
      <div ref={scrimRef} className="absolute inset-0 bg-black/35" onClick={() => close()} />
      <div
        ref={sheetRef}
        className="animate-sheet pb-safe relative flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[22px] bg-bg will-change-transform"
      >
        {/* Griff + Titel: hier lässt sich das Fenster nach unten ziehen */}
        <div className="touch-none px-4 pt-2" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="mx-auto h-[5px] w-9 rounded-full bg-faint/60" />
          <div className="relative flex min-h-12 items-center justify-center py-2">
            {title && <h2 className="max-w-[75%] truncate text-[17px] font-semibold">{title}</h2>}
            <button type="button" onClick={() => close()} aria-label="Schließen"
              className="absolute right-0 grid h-[30px] w-[30px] place-items-center rounded-full bg-fill text-muted">
              <X size={16} strokeWidth={2.8} />
            </button>
          </div>
        </div>
        <div className="overscroll-contain overflow-y-auto px-4">
          {children}
          <div className="h-3" />
        </div>
      </div>
    </div>
  )
}

/** Produktbild oder Emoji, ohne bunte Kachel */
export function FoodIcon({ emoji, imageUrl, size = 40 }: { emoji: string; imageUrl?: string; size?: number }) {
  const [broken, setBroken] = useState(false)
  if (imageUrl && !broken) {
    return (
      <div style={{ width: size, height: size }} className="grid shrink-0 place-items-center overflow-hidden rounded-[10px] border border-line bg-white">
        <img src={imageUrl} alt="" onError={() => setBroken(true)} className="h-[88%] w-[88%] object-contain" />
      </div>
    )
  }
  return (
    <div style={{ width: size, height: size, fontSize: size * 0.72 }} className="grid shrink-0 place-items-center leading-none">
      {emoji}
    </div>
  )
}

/** Ablauf rechts in der Zeile: rot = heute/abgelaufen, orange = 1–3 Tage, sonst grau */
export function ExpiryPill({ expiryDate }: { expiryDate: string }) {
  const a = ampel(expiryDate)
  return (
    <span className={`shrink-0 whitespace-nowrap rounded-full text-[14px] font-semibold ${a === 'gruen' ? 'font-normal' : 'px-2.5 py-[3px]'} ${AMPEL_STYLES[a].pill}`}>
      {expiryShort(expiryDate)}
    </span>
  )
}

/** Filter-Pille */
export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full px-3.5 py-[7px] text-[15px] font-medium transition-colors ${active ? 'bg-ink text-white' : 'bg-card text-ink active:bg-fill'}`}
    >
      {children}
    </button>
  )
}

/** Segment-Schalter wie bei iOS */
export function Segmented<T extends string>({ value, onChange, options }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: LucideIcon }[]
}) {
  return (
    <div className="flex rounded-[10px] bg-fill p-[2px]">
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)}
          className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[8px] px-1 py-[7px] text-[14px] font-medium transition
            ${value === o.value ? 'bg-white font-semibold text-ink shadow-[0_1px_3px_rgb(0_0_0/0.12)]' : 'text-ink/70'}`}>
          {o.icon && <o.icon size={15} strokeWidth={2.2} className="shrink-0" />}
          <span className="truncate">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

/** Graues Suchfeld */
export function SearchField({ value, onChange, placeholder, autoFocus }: {
  value: string; onChange: (v: string) => void; placeholder: string; autoFocus?: boolean
}) {
  return (
    <label className="flex h-10 items-center gap-2 rounded-[12px] bg-fill px-3">
      <Search size={18} className="shrink-0 text-muted" />
      <input autoFocus={autoFocus} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)}
        className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted" />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Leeren" className="grid h-5 w-5 place-items-center rounded-full bg-faint text-white">
          <X size={12} strokeWidth={3} />
        </button>
      )}
    </label>
  )
}

export function EmptyState({ emoji, title, text, children }: { emoji: string; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="mx-4 flex flex-col items-center rounded-[24px] bg-card px-8 py-12 text-center">
      <div className="mb-4 text-[64px] leading-none">{emoji}</div>
      <p className="text-[22px] font-bold tracking-tight">{title}</p>
      {text && <p className="mt-1.5 text-[15px] text-muted">{text}</p>}
      {children && <div className="mt-6">{children}</div>}
    </div>
  )
}

/** Zeile mit großen Zahlen (z. B. im Vorrat: abgelaufen / bald / frisch). tone färbt die Zahl. */
export function StatStrip({ stats }: { stats: { value: number | string; label: string; tone?: 'red' | 'amber' | 'brand' }[] }) {
  const TONE = { red: 'text-red', amber: 'text-amber', brand: 'text-brand' }
  return (
    <Group className="grid grid-flow-col auto-cols-fr divide-x divide-line py-3.5 text-center">
      {stats.map((s) => (
        <div key={s.label}>
          <p className={`text-[34px] font-bold leading-none tabular-nums ${s.tone ? TONE[s.tone] : ''}`}>{s.value}</p>
          <p className="mt-1 text-[13px] font-medium text-muted">{s.label}</p>
        </div>
      ))}
    </Group>
  )
}

/** Plus/Minus-Zähler wie bei iOS */
export function Stepper({ value, onChange, min = 0, max, step: fixedStep, format }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number
  format?: (v: number) => string
}) {
  const step = fixedStep ?? (value >= 100 ? 50 : value >= 10 && value % 1 === 0 ? 10 : 1)
  const btn = 'grid h-8 w-11 place-items-center text-ink active:bg-line disabled:opacity-30'
  return (
    <div className="flex items-center overflow-hidden rounded-[9px] bg-fill">
      <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(Math.max(min, +(value - step).toFixed(2)))} aria-label="weniger">
        <Minus size={17} strokeWidth={2.4} />
      </button>
      {format ? (
        <span className="min-w-10 px-1 text-center text-[16px] font-semibold tabular-nums">{format(value)}</span>
      ) : (
        <input
          inputMode="decimal"
          className="w-11 bg-transparent text-center font-semibold tabular-nums outline-none"
          value={String(value).replace('.', ',')}
          onChange={(e) => {
            const v = parseFloat(e.target.value.replace(',', '.'))
            onChange(Number.isFinite(v) ? v : 0)
          }}
        />
      )}
      <button type="button" className={btn} disabled={max != null && value >= max} onClick={() => onChange(max != null ? Math.min(max, +(value + step).toFixed(2)) : +(value + step).toFixed(2))} aria-label="mehr">
        <Plus size={17} strokeWidth={2.4} />
      </button>
    </div>
  )
}

/** Ein/Aus-Schalter wie in den iPhone-Einstellungen */
export function Switch({ checked, onChange, disabled, label }: {
  checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors disabled:opacity-40 ${checked ? 'bg-brand' : 'bg-fill'}`}>
      <span className={`absolute left-[2px] top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-[20px]' : ''}`} />
    </button>
  )
}

/** Runde Abhak-Box (wie in der Erinnerungen-App) */
export function CheckCircle({ checked }: { checked: boolean }) {
  return (
    <span className={`grid h-[24px] w-[24px] shrink-0 place-items-center rounded-full transition-colors
      ${checked ? 'bg-brand text-white' : 'border-[1.5px] border-faint'}`}>
      {checked && <Check size={15} strokeWidth={3} />}
    </span>
  )
}

// ---- Toast-Benachrichtigungen ----
interface ToastData { id: number; text: string; action?: { label: string; onClick: () => void } }
const ToastCtx = createContext<(text: string, action?: ToastData['action']) => void>(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastData | null>(null)
  const show = useCallback((text: string, action?: ToastData['action']) => {
    const id = Date.now()
    setToast({ id, text, action })
    setTimeout(() => setToast((t) => (t?.id === id ? null : t)), action ? 5000 : 2600)
  }, [])
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[60] flex justify-center px-4">
          <div key={toast.id} className="animate-rise pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-ink/95 py-2 pl-5 pr-2 text-white shadow-float">
            <span className="py-1 text-[15px]">{toast.text}</span>
            {toast.action ? (
              <button type="button" className="shrink-0 rounded-full bg-white/15 px-3.5 py-1.5 text-[15px] font-semibold"
                onClick={() => { toast.action!.onClick(); setToast(null) }}>
                {toast.action.label}
              </button>
            ) : <span className="w-2" />}
          </div>
        </div>
      )}
    </ToastCtx.Provider>
  )
}
