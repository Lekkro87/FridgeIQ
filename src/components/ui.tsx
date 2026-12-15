import { Archive, Check, Minus, Plus, Refrigerator, Snowflake, X, type LucideIcon } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { CATEGORIES } from '../data/categories'
import { ampel, AMPEL_STYLES, countdown, expiryText } from '../lib/expiry'
import type { CategoryKey, Location } from '../types'

// Wiederverwendbare UI-Bausteine. Alle Screens bauen darauf auf,
// damit die App überall gleich aussieht.

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[1.75rem] bg-white p-4 shadow-card ${className}`}>{children}</div>
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost' | 'light'
const BTN: Record<ButtonVariant, string> = {
  primary: 'bg-wald text-white shadow-float active:bg-[#1b3d2c]',
  secondary: 'bg-sand text-tinte active:bg-linie',
  danger: 'bg-tomate text-white active:opacity-85',
  outline: 'bg-white text-tinte ring-1 ring-linie active:bg-creme',
  ghost: 'bg-transparent text-braun active:bg-sand',
  light: 'bg-white/15 text-white active:bg-white/25',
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
      className={`inline-flex min-h-13 items-center justify-center gap-2 rounded-2xl px-5 text-[15px] font-bold transition active:scale-[0.98] disabled:opacity-40 disabled:shadow-none ${BTN[variant]} ${className}`}
    >
      {Icon && <Icon size={19} strokeWidth={2.4} className="shrink-0" />}
      {children}
    </button>
  )
}

/** Runder Icon-Knopf (z. B. Zurück, Schließen, Einstellungen) */
export function IconButton({ icon: Icon, onClick, label, className = '' }: {
  icon: LucideIcon; onClick?: () => void; label: string; className?: string
}) {
  return (
    <button onClick={onClick} aria-label={label}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-tinte shadow-card active:scale-95 ${className}`}>
      <Icon size={20} strokeWidth={2.2} />
    </button>
  )
}

/** Seitenkopf: kleine Überzeile + großer Titel */
export function PageHeader({ title, overline, right }: { title: string; overline?: string; right?: ReactNode }) {
  return (
    <header className="pt-safe flex items-end justify-between gap-3 px-5 pb-4">
      <div className="pt-2">
        {overline && <p className="text-xs font-bold uppercase tracking-[0.14em] text-braun-hell">{overline}</p>}
        <h1 className="font-display mt-0.5 text-[2.1rem] font-semibold leading-none">{title}</h1>
      </div>
      {right}
    </header>
  )
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="mb-3 flex items-baseline justify-between">
      <h2 className="font-display text-[1.35rem] font-semibold">{title}</h2>
      {action && <button onClick={onAction} className="text-sm font-bold text-gruen">{action}</button>}
    </div>
  )
}

/** Bottom-Sheet, das von unten hereinfährt (wie bei nativen Apps) */
export function Sheet({ open, onClose, title, children }: {
  open: boolean; onClose: () => void; title?: string; children: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open])
  if (!open) return null
  return (
    <div className="animate-fade fixed inset-0 z-50 flex items-end justify-center bg-tinte/45 backdrop-blur-[2px]" onClick={onClose}>
      <div
        className="animate-sheet pb-safe max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[2.25rem] bg-beige px-5 pt-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-linie" />
        <div className="mb-4 flex items-center gap-3">
          {title && <h2 className="font-display text-2xl font-semibold">{title}</h2>}
          <button onClick={onClose} aria-label="Schließen"
            className="ml-auto grid h-10 w-10 place-items-center rounded-full bg-white text-braun shadow-card">
            <X size={18} strokeWidth={2.5} />
          </button>
        </div>
        {children}
        <div className="h-3" />
      </div>
    </div>
  )
}

/** Produktbild oder Emoji auf farbiger Kachel (Farbe je nach Kategorie) */
export function FoodTile({ emoji, imageUrl, category, size = 52, className = '' }: {
  emoji: string; imageUrl?: string; category?: CategoryKey; size?: number; className?: string
}) {
  const [broken, setBroken] = useState(false)
  const tint = category ? CATEGORIES[category].tint : 'bg-sand'
  const style = { width: size, height: size, borderRadius: size * 0.32 }
  if (imageUrl && !broken) {
    return (
      <div style={style} className={`grid shrink-0 place-items-center overflow-hidden bg-white ring-1 ring-linie ${className}`}>
        <img src={imageUrl} alt="" onError={() => setBroken(true)} className="h-[86%] w-[86%] object-contain" />
      </div>
    )
  }
  return (
    <div style={{ ...style, fontSize: size * 0.52 }} className={`grid shrink-0 place-items-center ${tint} ${className}`}>
      <span className="leading-none">{emoji}</span>
    </div>
  )
}

/** Countdown-Kästchen: große Zahl + „Tage“, in Ampelfarbe */
export function Countdown({ expiryDate, size = 'md' }: { expiryDate: string; size?: 'sm' | 'md' }) {
  const a = ampel(expiryDate)
  const c = countdown(expiryDate)
  const isWord = c.value.length > 2
  return (
    <div className={`flex shrink-0 flex-col items-center justify-center rounded-2xl ${a === 'rot' ? AMPEL_STYLES.rot.strong : AMPEL_STYLES[a].soft}
      ${size === 'md' ? 'h-14 w-16' : 'h-11 w-13'}`}>
      <span className={`font-display font-semibold leading-none ${isWord ? 'text-[15px]' : size === 'md' ? 'text-2xl' : 'text-lg'}`}>{c.value}</span>
      <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wide opacity-80">{c.label}</span>
    </div>
  )
}

/** Kleine Ampel-Pille mit Text („noch 2 Tage“) */
export function AmpelPill({ expiryDate }: { expiryDate: string }) {
  const s = AMPEL_STYLES[ampel(expiryDate)]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${s.soft}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {expiryText(expiryDate)}
    </span>
  )
}

/** Auswahl-Pille (Filter) */
export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-bold transition ${active ? 'bg-wald text-white' : 'bg-white text-tinte shadow-card'}`}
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
    <div className="flex rounded-2xl bg-sand p-1">
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)}
          className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-1 py-2.5 text-sm font-bold transition
            ${value === o.value ? 'bg-white text-tinte shadow-card' : 'text-braun'}`}>
          {o.icon && <o.icon size={16} strokeWidth={2.4} className="shrink-0" />}
          {o.label}
        </button>
      ))}
    </div>
  )
}

export const LOCATION_ICONS: Record<Location, LucideIcon> = {
  kuehlschrank: Refrigerator,
  gefrierschrank: Snowflake,
  vorrat: Archive,
}

export function EmptyState({ emoji, title, text, children }: { emoji: string; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 py-14 text-center">
      <div className="mb-4 grid h-24 w-24 place-items-center rounded-full bg-white text-5xl shadow-card">{emoji}</div>
      <p className="font-display text-xl font-semibold">{title}</p>
      {text && <p className="mt-1.5 max-w-xs text-braun">{text}</p>}
      {children && <div className="mt-6">{children}</div>}
    </div>
  )
}

export function Stepper({ value, onChange, min = 0 }: { value: number; onChange: (v: number) => void; min?: number }) {
  const step = value >= 100 ? 50 : value >= 10 && value % 1 === 0 ? 10 : 1
  const btn = 'grid h-10 w-10 place-items-center rounded-xl bg-beige text-tinte active:scale-95'
  return (
    <div className="flex items-center gap-1 rounded-2xl bg-white p-1 ring-1 ring-linie">
      <button className={btn} onClick={() => onChange(Math.max(min, +(value - step).toFixed(2)))} aria-label="weniger">
        <Minus size={18} strokeWidth={2.6} />
      </button>
      <input
        inputMode="decimal"
        className="w-12 bg-transparent text-center font-bold outline-none"
        value={String(value).replace('.', ',')}
        onChange={(e) => {
          const v = parseFloat(e.target.value.replace(',', '.'))
          onChange(Number.isFinite(v) ? v : 0)
        }}
      />
      <button className={btn} onClick={() => onChange(+(value + step).toFixed(2))} aria-label="mehr">
        <Plus size={18} strokeWidth={2.6} />
      </button>
    </div>
  )
}

/** Runde Abhak-Box */
export function CheckCircle({ checked, tone = 'gruen' }: { checked: boolean; tone?: 'gruen' | 'tomate' }) {
  return (
    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full transition
      ${checked ? (tone === 'gruen' ? 'bg-gruen text-white' : 'bg-tomate text-white') : 'ring-2 ring-inset ring-linie'}`}>
      {checked && <Check size={16} strokeWidth={3} />}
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
        <div className="pointer-events-none fixed inset-x-0 bottom-32 z-[60] flex justify-center px-4">
          <div key={toast.id} className="animate-rise pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl bg-tinte py-2.5 pl-4 pr-2.5 text-white shadow-xl">
            <span className="text-sm font-semibold">{toast.text}</span>
            {toast.action ? (
              <button className="shrink-0 rounded-xl bg-white px-3 py-2 text-sm font-bold text-tinte"
                onClick={() => { toast.action!.onClick(); setToast(null) }}>
                {toast.action.label}
              </button>
            ) : <span className="w-1.5" />}
          </div>
        </div>
      )}
    </ToastCtx.Provider>
  )
}
