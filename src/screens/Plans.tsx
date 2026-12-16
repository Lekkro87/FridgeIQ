import { Check, ChevronLeft, Clock, Info } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Button, useToast } from '../components/ui'
import { saveSettings } from '../db/db'
import { PLANS } from '../data/plans'
import { useSettings } from '../lib/hooks'
import type { Plan } from '../types'

// Abo-Auswahl (Demo): zwei Modelle nebeneinander, Auswahl wird nur lokal gespeichert, keine Zahlung.
/** Liste der Funktionen eines Abos (Haken = enthalten, Uhr = in der Demo noch nicht gebaut) */
export function PlanFeatures({ plan, small, className = '' }: { plan: Plan; small?: boolean; className?: string }) {
  const info = PLANS[plan]
  const text = small ? 'text-[15px]' : 'text-[16px]'
  const size = small ? 18 : 20
  return (
    <ul className={`${small ? 'space-y-1.5' : 'space-y-2.5'} ${className}`}>
      {info.features.map((f) => (
        <li key={f} className={`flex gap-2.5 leading-snug ${text}`}>
          <Check size={size} strokeWidth={2.6} className="shrink-0 text-brand" /> {f}
        </li>
      ))}
      {info.soon?.map((f) => (
        <li key={f} className={`flex gap-2.5 leading-snug ${text}`}>
          <Clock size={size} strokeWidth={2.2} className="shrink-0 text-muted" />
          <span>{f} <span className="text-[13px] text-muted">(in der Demo noch nicht verfügbar)</span></span>
        </li>
      ))}
    </ul>
  )
}

export default function Plans() {
  const settings = useSettings()
  const navigate = useNavigate()
  const toast = useToast()
  const current = settings?.plan

  const choose = async (plan: Plan | undefined) => {
    await saveSettings({ plan })
    toast(plan ? `${PLANS[plan].name} gewählt (Demo)` : 'Abo-Auswahl zurückgesetzt')
  }

  return (
    <div>
      <div className="pt-safe">
        <button onClick={() => navigate(-1)} className="flex h-11 items-center gap-0.5 pl-2 pr-4 text-[17px] text-brand active:opacity-60">
          <ChevronLeft size={28} strokeWidth={2.2} /> Zurück
        </button>
        <h1 className="px-4 text-[34px] font-bold leading-tight tracking-tight">FridgeIQ Abo</h1>
        <p className="px-4 pb-4 text-[15px] text-muted">Wähle das Abo, das zu dir passt.</p>
      </div>

      <div className="space-y-4 px-4">
        <p className="flex gap-2.5 rounded-[20px] bg-amber-soft p-3.5 text-[15px]">
          <Info size={18} className="mt-0.5 shrink-0 text-amber" />
          Demo zur Vorschau: Es wird nichts bezahlt und kein Abo abgeschlossen. Die Auswahl zeigt nur, was im Abo enthalten ist.
        </p>

        {(Object.keys(PLANS) as Plan[]).map((key) => {
          const plan = PLANS[key]
          const active = current === key
          return (
            <section key={key}
              className={`rounded-[22px] bg-card p-5 ${active ? 'ring-2 ring-brand' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-[22px] font-bold tracking-tight">{plan.name}</h2>
                {active && <span className="rounded-full bg-brand px-2.5 py-1 text-[13px] font-semibold text-white">Aktiv</span>}
              </div>
              <p className="mt-1 flex items-baseline gap-1">
                <span className="text-[34px] font-bold tracking-tight tabular-nums">{plan.price}</span>
                <span className="text-[15px] text-muted">pro Monat</span>
              </p>
              <PlanFeatures plan={key} className="mt-4" />
              <Button className="mt-5 w-full" variant={active ? 'secondary' : 'primary'} disabled={active} onClick={() => choose(key)}>
                {active ? 'Gewählt' : `${key === 'basis' ? 'Basis' : 'Premium'} wählen`}
              </Button>
            </section>
          )
        })}

        {current && (
          <button onClick={() => choose(undefined)} className="h-11 w-full text-[17px] text-brand active:opacity-60">
            Auswahl zurücksetzen
          </button>
        )}
        <p className="px-1 pb-4 text-center text-[13px] text-muted">Preise inkl. MwSt., monatlich kündbar (Demo).</p>
      </div>
    </div>
  )
}
