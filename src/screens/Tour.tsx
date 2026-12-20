import { Check, Star, type LucideIcon } from 'lucide-react'
import { BarChart3, BookOpen, CalendarDays, Flame, Heart, MessageCircle, Play, Plus, ScanLine, ShoppingCart, Snowflake, Users } from 'lucide-react'
import { useState, type CSSProperties, type ReactNode } from 'react'

/** Verzögerung für die Animationen (siehe .fx in index.css) */
const d = (s: number): CSSProperties => ({ ['--d' as string]: `${s}s` })

interface Step {
  icon: LucideIcon
  title: string
  text: string
  accent: string // Farbe des Schritts (Knopf, Symbol, Akzente)
  tint: string // heller Hintergrund des Schritts
  scene: ReactNode
}

/* ---------- Szenen: kleine Animationen, die zeigen, was die Funktion macht ---------- */

function ScanScene() {
  const bars = [3, 1, 2, 1, 4, 1, 2, 3, 1, 2, 1, 3, 2, 1, 4, 1, 2]
  return (
    <div className="relative">
      <div className="fx fx-pop relative h-[150px] w-[230px] rounded-[22px] bg-white p-5 shadow-float">
        {/* Strichcode */}
        <div className="flex h-full items-stretch justify-center gap-[3px]">
          {bars.map((w, i) => <span key={i} className="rounded-sm bg-ink" style={{ width: w * 2.5 }} />)}
        </div>
        {/* Ecken des Scan-Rahmens */}
        {['left-2 top-2 border-l-4 border-t-4 rounded-tl-xl', 'right-2 top-2 border-r-4 border-t-4 rounded-tr-xl',
          'left-2 bottom-2 border-l-4 border-b-4 rounded-bl-xl', 'right-2 bottom-2 border-r-4 border-b-4 rounded-br-xl']
          .map((c) => <span key={c} className={`absolute h-7 w-7 border-brand ${c}`} />)}
        {/* Scan-Strahl */}
        <span className="fx fx-loop fx-scan absolute left-3 right-3 top-4 h-[3px] rounded-full bg-lime"
          style={{ ...d(0.3), ['--travel' as string]: '112px', boxShadow: '0 0 12px 2px #B7E36B' }} />
      </div>
      <div className="fx fx-pop absolute -bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-brand px-4 py-2 text-[15px] font-semibold text-white shadow-float" style={d(1.1)}>
        <Check size={16} strokeWidth={3} /> Joghurt erkannt
      </div>
    </div>
  )
}

function FridgeScene() {
  const rows = [
    { e: '🥛', n: 'Milch', pill: 'Heute', c: 'bg-red', soft: 'bg-red-soft text-red' },
    { e: '🥬', n: 'Salat', pill: '2 Tage', c: 'bg-amber', soft: 'bg-amber-soft text-amber' },
    { e: '🧀', n: 'Käse', pill: '9 Tage', c: 'bg-brand', soft: 'bg-brand-soft text-brand' },
  ]
  return (
    <div className="w-[270px] space-y-3">
      {rows.map((r, i) => (
        <div key={r.n} className="fx fx-slide flex items-center gap-3 rounded-[18px] bg-white px-4 py-3 shadow-float" style={d(0.1 + i * 0.25)}>
          <span className="text-[30px]">{r.e}</span>
          <span className="flex-1 text-[17px] font-semibold">{r.n}</span>
          <span className={`fx fx-loop fx-pulse h-2.5 w-2.5 rounded-full ${r.c}`} style={d(i * 0.3)} />
          <span className={`rounded-full px-3 py-1 text-[14px] font-semibold ${r.soft}`}>{r.pill}</span>
        </div>
      ))}
    </div>
  )
}

function RecipeScene() {
  const cards = [
    { e: '🥗', rot: -11, x: -78, bg: 'bg-lime-soft', d: 0.1 },
    { e: '🍲', rot: 11, x: 78, bg: 'bg-amber-soft', d: 0.25 },
    { e: '🍝', rot: 0, x: 0, bg: 'bg-red-soft', d: 0.4 },
  ]
  return (
    <div className="relative h-[200px] w-[260px]">
      {cards.map((c) => (
        <div key={c.e} className="absolute left-1/2 top-3 -ml-[58px]" style={{ transform: `translateX(${c.x}px) rotate(${c.rot}deg)` }}>
          <div className={`fx fx-fan flex h-[150px] w-[116px] flex-col items-center justify-center gap-2 rounded-[20px] shadow-float ${c.bg}`} style={d(c.d)}>
            <span className="text-[52px]">{c.e}</span>
            <span className="h-1.5 w-14 rounded-full bg-ink/15" />
            <span className="h-1.5 w-9 rounded-full bg-ink/10" />
          </div>
        </div>
      ))}
      <div className="fx fx-pop absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-lime px-4 py-2 text-[15px] font-semibold text-lime-ink shadow-float" style={d(0.9)}>
        4 von 5 Zutaten da
      </div>
    </div>
  )
}

function CommunityScene() {
  return (
    <div className="relative flex items-center justify-center">
      {/* Videokarte im 9:16-Format */}
      <div className="fx fx-pop relative flex h-[210px] w-[118px] items-center justify-center rounded-[20px] bg-gradient-to-b from-lime to-brand shadow-float">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90">
          <Play size={22} className="ml-0.5 fill-brand text-brand" />
        </span>
        <span className="absolute bottom-3 left-3 h-1.5 w-14 rounded-full bg-white/70" />
      </div>
      {/* Like und Kommentar */}
      <div className="ml-3 flex flex-col gap-3">
        <span className="fx fx-pop flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-float" style={d(0.5)}>
          <Heart size={22} className="fx fx-loop fx-bob fill-red text-red" style={d(0.9)} />
        </span>
        <span className="fx fx-pop flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-float" style={d(0.7)}>
          <MessageCircle size={22} className="text-protein" />
        </span>
      </div>
      <div className="fx fx-pop absolute -bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-brand px-4 py-2 text-[15px] font-semibold text-white shadow-float" style={d(1.1)}>
        <Plus size={16} strokeWidth={3} /> Zu meinen Rezepten
      </div>
    </div>
  )
}

function ShoppingScene() {
  const items = ['Tomaten', 'Nudeln', 'Parmesan', 'Basilikum']
  return (
    <div className="w-[270px] space-y-2.5 rounded-[22px] bg-white p-4 shadow-float">
      {items.map((t, i) => (
        <div key={t} className="flex items-center gap-3 py-1.5">
          <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-protein">
            <span className="fx fx-pop flex h-7 w-7 items-center justify-center rounded-full bg-protein" style={{ ...d(0.5 + i * 0.5), margin: -2 }}>
              <Check size={16} strokeWidth={3.5} className="text-white" />
            </span>
          </span>
          <span className="relative text-[18px] font-medium">
            {t}
            <span className="fx fx-growx absolute left-0 top-1/2 h-[2px] w-full bg-faint" style={d(0.6 + i * 0.5)} />
          </span>
        </div>
      ))}
    </div>
  )
}

function DiaryScene() {
  const len = 2 * Math.PI * 62
  const macros = [
    { n: 'Eiweiß', c: 'bg-protein', w: '70%' },
    { n: 'Kohlenhydrate', c: 'bg-carbs', w: '85%' },
    { n: 'Fett', c: 'bg-fat', w: '45%' },
  ]
  return (
    <div className="flex w-[270px] flex-col items-center gap-4">
      <div className="relative h-[150px] w-[150px]">
        <svg viewBox="0 0 150 150" className="-rotate-90">
          <circle cx="75" cy="75" r="62" fill="none" stroke="#FFFFFF" strokeWidth="16" />
          <circle cx="75" cy="75" r="62" fill="none" stroke="#2F7A2A" strokeWidth="16" strokeLinecap="round"
            strokeDasharray={len} strokeDashoffset={len * 0.28} className="fx fx-ring" style={{ ['--len' as string]: `${len}`, ...d(0.2) }} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[30px] font-bold leading-none tabular-nums">1.540</span>
          <span className="mt-1 text-[13px] text-muted">kcal übrig</span>
        </div>
      </div>
      <div className="w-full space-y-2 rounded-[18px] bg-white p-3.5 shadow-float">
        {macros.map((m, i) => (
          <div key={m.n} className="flex items-center gap-3">
            <span className="w-[104px] text-[13px] text-muted">{m.n}</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-fill">
              <span className={`fx fx-growx block h-full rounded-full ${m.c}`} style={{ width: m.w, ...d(0.7 + i * 0.2) }} />
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function PlanScene() {
  const days = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
  const dots = ['bg-carbs', 'bg-red', 'bg-brand'] // Frühstück, Mittag, Abend
  return (
    <div className="rounded-[22px] bg-white p-4 shadow-float">
      <div className="flex gap-2.5">
        {days.map((day, i) => (
          <div key={day} className="flex flex-col items-center gap-2">
            <span className="text-[13px] font-semibold text-muted">{day}</span>
            <div className="flex flex-col gap-1.5 rounded-full bg-fat/10 px-1.5 py-2">
              {dots.map((c, j) => (
                <span key={c} className={`fx fx-pop h-[18px] w-[18px] rounded-full ${c}`} style={d(0.15 + i * 0.12 + j * 0.06)} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-center gap-3 text-[12px] text-muted">
        {['Frühstück', 'Mittag', 'Abend'].map((t, i) => (
          <span key={t} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${dots[i]}`} />{t}</span>
        ))}
      </div>
    </div>
  )
}

function StatsScene() {
  const heights = [28, 46, 36, 64, 52, 84, 104]
  return (
    <div className="relative w-[270px]">
      <div className="flex h-[130px] items-end justify-between gap-2.5 rounded-[22px] bg-white px-5 pb-4 pt-4 shadow-float">
        {heights.map((h, i) => (
          <span key={i} className={`fx fx-grow w-full rounded-t-md ${i === heights.length - 1 ? 'bg-brand' : 'bg-lime'}`}
            style={{ height: h, ...d(0.1 + i * 0.12) }} />
        ))}
      </div>
      <div className="fx fx-pop mt-4 flex items-center justify-center gap-2 rounded-full bg-white px-5 py-3 shadow-float" style={d(1.1)}>
        <Star size={20} className="fx fx-loop fx-bob fill-carbs text-carbs" />
        <span className="text-[17px] font-bold">Retter</span>
        <span className="text-[14px] text-muted">· 150 Punkte</span>
      </div>
      <span className="fx-float absolute -top-7 right-5 text-[17px] font-bold text-brand" style={d(1.6)}>+10</span>
    </div>
  )
}

// Die wichtigsten Funktionen, in der Reihenfolge, wie man sie braucht
const STEPS: Step[] = [
  { icon: ScanLine, title: 'Scannen', accent: '#0F5C3A', tint: '#E3EFE7', scene: <ScanScene />,
    text: 'Barcode scannen, Frisches antippen oder den Kassenbon fotografieren. FridgeIQ merkt sich, was du hast.' },
  { icon: Snowflake, title: 'Vorrat mit Ampel', accent: '#C97A00', tint: '#FCEFD8', scene: <FridgeScene />,
    text: 'Grün, gelb, rot: Du siehst sofort, was bald abläuft. Dazu Tipps, wie es länger hält.' },
  { icon: BookOpen, title: 'Rezepte', accent: '#D93B30', tint: '#FBE5E2', scene: <RecipeScene />,
    text: 'Passende Rezepte zu dem, was du zu Hause hast. Bald Ablaufendes kommt zuerst.' },
  { icon: Users, title: 'Community', accent: '#7A4FD0', tint: '#EEE7FA', scene: <CommunityScene />,
    text: 'Schau Kochvideos von anderen, liken und kommentieren. Das Rezept speicherst du mit einem Tipp bei deinen eigenen.' },
  { icon: ShoppingCart, title: 'Einkaufsliste', accent: '#3B6FD8', tint: '#E4ECFA', scene: <ShoppingScene />,
    text: 'Fehlende Zutaten landen mit einem Tipp auf der Liste. Beim Einkaufen hakst du ab.' },
  { icon: Flame, title: 'Kalorien-Tagebuch', accent: '#2F7A2A', tint: '#EDF7DC', scene: <DiaryScene />,
    text: 'Trage Essen ein, auch direkt aus deinem Vorrat. Die Menge wird automatisch abgezogen.' },
  { icon: CalendarDays, title: 'Wochenplan', accent: '#C8507A', tint: '#F8E4EC', scene: <PlanScene />,
    text: 'Ein Vorschlag für Frühstück, Mittag und Abend, passend zu deinem Ziel und deinem Vorrat.' },
  { icon: BarChart3, title: 'Statistik', accent: '#A87600', tint: '#FBF1D0', scene: <StatsScene />,
    text: 'Sieh, wie viel du gerettet hast, sammle Punkte und steige in der Stufe auf.' },
]

/** Rundgang durch die App. Läuft nach den Startfragen und lässt sich in den Einstellungen wiederholen. */
export default function Tour({ onClose }: { onClose: () => void }) {
  const [index, setIndex] = useState(0)
  const step = STEPS[index]
  const last = index === STEPS.length - 1
  const Icon = step.icon

  return (
    <div className="theme-light fixed inset-0 z-50 overflow-y-auto transition-colors duration-500" style={{ background: step.tint }}>
      <div className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-lg flex-col px-5">
        <div className="flex h-11 items-center justify-end">
          {!last && (
            <button onClick={onClose} className="h-11 px-2 text-[17px] font-medium active:opacity-60" style={{ color: step.accent }}>Überspringen</button>
          )}
        </div>

        {/* key: bei jedem Schritt Szene und Text neu starten */}
        <div key={index} className="flex flex-1 flex-col items-center justify-center py-4 text-center">
          <div className="relative flex min-h-[270px] w-full items-center justify-center">
            {/* weicher Farbkreis hinter der Szene */}
            <span className="fx fx-pop absolute h-[290px] w-[290px] rounded-full opacity-25 blur-2xl" style={{ background: step.accent }} />
            <div className="relative text-left">{step.scene}</div>
          </div>

          <div className="fx fx-rise mt-9 flex h-12 w-12 items-center justify-center rounded-2xl text-white" style={{ background: step.accent, ...d(0.15) }}>
            <Icon size={26} strokeWidth={2} />
          </div>
          <h1 className="fx fx-rise mt-4 text-[34px] font-bold tracking-tight" style={d(0.22)}>{step.title}</h1>
          <p className="fx fx-rise mt-2 max-w-xs text-[17px] text-muted" style={d(0.3)}>{step.text}</p>
        </div>

        <div className="mb-5 flex justify-center gap-2">
          {STEPS.map((s, i) => (
            <span key={i} className="h-2 rounded-full transition-all duration-300"
              style={{ width: i === index ? 24 : 8, background: i === index ? step.accent : `${s.accent}33` }} />
          ))}
        </div>

        <div className="flex gap-3">
          {index > 0 && (
            <button onClick={() => setIndex(index - 1)} className="h-[50px] flex-1 rounded-[14px] bg-white/70 text-[17px] font-semibold text-ink active:bg-white">Zurück</button>
          )}
          <button onClick={() => (last ? onClose() : setIndex(index + 1))}
            className="h-[50px] flex-1 rounded-[14px] text-[17px] font-semibold text-white transition-colors duration-500 active:opacity-80"
            style={{ background: step.accent }}>
            {last ? 'Los geht’s' : 'Weiter'}
          </button>
        </div>
      </div>
    </div>
  )
}
