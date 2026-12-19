import { BarChart3, BookOpen, CalendarDays, Flame, ScanLine, ShoppingCart, Snowflake, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../components/ui'

interface Step { icon: LucideIcon; title: string; text: string }

// Die wichtigsten Funktionen, in der Reihenfolge, wie man sie braucht
const STEPS: Step[] = [
  { icon: ScanLine, title: 'Scannen', text: 'Barcode scannen, Frisches antippen oder den Kassenbon fotografieren. FridgeIQ merkt sich, was du hast.' },
  { icon: Snowflake, title: 'Vorrat mit Ampel', text: 'Grün, gelb, rot: Du siehst sofort, was bald abläuft. Dazu Tipps, wie es länger hält.' },
  { icon: BookOpen, title: 'Rezepte', text: 'Passende Rezepte zu dem, was du zu Hause hast. Bald Ablaufendes kommt zuerst.' },
  { icon: ShoppingCart, title: 'Einkaufsliste', text: 'Fehlende Zutaten landen mit einem Tipp auf der Liste. Beim Einkaufen hakst du ab.' },
  { icon: Flame, title: 'Kalorien-Tagebuch', text: 'Trage Essen ein, auch direkt aus deinem Vorrat. Die Menge wird automatisch abgezogen.' },
  { icon: CalendarDays, title: 'Wochenplan', text: 'Ein Vorschlag für Frühstück, Mittag und Abend, passend zu deinem Ziel und deinem Vorrat.' },
  { icon: BarChart3, title: 'Statistik', text: 'Sieh, wie viel du gerettet hast, sammle Punkte und steige in der Stufe auf.' },
]

/** Rundgang durch die App. Läuft nach den Startfragen und lässt sich in den Einstellungen wiederholen. */
export default function Tour({ onClose }: { onClose: () => void }) {
  const [index, setIndex] = useState(0)
  const step = STEPS[index]
  const last = index === STEPS.length - 1
  const Icon = step.icon

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-bg">
    <div className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-lg flex-col px-5">
      <div className="flex h-11 items-center justify-end">
        {!last && (
          <button onClick={onClose} className="h-11 px-2 text-[17px] text-brand active:opacity-60">Überspringen</button>
        )}
      </div>

      {/* key: bei jedem Schritt neu einblenden */}
      <div key={index} className="animate-rise flex flex-1 flex-col items-center justify-center text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-[28px] bg-brand text-white">
          <Icon size={44} strokeWidth={1.8} />
        </div>
        <h1 className="mt-8 text-[34px] font-bold tracking-tight">{step.title}</h1>
        <p className="mt-3 max-w-xs text-[17px] text-muted">{step.text}</p>
      </div>

      <div className="mb-5 flex justify-center gap-2">
        {STEPS.map((_, i) => (
          <span key={i} className={`h-2 rounded-full transition-all ${i === index ? 'w-6 bg-brand' : 'w-2 bg-fill'}`} />
        ))}
      </div>

      <div className="flex gap-3">
        {index > 0 && <Button variant="secondary" className="flex-1" onClick={() => setIndex(index - 1)}>Zurück</Button>}
        <Button className="flex-1" onClick={() => (last ? onClose() : setIndex(index + 1))}>{last ? 'Los geht’s' : 'Weiter'}</Button>
      </div>
    </div>
    </div>
  )
}
