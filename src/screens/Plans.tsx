import { Check, ChevronLeft, Clock, Crown, Info, Leaf, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, Segmented, useToast } from '../components/ui'
import { saveSettings } from '../db/db'
import { PERIODS, PLANS, planPrice } from '../data/plans'
import { billing, billingEnabled, refreshPlan, TEST_CARD } from '../lib/billing'
import { useSettings } from '../lib/hooks'
import type { Plan, PlanPeriod } from '../types'

// Abo-Seite: Basis und Premium, monatlich oder jährlich.
// Ohne Stripe (VITE_STRIPE_ENABLED) nur Demo mit lokaler Auswahl, sonst Bezahlen im Stripe-Testmodus.

/** Liste der Funktionen eines Abos (Haken = enthalten, Uhr = in der Demo noch nicht gebaut). dark = auf grünem Grund */
export function PlanFeatures({ plan, small, dark, className = '' }: { plan: Plan; small?: boolean; dark?: boolean; className?: string }) {
  const info = PLANS[plan]
  const text = small ? 'text-[15px]' : 'text-[16px]'
  const size = small ? 14 : 15
  const dot = dark ? 'bg-lime text-brand-dark' : 'bg-brand-soft text-brand'
  return (
    <ul className={`${small ? 'space-y-2' : 'space-y-3'} ${className}`}>
      {info.features.map((f) => (
        <li key={f} className={`flex gap-3 leading-snug ${text}`}>
          <span className={`mt-px flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full ${dot}`}>
            <Check size={size} strokeWidth={3} />
          </span>
          {f}
        </li>
      ))}
      {info.soon?.map((f) => (
        <li key={f} className={`flex gap-3 leading-snug ${text}`}>
          <Clock size={22} strokeWidth={2} className="shrink-0 text-muted" />
          <span>{f} <span className="text-[13px] text-muted">(in der Demo noch nicht verfügbar)</span></span>
        </li>
      ))}
    </ul>
  )
}

/** Preis eines Abos: groß der Betrag, beim Jahresabo mit Monatswert, Rabatt und Ersparnis */
export function PriceTag({ plan, period, small, dark }: { plan: Plan; period: PlanPeriod; small?: boolean; dark?: boolean }) {
  const p = planPrice(plan, period)
  const soft = dark ? 'text-white/70' : 'text-muted'
  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-x-1.5">
        <span className={`${small ? 'text-[30px]' : 'text-[42px]'} font-bold leading-none tracking-tight tabular-nums`}>{p.price}</span>
        <span className={`text-[15px] ${soft}`}>{p.unit}</span>
        {p.was && <span className={`text-[15px] tabular-nums line-through ${dark ? 'text-white/50' : 'text-faint'}`}>{p.was}</span>}
      </p>
      {(p.perMonth || p.saving) && (
        <p className={`mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] ${soft}`}>
          {p.discount && (
            <span className={`rounded-full px-2 py-0.5 font-semibold ${dark ? 'bg-lime text-brand-dark' : 'bg-lime-soft text-lime-ink'}`}>{p.discount}</span>
          )}
          {p.saving && <span className={`font-semibold ${dark ? 'text-lime' : 'text-lime-ink'}`}>{p.saving}</span>}
          {p.perMonth && <span>{p.perMonth}</span>}
        </p>
      )}
    </div>
  )
}

/**
 * Karte eines Abos. Premium ist grün hervorgehoben (dunkel), Basis weiß.
 * Mit onClick wird sie zum Auswahl-Knopf (Startfragen), sonst steht unten der Knopf aus children.
 */
export function PlanCard({ plan, period, small, selected, active, onClick, children }: {
  plan: Plan; period: PlanPeriod; small?: boolean; selected?: boolean; active?: string; onClick?: () => void; children?: ReactNode
}) {
  const info = PLANS[plan]
  const dark = plan === 'premium'
  const Icon = dark ? Crown : Leaf
  const Tag = onClick ? 'button' : 'section'
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick}
      className={`relative block w-full overflow-hidden rounded-[24px] p-5 text-left transition-shadow ${onClick ? 'active:opacity-90' : ''} ${
        dark ? 'bg-gradient-to-br from-brand to-brand-dark text-white' : 'bg-card'
      } ${selected ? (dark ? 'ring-[3px] ring-lime' : 'ring-[3px] ring-brand') : ''}`}>
      {dark && <span className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-lime/15 blur-2xl" />}
      {(active || info.badge) && (
        <div className="relative mb-3">
        {active ? (
            <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-[13px] font-semibold ${dark ? 'bg-lime text-brand-dark' : 'bg-brand text-white'}`}>{active}</span>
          ) : info.badge ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-lime px-2.5 py-1 text-[13px] font-semibold text-brand-dark">
              <Sparkles size={13} /> {info.badge}
            </span>
          ) : null}
        </div>
      )}
      <div className="relative flex items-start gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${dark ? 'bg-lime text-brand-dark' : 'bg-brand-soft text-brand'}`}>
          <Icon size={22} strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className={`${small ? 'text-[19px]' : 'text-[22px]'} font-bold leading-tight tracking-tight`}>{info.name}</h2>
          <p className={`text-[14px] ${dark ? 'text-white/70' : 'text-muted'}`}>{info.tagline}</p>
        </div>
        {onClick && (
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
            selected ? (dark ? 'border-lime bg-lime text-brand-dark' : 'border-brand bg-brand text-white') : dark ? 'border-white/40' : 'border-faint'}`}>
            {selected && <Check size={16} strokeWidth={3.2} />}
          </span>
        )}
      </div>
      <div className="relative mt-5"><PriceTag plan={plan} period={period} small={small} dark={dark} /></div>
      <div className={`relative mt-5 border-t pt-5 ${dark ? 'border-white/15' : 'border-line'}`}>
        <PlanFeatures plan={plan} small={small} dark={dark} />
      </div>
      {children && <div className="relative mt-6">{children}</div>}
    </Tag>
  )
}

/** Frage „Monatlich oder jährlich?“ mit Hinweis auf den Rabatt */
export function PeriodPicker({ value, onChange }: { value: PlanPeriod; onChange: (p: PlanPeriod) => void }) {
  const pct = (p: Plan) => Math.round(PLANS[p].yearlyDiscount * 100)
  return (
    <div>
      <h2 className="mb-2 text-[17px] font-semibold">Monatlich oder jährlich?</h2>
      <Segmented<PlanPeriod> value={value} onChange={onChange} options={PERIODS} />
      <p className="mt-2 px-1 text-[13px] text-muted">
        Im Jahresabo sparst du: <span className="font-semibold text-lime-ink">Basis {pct('basis')} %</span>, <span className="font-semibold text-lime-ink">Premium {pct('premium')} %</span>.
      </p>
    </div>
  )
}

export default function Plans() {
  const settings = useSettings()
  const navigate = useNavigate()
  const toast = useToast()
  const paid = billingEnabled ? settings?.subscription : undefined
  const current = billingEnabled ? paid?.plan : settings?.plan
  const currentPeriod = settings?.planPeriod ?? 'monat'
  const [period, setPeriod] = useState<PlanPeriod>()
  const shown = period ?? currentPeriod
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Zurück von Stripe: Stand beim Server abgleichen (die Adresse allein schaltet nie etwas frei)
  const [params, setParams] = useSearchParams()
  const checkout = params.get('checkout')
  const handled = useRef(false)
  useEffect(() => {
    if (!billingEnabled || handled.current) return
    handled.current = true
    void (async () => {
      try {
        await billing('sync')
      } catch (e) {
        if (checkout) setError((e as Error).message)
      }
      await refreshPlan()
      if (checkout === 'abbruch') toast('Bezahlung abgebrochen')
      if (checkout) setParams({}, { replace: true })
    })()
  }, [checkout, setParams, toast])

  /** Bei Stripe bezahlen bzw. das Abo dort verwalten */
  const openStripe = async (action: 'checkout' | 'portal', plan?: Plan) => {
    setBusy(true)
    setError('')
    try {
      const { url } = await billing(action, plan ? { plan, period: shown } : {})
      if (url) window.location.assign(url)
    } catch (e) {
      setError((e as Error).message)
    }
    setBusy(false)
  }

  const choose = async (plan: Plan | undefined) => {
    await saveSettings({ plan, planPeriod: plan ? shown : undefined })
    toast(plan ? `${PLANS[plan].name} ${shown === 'jahr' ? 'jährlich' : 'monatlich'} gewählt (Demo)` : 'Abo-Auswahl zurückgesetzt')
  }

  const end = paid?.end ? new Date(paid.end).toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''

  return (
    <div>
      <div className="pt-safe">
        <button onClick={() => navigate(-1)} className="flex h-11 items-center gap-0.5 pl-2 pr-4 text-[17px] text-brand active:opacity-60">
          <ChevronLeft size={28} strokeWidth={2.2} /> Zurück
        </button>
        <h1 className="px-4 text-[34px] font-bold leading-tight tracking-tight">FridgeIQ Abo</h1>
        <p className="px-4 pb-4 text-[15px] text-muted">
          {billingEnabled && !paid ? 'Ohne Abo nutzt du die Funktionen von Basis.' : 'Wähle das Abo, das zu dir passt.'}
        </p>
      </div>

      <div className="space-y-4 px-4">
        <p className="flex gap-2.5 rounded-[20px] bg-amber-soft p-3.5 text-[15px]">
          <Info size={18} className="mt-0.5 shrink-0 text-amber" />
          {billingEnabled
            ? <span>Testmodus: Es fließt kein Geld. Bezahle nur mit der Testkarte <span className="whitespace-nowrap font-semibold tabular-nums">{TEST_CARD}</span> (Datum in der Zukunft, beliebige Prüfziffer). Gib keine echte Karte ein.</span>
            : 'Demo zur Vorschau: Es wird nichts bezahlt und kein Abo abgeschlossen. Die Auswahl zeigt nur, was im Abo enthalten ist.'}
        </p>

        {error && <p className="px-1 text-[15px] text-red">{error}</p>}

        {paid && (
          <div className="rounded-[20px] bg-card p-4">
            <p className="text-[17px] font-semibold">{PLANS[paid.plan].name} · {paid.period === 'jahr' ? 'jährlich' : 'monatlich'}</p>
            <p className="mt-1 text-[15px] text-muted">
              {paid.paymentProblem ? 'Die letzte Zahlung hat nicht geklappt. Bitte prüfe deine Karte.'
                : paid.cancelAtEnd ? `Gekündigt, läuft noch bis ${end}.` : end ? `Verlängert sich am ${end}.` : 'Aktiv.'}
            </p>
            <Button className="mt-3 w-full" disabled={busy} onClick={() => openStripe('portal')}>Abo verwalten oder kündigen</Button>
          </div>
        )}

        <PeriodPicker value={shown} onChange={setPeriod} />

        {(Object.keys(PLANS) as Plan[]).map((key) => {
          const isCurrent = current === key
          const active = isCurrent && currentPeriod === shown
          const name = key === 'basis' ? 'Basis' : 'Premium'
          const every = shown === 'jahr' ? 'jährlich' : 'monatlich'
          return (
            <PlanCard key={key} plan={key} period={shown} selected={isCurrent}
              active={isCurrent ? `Aktiv · ${currentPeriod === 'jahr' ? 'jährlich' : 'monatlich'}` : undefined}>
              <Button className={`w-full ${key === 'premium' && !active ? '!bg-lime !text-brand-dark' : ''}`}
                variant={active ? 'secondary' : 'primary'} disabled={active || busy}
                onClick={() => (!billingEnabled ? choose(key) : openStripe(paid ? 'portal' : 'checkout', paid ? undefined : key))}>
                {active ? 'Gewählt'
                  : isCurrent ? `Auf ${every} wechseln`
                  : billingEnabled ? (paid ? `Zu ${name} wechseln` : `${name} ${every} abonnieren`)
                  : `${name} ${every} wählen`}
              </Button>
            </PlanCard>
          )
        })}

        {!billingEnabled && current && (
          <button onClick={() => choose(undefined)} className="h-11 w-full text-[17px] text-brand active:opacity-60">
            Auswahl zurücksetzen
          </button>
        )}
        <p className="px-1 pb-4 text-center text-[13px] text-muted">
          Preise inkl. MwSt. Monatsabo monatlich kündbar, Jahresabo läuft 12 Monate ({billingEnabled ? 'Testmodus' : 'Demo'}).
        </p>
      </div>
    </div>
  )
}
