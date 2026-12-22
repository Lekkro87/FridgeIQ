import { ChevronLeft } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, Link } from 'react-router'
import { Button, CheckCircle, Group, InputRow, Row, Segmented } from '../components/ui'
import { accountsEnabled, saveProfile } from '../lib/account'
import { loadDemoData } from '../lib/demo'
import { useSettings } from '../lib/hooks'
import {
  ACTIVITY, bmi, bmiText, bodyError, canLose, formatNumber, kcalGoal, MIN_KCAL, parseNumber, SEX_LABEL, tdee,
  weeklyChangeKg, WEIGHT_GOALS,
} from '../lib/nutritionGoal'
import { PLANS } from '../data/plans'
import { billingEnabled } from '../lib/billing'
import { PeriodPicker, PlanCard } from './Plans'
import type { Activity, Body, Household, Plan, PlanPeriod, Profile, Settings, Sex, WeightGoal } from '../types'

// Startfragen nach der Anmeldung: Name, wofür man die App nutzt, ob sie empfohlen wurde,
// Ernährungsziel. Mit Ziel: Körperdaten, Bewegung, abnehmen/halten/zunehmen → Tagesziel.
// Zum Schluss die Wahl zwischen Basis und Premium (Demo, ohne Zahlung).
// Mit goalOnly (Einstellungen → „Ziel ändern“) nur der Teil zum Ernährungsziel.

const HOUSEHOLDS: { key: Household; label: string; emoji: string }[] = [
  { key: 'allein', label: 'Allein', emoji: '🙋' },
  { key: 'wg', label: 'WG', emoji: '🏠' },
  { key: 'familie', label: 'Familie', emoji: '👨‍👩‍👧' },
]
const REASONS = [
  'Weniger Lebensmittel wegwerfen', 'Geld sparen', 'Gesünder essen', 'Abnehmen oder zunehmen',
  'Kochen lernen', 'Mealprep', 'Einkauf mit WG oder Familie',
]
const REFERRALS = ['Ja, von Freunden oder Familie', 'Ja, über Social Media', 'Ja, in der Schule oder Uni', 'Nein, selbst gefunden']
const TARGET_HINT: Record<WeightGoal, string> = {
  abnehmen: 'etwa 0,5 kg pro Woche',
  halten: 'so bleiben, wie es ist',
  zunehmen: 'langsam, etwa 0,3 kg pro Woche',
}

type Step = 'name' | 'reasons' | 'referral' | 'goal' | 'body' | 'activity' | 'target' | 'result' | 'plan'

export default function Onboarding({ goalOnly = false }: { goalOnly?: boolean }) {
  const settings = useSettings()
  if (!settings) return null
  return <Questions settings={settings} goalOnly={goalOnly} />
}

const toInput = (n?: number) => (n === undefined ? '' : String(n).replace('.', ','))

function Questions({ settings, goalOnly }: { settings: Settings; goalOnly: boolean }) {
  const navigate = useNavigate()
  const p = settings.profile
  const [name, setName] = useState(settings.name)
  const [household, setHousehold] = useState<Household>(settings.household)
  const [reasons, setReasons] = useState<string[]>(p?.reasons ?? [])
  const [referral, setReferral] = useState(p?.referral)
  const [hasGoal, setHasGoal] = useState<boolean | undefined>(p?.nutritionGoal)
  const [sex, setSex] = useState<Sex | undefined>(p?.body?.sex)
  const [age, setAge] = useState(toInput(p?.body?.age))
  const [height, setHeight] = useState(toInput(p?.body?.heightCm))
  const [weight, setWeight] = useState(toInput(p?.body?.weightKg))
  const [activity, setActivity] = useState<Activity | undefined>(p?.body?.activity)
  const [target, setTarget] = useState<WeightGoal | undefined>(p?.weightGoal)
  const [plan, setPlan] = useState<Plan | undefined>(settings.plan)
  const [period, setPeriod] = useState<PlanPeriod>(settings.planPeriod ?? 'monat')
  const [index, setIndex] = useState(0)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const steps: Step[] = [
    ...(goalOnly ? [] : (['name', 'reasons', 'referral'] as const)),
    'goal',
    ...(hasGoal ? (['body', 'activity', 'target', 'result'] as const) : []),
    // Mit echtem Abo (Stripe) wird nicht hier gewählt, sondern später unter Einstellungen → Abo
    ...(goalOnly || billingEnabled ? [] : (['plan'] as const)),
  ]
  const step = steps[index]
  const last = index === steps.length - 1

  const sizes = { age: parseNumber(age), heightCm: parseNumber(height), weightKg: parseNumber(weight) }
  const body: Body | undefined = sex && activity ? { sex, activity, ...sizes } : undefined
  // Abnehmen ist nicht für alle möglich (BMI unter 18,5); unter 18 nur mit Hinweis
  const loseOk = body ? canLose(body) : true
  const goal = target === 'abnehmen' && !loseOk ? undefined : target

  const [healthOk, setHealthOk] = useState(false) // Einwilligung für Gesundheitsdaten
  const canContinue = {
    name: name.trim().length > 0,
    reasons: true,
    referral: true,
    goal: hasGoal !== undefined,
    body: !!sex && age !== '' && height !== '' && weight !== '' && healthOk,
    activity: !!activity,
    target: !!goal,
    result: true,
    plan: true, // Abo-Wahl ist freiwillig (ohne Auswahl ist alles frei)
  }[step]

  const next = () => {
    if (step === 'body') {
      const problem = bodyError(sizes)
      if (problem) return setError(problem)
    }
    setError('')
    if (last) void finish()
    else setIndex(index + 1)
  }

  const finish = async (demo = false) => {
    setSaving(true)
    const profile: Profile = {
      reasons, referral, nutritionGoal: !!hasGoal,
      // Ohne Ziel keine Körperdaten speichern
      ...(hasGoal && body && goal ? { body, weightGoal: goal, kcalGoal: kcalGoal(body, goal) } : {}),
    }
    await saveProfile({
      ...(goalOnly ? {} : { name: name.trim(), household, ...(billingEnabled ? {} : { plan, planPeriod: period }) }),
      profile, profileDone: true, onboardingDone: true,
      // Rundgang nur beim allerersten Mal, nicht beim Ändern des Ziels
      ...(goalOnly ? {} : { tourPending: true }),
    })
    if (demo) await loadDemoData()
    if (goalOnly) navigate(-1)
  }

  const back = () => {
    setError('')
    if (index > 0) setIndex(index - 1)
    else if (goalOnly) navigate(-1)
  }

  const toggleReason = (r: string) => setReasons(reasons.includes(r) ? reasons.filter((x) => x !== r) : [...reasons, r])

  return (
    // goalOnly läuft innerhalb der App: dort hat <main> unten Platz für die Tableiste (pb-28), der hier wegfällt
    <div className={`pt-safe pb-safe mx-auto flex min-h-dvh max-w-lg flex-col px-5 ${goalOnly ? '-mb-28' : ''}`}>
      <div className="flex h-11 items-center gap-3">
        {index > 0 || goalOnly ? (
          <button onClick={back} className="-ml-2 flex h-11 w-[120px] shrink-0 items-center gap-0.5 text-[17px] text-brand active:opacity-60">
            <ChevronLeft size={28} strokeWidth={2.2} className="shrink-0" /> {index > 0 ? 'Zurück' : 'Abbrechen'}
          </button>
        ) : <span className="w-[108px] shrink-0" />}
        {/* Fortschritt */}
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-fill">
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
        </div>
      </div>

      <div key={step} className="animate-rise flex flex-1 flex-col justify-center py-6">
        {step === 'name' && (
          <>
            <Title>Wie heißt du?</Title>
            <input autoFocus maxLength={40} placeholder="Vorname" value={name} onChange={(e) => setName(e.target.value)}
              className="mt-4 rounded-[14px] bg-card px-4 py-3.5 text-[20px] outline-none placeholder:text-faint" />
            <h2 className="mt-10 text-[22px] font-bold tracking-tight">Wie wohnst du?</h2>
            <Group className="mt-3">
              {HOUSEHOLDS.map((h) => (
                <Row key={h.key} onClick={() => setHousehold(h.key)}
                  leading={<span className="w-8 text-center text-[24px] leading-none">{h.emoji}</span>}
                  title={h.label} trailing={<CheckCircle checked={household === h.key} />} />
              ))}
            </Group>
          </>
        )}

        {step === 'reasons' && (
          <>
            <Title>Wofür möchtest du FridgeIQ nutzen?</Title>
            <Hint>Du kannst mehreres auswählen.</Hint>
            <Group className="mt-5">
              {REASONS.map((r) => (
                <Row key={r} onClick={() => toggleReason(r)} title={r} trailing={<CheckCircle checked={reasons.includes(r)} />} />
              ))}
            </Group>
          </>
        )}

        {step === 'referral' && (
          <>
            <Title>Hat dir jemand FridgeIQ empfohlen?</Title>
            <Group className="mt-5">
              {REFERRALS.map((r) => (
                <Row key={r} onClick={() => setReferral(referral === r ? undefined : r)} title={r}
                  trailing={<CheckCircle checked={referral === r} />} />
              ))}
            </Group>
          </>
        )}

        {step === 'goal' && (
          <>
            <Title>Hast du ein Ernährungsziel?</Title>
            <Hint>Zum Beispiel abnehmen, Gewicht halten oder Muskeln aufbauen.</Hint>
            <Group className="mt-5">
              <Row onClick={() => setHasGoal(true)} title="Ja" subtitle="Wir berechnen dein Kalorienziel."
                trailing={<CheckCircle checked={hasGoal === true} />} />
              <Row onClick={() => setHasGoal(false)} title="Nein" subtitle="Geht auch später in den Einstellungen."
                trailing={<CheckCircle checked={hasGoal === false} />} />
            </Group>
          </>
        )}

        {step === 'body' && (
          <>
            <Title>Ein paar Angaben zu dir</Title>
            <Hint>Damit berechnen wir, wie viel Energie du am Tag brauchst.</Hint>
            <div className="mt-5">
              <Segmented<Sex> value={sex as Sex} onChange={setSex}
                options={(['w', 'm', 'd'] as const).map((s) => ({ value: s, label: SEX_LABEL[s] }))} />
            </div>
            <Group className="mt-3">
              <InputRow label="Alter" value={age} onChange={setAge} inputMode="numeric" maxLength={3} placeholder="z. B. 21" suffix="Jahre" />
              <InputRow label="Größe" value={height} onChange={setHeight} inputMode="numeric" maxLength={3} placeholder="z. B. 175" suffix="cm" />
              <InputRow label="Gewicht" value={weight} onChange={setWeight} inputMode="decimal" maxLength={5} placeholder="z. B. 70" suffix="kg" />
            </Group>
            <p className="mt-2 px-1 text-[13px] text-muted">
              {accountsEnabled ? 'Wird in deinem Konto gespeichert. Nur du siehst diese Angaben.' : 'Bleibt nur auf diesem Gerät.'}
            </p>
            <label className="mt-3 flex items-start gap-3 px-1 text-[15px]">
              <input type="checkbox" checked={healthOk} onChange={(e) => setHealthOk(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-brand" />
              <span>Ich willige ein, dass FridgeIQ diese Gesundheitsangaben (Alter, Größe, Gewicht, Bewegung) verarbeitet, um mein Kalorienziel zu berechnen. Ich kann das jederzeit widerrufen. Mehr dazu im <Link to="/datenschutz" className="text-brand underline">Datenschutz</Link>.</span>
            </label>
          </>
        )}

        {step === 'activity' && (
          <>
            <Title>Wie viel bewegst du dich?</Title>
            <Group className="mt-5">
              {(Object.keys(ACTIVITY) as Activity[]).map((a) => (
                <Row key={a} onClick={() => setActivity(a)} title={ACTIVITY[a].label} subtitle={ACTIVITY[a].hint}
                  trailing={<CheckCircle checked={activity === a} />} />
              ))}
            </Group>
          </>
        )}

        {step === 'target' && (
          <>
            <Title>Was möchtest du erreichen?</Title>
            <Group className="mt-5">
              {(Object.keys(WEIGHT_GOALS) as WeightGoal[]).map((g) => {
                const blocked = g === 'abnehmen' && !loseOk
                const reason = 'Bei deinem BMI empfehlen wir kein Abnehmen.'
                return (
                  <Row key={g} onClick={blocked ? undefined : () => setTarget(g)}
                    title={<span className={blocked ? 'text-faint' : ''}>{WEIGHT_GOALS[g].label}</span>}
                    subtitle={blocked ? reason : TARGET_HINT[g]}
                    trailing={!blocked && <CheckCircle checked={goal === g} />} />
                )
              })}
            </Group>
            {goal === 'abnehmen' && sizes.age < 18 && (
              <p className="mt-4 rounded-[14px] bg-amber-soft px-4 py-3 text-[15px] text-amber">
                Du bist unter 18 und wächst noch. Wir rechnen deshalb mit einem kleineren Minus (etwa 300 kcal). Bitte besprich das Abnehmen mit deinen Eltern oder einer Ärztin bzw. einem Arzt.
              </p>
            )}
          </>
        )}

        {step === 'result' && body && goal && <Result body={body} goal={goal} />}

        {step === 'plan' && (
          <>
            <Title>Wähle dein Abo</Title>
            <Hint>Demo zur Vorschau: Es wird nichts bezahlt und nichts abgebucht. Preise inkl. USt. Die Wahl ist freiwillig, du kannst auch ohne Auswahl weitermachen und sie später in den Einstellungen ändern.</Hint>
            <div className="mt-5"><PeriodPicker value={period} onChange={setPeriod} /></div>
            <div className="mt-4 space-y-3">
              {(Object.keys(PLANS) as Plan[]).map((key) => (
                <PlanCard key={key} plan={key} period={period} small selected={plan === key} onClick={() => setPlan(key)} />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="space-y-2.5 pb-3">
        {error && <p className="px-1 text-[15px] text-red">{error}</p>}
        <Button className="w-full" onClick={next} disabled={!canContinue || saving}>
          {last ? (goalOnly ? 'Speichern' : 'Los geht’s') : 'Weiter'}
        </Button>
        {last && canContinue && !goalOnly && (
          <Button variant="secondary" className="w-full bg-card" disabled={saving} onClick={() => void finish(true)}>
            Mit Beispieldaten starten
          </Button>
        )}
      </div>
    </div>
  )
}

/** Ergebnis: Tagesziel, BMI als Info, Bedarf ohne Ziel */
function Result({ body, goal }: { body: Body; goal: WeightGoal }) {
  const kcal = kcalGoal(body, goal)
  const need = Math.round(tdee(body) / 10) * 10
  const perWeek = weeklyChangeKg(body, goal)
  const value = bmi(body)
  const change = goal === 'halten' || Math.abs(perWeek) < 0.05 ? ''
    : ` · etwa ${formatNumber(Math.abs(perWeek), 1)} kg pro Woche`
  return (
    <>
      <Title>Dein Tagesziel</Title>
      <p className="mt-4 flex items-baseline gap-2">
        <span className="text-[54px] font-bold leading-none tracking-tight tabular-nums text-brand">{formatNumber(kcal)}</span>
        <span className="text-[22px] font-semibold text-muted">kcal</span>
      </p>
      <p className="mt-2 text-[17px] text-muted">pro Tag · {WEIGHT_GOALS[goal].label}{change}</p>
      <Group className="mt-6">
        <Row title="Bedarf ohne Ziel" trailing={<span className="text-muted tabular-nums">{formatNumber(need)} kcal</span>} />
        <Row title="Pro Mahlzeit" subtitle="bei drei Mahlzeiten am Tag"
          trailing={<span className="text-muted tabular-nums">{formatNumber(Math.round(kcal / 30) * 10)} kcal</span>} />
        <Row title="BMI" subtitle={bmiText(value)} trailing={<span className="text-muted tabular-nums">{formatNumber(value, 1)}</span>} />
      </Group>
      <p className="mt-3 px-1 text-[13px] text-muted">
        Richtwert nach der Mifflin-St-Jeor-Formel, keine medizinische Beratung. Beim Abnehmen rechnen wir nie mit weniger als{' '}
        {formatNumber(MIN_KCAL[body.sex])} kcal am Tag. Der BMI ist nur eine grobe Einordnung von Größe und Gewicht.
      </p>
    </>
  )
}

function Title({ children }: { children: string }) {
  return <h1 className="text-[30px] font-bold leading-tight tracking-tight">{children}</h1>
}

function Hint({ children }: { children: string }) {
  return <p className="mt-1 text-[17px] text-muted">{children}</p>
}
