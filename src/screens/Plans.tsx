import { Check, ChevronLeft, Clock, Info } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, Segmented, useToast } from '../components/ui'
import { saveSettings } from '../db/db'
import { PERIODS, PLANS, planPrice } from '../data/plans'
import { useSettings } from '../lib/hooks'
import type { Plan, PlanPeriod } from '../types'

// Abo-Auswahl (Demo): Basis und Premium, monatlich oder jährlich. Auswahl wird nur lokal gespeichert, keine Zahlung.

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

/** Preis eines Abos: groß der Betrag, beim Jahresabo mit Monatswert und ggf. Rabatt */
export function PriceTag({ plan, period, small }: { plan: Plan; period: PlanPeriod; small?: boolean }) {
  const p = planPrice(plan, period)
  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-x-1.5">
        <span className={`${small ? 'text-[26px]' : 'text-[34px]'} font-bold tracking-tight tabular-nums`}>{p.price}</span>
        <span className="text-[15px] text-muted">{p.unit}</span>
        {p.was && <span className="text-[15px] text-faint tabular-nums line-through">{p.was}</span>}
        {p.discount && (
          <span className="self-center rounded-full bg-brand px-2 py-0.5 text-[13px] font-semibold text-white">{p.discount}</span>
        )}
      </p>
      {p.perMonth && <p className="text-[13px] text-muted">{p.perMonth}</p>}
    </div>
  )
}

/** Frage „Monatlich oder jährlich?“ mit Hinweis auf den Rabatt */
export function PeriodPicker({ value, onChange }: { value: PlanPeriod; onChange: (p: PlanPeriod) => void }) {
  return (
    <div>
      <h2 className="mb-2 text-[17px] font-semibold">Monatlich oder jährlich?</h2>
      <Segmented<PlanPeriod> value={value} onChange={onChange} options={PERIODS} />
      <p className="mt-1.5 px-1 text-[13px] text-muted">Im Jahresabo gibt es Premium 25 % günstiger.</p>
    </div>
  )
}

export default function Plans() {
  const settings = useSettings()
  const navigate = useNavigate()
  const toast = useToast()
  const current = settings?.plan
  const currentPeriod = settings?.planPeriod ?? 'monat'
  const [period, setPeriod] = useState<PlanPeriod>()
  const shown = period ?? currentPeriod

  const choose = async (plan: Plan | undefined) => {
    await saveSettings({ plan, planPeriod: plan ? shown : undefined })
    toast(plan ? `${PLANS[plan].name} ${shown === 'jahr' ? 'jährlich' : 'monatlich'} gewählt (Demo)` : 'Abo-Auswahl zurückgesetzt')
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

        <PeriodPicker value={shown} onChange={setPeriod} />

        {(Object.keys(PLANS) as Plan[]).map((key) => {
          const isCurrent = current === key
          const active = isCurrent && currentPeriod === shown
          return (
            <section key={key}
              className={`rounded-[22px] bg-card p-5 ${isCurrent ? 'ring-2 ring-brand' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-[22px] font-bold tracking-tight">{PLANS[key].name}</h2>
                {isCurrent && (
                  <span className="shrink-0 rounded-full bg-brand px-2.5 py-1 text-[13px] font-semibold text-white">
                    Aktiv · {currentPeriod === 'jahr' ? 'jährlich' : 'monatlich'}
                  </span>
                )}
              </div>
              <div className="mt-1"><PriceTag plan={key} period={shown} /></div>
              <PlanFeatures plan={key} className="mt-4" />
              <Button className="mt-5 w-full" variant={active ? 'secondary' : 'primary'} disabled={active} onClick={() => choose(key)}>
                {active ? 'Gewählt'
                  : isCurrent ? `Auf ${shown === 'jahr' ? 'jährlich' : 'monatlich'} wechseln`
                  : `${key === 'basis' ? 'Basis' : 'Premium'} ${shown === 'jahr' ? 'jährlich' : 'monatlich'} wählen`}
              </Button>
            </section>
          )
        })}

        {current && (
          <button onClick={() => choose(undefined)} className="h-11 w-full text-[17px] text-brand active:opacity-60">
            Auswahl zurücksetzen
          </button>
        )}
        <p className="px-1 pb-4 text-center text-[13px] text-muted">
          Preise inkl. MwSt. Monatsabo monatlich kündbar, Jahresabo läuft 12 Monate (Demo).
        </p>
      </div>
    </div>
  )
}
