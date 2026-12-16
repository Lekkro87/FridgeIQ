import { Barcode, ChevronLeft, Globe, PenLine, ScanBarcode, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Scanner } from './Scanner'
import { Button, FoodIcon, Group, InputRow, Row, SearchField, Segmented, Sheet, useToast } from './ui'
import { NUTRITION_SOURCE } from '../data/freshFoods'
import { changeEntry, gramsFor, makeEntry, MEALS, nutritionFor, parseAmount } from '../lib/diary'
import { foodFromProduct, searchLocal, searchOnline } from '../lib/foodSearch'
import { formatNumber } from '../lib/nutritionGoal'
import { lookupBarcode } from '../lib/openFoodFacts'
import { addDiaryEntry, deleteDiaryEntry, updateDiaryEntry } from '../lib/store'
import type { DiaryEntry, Food, Meal } from '../types'

// Fenster zum Eintragen ins Kalorien-Tagebuch:
// Lebensmittel suchen (oder Barcode scannen / selbst eingeben) → Menge und Mahlzeit wählen → eintragen.
// Gespeichert wird erst beim Tippen auf „Eintragen“.

type Step = 'suche' | 'scan' | 'eigen' | 'menge'

const SOURCE_LABEL: Record<Food['source'], string> = {
  frisch: `Nährwerte: ${NUTRITION_SOURCE}`,
  produkt: 'Nährwerte: Open Food Facts',
  online: 'Nährwerte: Open Food Facts',
  eigen: 'Eigene Angaben',
}

export function FoodLogSheet({ open, onClose, date, meal, entry }: {
  open: boolean; onClose: () => void; date: string; meal: Meal
  /** zum Bearbeiten eines vorhandenen Eintrags */
  entry?: DiaryEntry
}) {
  const [step, setStep] = useState<Step>('suche')
  const [food, setFood] = useState<Food>()

  // Beim Öffnen zurücksetzen (bzw. direkt zur Menge, wenn ein Eintrag bearbeitet wird)
  useEffect(() => {
    if (!open) return
    setStep(entry ? 'menge' : 'suche')
    setFood(undefined)
  }, [open, entry])

  const pick = (f: Food) => { setFood(f); setStep('menge') }
  const title = entry ? 'Eintrag ändern' : step === 'menge' ? 'Menge' : step === 'scan' ? 'Barcode scannen' : step === 'eigen' ? 'Eigenes Lebensmittel' : 'Essen eintragen'
  const back = !entry && step !== 'suche' ? () => setStep('suche') : undefined

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {back && (
        <button type="button" onClick={back} className="-mt-1 mb-2 flex items-center gap-0.5 text-[17px] text-brand">
          <ChevronLeft size={22} /> Zurück
        </button>
      )}
      {step === 'suche' && <SearchStep onPick={pick} onScan={() => setStep('scan')} onManual={() => setStep('eigen')} />}
      {step === 'scan' && <ScanStep onPick={pick} onManual={() => setStep('eigen')} />}
      {step === 'eigen' && <ManualStep onPick={pick} />}
      {step === 'menge' && (entry || food) && (
        <AmountStep key={entry?.id ?? food!.key} food={entry ?? food!} entry={entry} date={date} meal={entry?.meal ?? meal} onDone={onClose} />
      )}
    </Sheet>
  )
}

/** Suche: zuletzt gegessen, frische Lebensmittel, gescannte Produkte und online in Open Food Facts */
function SearchStep({ onPick, onScan, onManual }: { onPick: (f: Food) => void; onScan: () => void; onManual: () => void }) {
  const [query, setQuery] = useState('')
  const [local, setLocal] = useState<Food[]>([])
  const [online, setOnline] = useState<Food[]>([])
  const [onlineState, setOnlineState] = useState<'leer' | 'laedt' | 'fertig' | 'offline' | 'fehler'>('leer')

  useEffect(() => { searchLocal(query).then(setLocal) }, [query])

  // Online erst nach kurzer Tipp-Pause suchen, alte Anfragen abbrechen
  useEffect(() => {
    const q = query.trim()
    setOnline([])
    if (q.length < 3) { setOnlineState('leer'); return }
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      setOnlineState('laedt')
      try {
        const res = await searchOnline(q, ctrl.signal)
        if (res.status === 'ok') { setOnline(res.foods); setOnlineState('fertig') }
        else setOnlineState(res.status === 'offline' ? 'offline' : 'fehler')
      } catch { /* abgebrochen */ }
    }, 450)
    return () => { clearTimeout(t); ctrl.abort() }
  }, [query])

  // Online-Treffer, die lokal schon vorkommen (gleicher Barcode), nicht doppelt zeigen
  const localCodes = new Set(local.map((f) => f.barcode).filter(Boolean))
  const onlineShown = online.filter((f) => !localCodes.has(f.barcode))
  const recent = local.filter((f) => f.key.startsWith('zuletzt-'))
  const rest = local.filter((f) => !f.key.startsWith('zuletzt-'))

  return (
    <div className="space-y-4">
      <SearchField value={query} onChange={setQuery} placeholder="z. B. Haferflocken, Apfel, Skyr" autoFocus />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" icon={ScanBarcode} onClick={onScan}>Barcode</Button>
        <Button variant="secondary" icon={PenLine} onClick={onManual}>Von Hand</Button>
      </div>

      {recent.length > 0 && <FoodList title="Zuletzt gegessen" foods={recent.slice(0, query ? 20 : 8)} onPick={onPick} />}
      {rest.length > 0 && <FoodList title={query ? 'In der App' : 'Frische Lebensmittel'} foods={rest.slice(0, 40)} onPick={onPick} />}

      {query.trim().length >= 3 && (
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 px-1 text-[13px] text-muted"><Globe size={14} /> Online (Open Food Facts)</p>
          {onlineState === 'laedt' && <p className="px-1 text-[15px] text-muted">Suche läuft …</p>}
          {onlineState === 'offline' && <p className="px-1 text-[15px] text-muted">Keine Internetverbindung. Du kannst das Lebensmittel selbst eingeben.</p>}
          {onlineState === 'fehler' && <p className="px-1 text-[15px] text-muted">Die Online-Suche antwortet gerade nicht. Versuch es später noch einmal.</p>}
          {onlineState === 'fertig' && onlineShown.length === 0 && <p className="px-1 text-[15px] text-muted">Online nichts mit Nährwerten gefunden.</p>}
          {onlineShown.length > 0 && <FoodList foods={onlineShown} onPick={onPick} />}
        </div>
      )}
      {query.trim().length > 0 && query.trim().length < 3 && local.length === 0 && (
        <p className="px-1 text-[15px] text-muted">Tippe mindestens 3 Buchstaben für die Online-Suche.</p>
      )}
    </div>
  )
}

function FoodList({ title, foods, onPick }: { title?: string; foods: Food[]; onPick: (f: Food) => void }) {
  return (
    <div>
      {title && <p className="mb-1.5 px-1 text-[13px] text-muted">{title}</p>}
      <Group>
        {foods.map((f) => (
          <Row key={f.key} onClick={() => onPick(f)}
            leading={<FoodIcon emoji={f.emoji} imageUrl={f.imageUrl} size={34} />}
            title={f.name}
            subtitle={[f.brand, `${formatNumber(f.per100.kcal)} kcal / 100 ${f.base}`].filter(Boolean).join(' · ')}
            chevron />
        ))}
      </Group>
    </div>
  )
}

/** Barcode scannen oder eintippen, Nährwerte aus Open Food Facts */
function ScanStep({ onPick, onManual }: { onPick: (f: Food) => void; onManual: () => void }) {
  const toast = useToast()
  const [loading, setLoading] = useState(false)
  const [code, setCode] = useState('')
  const [problem, setProblem] = useState<string>()

  const handle = async (raw: string) => {
    const c = raw.trim()
    if (!/^\d{6,14}$/.test(c)) return toast('Bitte einen gültigen Barcode (nur Ziffern) eingeben')
    setLoading(true)
    setProblem(undefined)
    const res = await lookupBarcode(c)
    setLoading(false)
    if (res.status === 'found') {
      const f = foodFromProduct(res.product)
      if (f) return onPick(f)
      setProblem(`„${res.product.name}“ hat keine Kalorienangabe. Gib die Werte von der Packung selbst ein.`)
    } else if (res.status === 'offline') setProblem('Keine Verbindung. Gib die Werte von der Packung selbst ein.')
    else setProblem('Produkt nicht gefunden. Gib die Werte von der Packung selbst ein.')
  }

  return (
    <div className="space-y-3">
      <Scanner active={!loading && !problem} onDetected={handle} hint={loading ? 'Produkt wird gesucht …' : 'Barcode in den Rahmen halten'} />
      <form className="flex items-center gap-2 rounded-2xl bg-card py-1.5 pl-4 pr-1.5" onSubmit={(e) => { e.preventDefault(); handle(code) }}>
        <Barcode size={20} className="shrink-0 text-muted" />
        <input inputMode="numeric" placeholder="Barcode eintippen" value={code} onChange={(e) => setCode(e.target.value)}
          className="min-w-0 flex-1 bg-transparent py-2 text-[17px] outline-none placeholder:text-faint" />
        <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-[15px] font-semibold text-white">Suchen</button>
      </form>
      {problem && (
        <Group className="space-y-3 p-4">
          <p className="text-[15px]">{problem}</p>
          <Button variant="secondary" icon={PenLine} onClick={onManual} className="w-full">Von Hand</Button>
        </Group>
      )}
    </div>
  )
}

/** Eigenes Lebensmittel: Werte pro 100 g von der Packung */
function ManualStep({ onPick }: { onPick: (f: Food) => void }) {
  const [name, setName] = useState('')
  const [kcal, setKcal] = useState('')
  const [protein, setProtein] = useState('')
  const [carbs, setCarbs] = useState('')
  const [fat, setFat] = useState('')
  const [error, setError] = useState<string>()

  const submit = () => {
    const k = parseAmount(kcal)
    const opt = (t: string) => (t.trim() ? parseAmount(t) : 0)
    const [p, c, f] = [opt(protein), opt(carbs), opt(fat)]
    if (!name.trim()) return setError('Bitte gib einen Namen ein.')
    if (!Number.isFinite(k) || k > 950) return setError('Bitte gib die kcal pro 100 g ein (0 bis 950).')
    if ([p, c, f].some((v) => !Number.isFinite(v) || v > 100)) return setError('Eiweiß, Kohlenhydrate und Fett: Zahlen von 0 bis 100 g.')
    if (p + c + f > 100) return setError('Eiweiß, Kohlenhydrate und Fett zusammen können nicht mehr als 100 g sein.')
    onPick({
      key: `eigen-${name.trim().toLowerCase()}`, name: name.trim(), emoji: '🍽️', source: 'eigen', base: 'g',
      per100: { kcal: Math.round(k), protein: p, carbs: c, fat: f },
    })
  }

  return (
    <div className="space-y-3">
      <p className="px-1 text-[15px] text-muted">Die Werte stehen auf der Packung in der Nährwerttabelle („pro 100 g“).</p>
      <Group>
        <InputRow label="Name" value={name} onChange={setName} placeholder="z. B. Müsliriegel" autoFocus maxLength={60} />
        <InputRow label="Kalorien" value={kcal} onChange={setKcal} placeholder="0" inputMode="decimal" suffix="kcal" />
        <InputRow label="Eiweiß" value={protein} onChange={setProtein} placeholder="0" inputMode="decimal" suffix="g" />
        <InputRow label="Kohlenhydrate" value={carbs} onChange={setCarbs} placeholder="0" inputMode="decimal" suffix="g" />
        <InputRow label="Fett" value={fat} onChange={setFat} placeholder="0" inputMode="decimal" suffix="g" />
      </Group>
      <p className="px-1 text-[13px] text-muted">Alle Werte pro 100 g. Eiweiß, Kohlenhydrate und Fett sind freiwillig.</p>
      {error && <p className="px-1 text-[15px] text-red">{error}</p>}
      <Button className="w-full" onClick={submit}>Weiter</Button>
    </div>
  )
}

/** Menge und Mahlzeit wählen, Nährwerte werden live berechnet */
function AmountStep({ food, entry, date, meal: startMeal, onDone }: {
  food: Food | DiaryEntry; entry?: DiaryEntry; date: string; meal: Meal; onDone: () => void
}) {
  const toast = useToast()
  const piece = food.piece
  const [unit, setUnit] = useState<DiaryEntry['unit']>(entry?.unit ?? (piece ? 'portion' : food.base))
  const [text, setText] = useState(entry ? String(entry.amount).replace('.', ',') : piece ? '1' : '100')
  const [meal, setMeal] = useState<Meal>(startMeal)
  const [busy, setBusy] = useState(false)

  const amount = parseAmount(text)
  const grams = Number.isFinite(amount) ? gramsFor(amount, unit, food) : NaN
  const valid = Number.isFinite(grams) && grams > 0 && grams <= 5000
  const n = useMemo(() => nutritionFor(food.per100, valid ? grams : 0), [food.per100, grams, valid])

  const units = [
    ...(piece ? [{ value: 'portion' as const, label: `${piece.label} (${formatNumber(piece.grams)} ${food.base})` }] : []),
    { value: food.base, label: food.base === 'ml' ? 'Milliliter' : 'Gramm' },
  ]
  const quick = unit === 'portion' ? ['0,5', '1', '2', '3'] : ['50', '100', '150', '200']

  const switchUnit = (u: DiaryEntry['unit']) => {
    if (u === unit) return
    // Menge umrechnen, damit die kcal gleich bleiben
    if (valid && piece) setText(u === 'portion' ? String(Math.round((grams / piece.grams) * 10) / 10).replace('.', ',') : String(Math.round(grams)))
    setUnit(u)
  }

  const save = async () => {
    if (!valid || busy) return
    setBusy(true)
    try {
      if (entry?.id != null) {
        await updateDiaryEntry({ ...changeEntry(entry, amount, unit, meal), id: entry.id })
        toast('Gespeichert')
      } else {
        await addDiaryEntry(makeEntry(food as Food, amount, unit, meal, date))
        toast(`${food.name} eingetragen`)
      }
      onDone()
    } catch {
      toast('Speichern hat nicht geklappt')
      setBusy(false)
    }
  }

  const remove = async () => {
    if (entry?.id == null) return
    await deleteDiaryEntry(entry.id)
    toast('Eintrag gelöscht')
    onDone()
  }

  return (
    <div className="space-y-4">
      <Group>
        <Row leading={<FoodIcon emoji={food.emoji} imageUrl={'imageUrl' in food ? food.imageUrl : undefined} size={40} />}
          title={<span className="font-semibold">{food.name}</span>}
          subtitle={[food.brand, `${formatNumber(food.per100.kcal)} kcal / 100 ${food.base}`].filter(Boolean).join(' · ')} />
      </Group>

      {units.length > 1 && <Segmented value={unit} onChange={switchUnit} options={units} />}

      <Group className="px-4 py-3">
        <label className="flex items-center gap-3">
          <span className="text-[17px]">Menge</span>
          <input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} autoFocus={!entry}
            className="min-w-0 flex-1 bg-transparent text-right text-[28px] font-bold tabular-nums outline-none" />
          <span className="text-[17px] text-muted">{unit === 'portion' ? piece?.label : food.base}</span>
        </label>
        {unit === 'portion' && piece && valid && (
          <p className="text-right text-[13px] text-muted">≈ {formatNumber(grams)} {food.base} (Richtwert)</p>
        )}
        <div className="mt-2 flex flex-wrap gap-1.5">
          {quick.map((q) => (
            <button key={q} type="button" onClick={() => setText(q)}
              className={`rounded-full px-3 py-1.5 text-[15px] font-medium ${text === q ? 'bg-ink text-white' : 'bg-fill'}`}>
              {q}{unit === 'portion' ? '' : ` ${food.base}`}
            </button>
          ))}
        </div>
      </Group>
      {!valid && text.trim() !== '' && <p className="px-1 text-[15px] text-red">Bitte eine Menge über 0 eingeben (höchstens 5 kg bzw. 5 l).</p>}

      <MacroLine kcal={n.kcal} protein={n.protein} carbs={n.carbs} fat={n.fat} />
      <p className="px-1 text-[13px] text-muted">{SOURCE_LABEL[food.source]}</p>

      <div>
        <p className="mb-1.5 px-1 text-[13px] text-muted">Mahlzeit</p>
        <Segmented value={meal} onChange={setMeal} options={MEALS.map((m) => ({ value: m.key, label: m.key === 'mittag' ? 'Mittag' : m.key === 'abend' ? 'Abend' : m.label }))} />
      </div>

      <Button className="w-full" onClick={save} disabled={!valid || busy}>{entry ? 'Speichern' : 'Eintragen'}</Button>
      {entry && <Button variant="destructive" icon={Trash2} onClick={remove} className="w-full">Eintrag löschen</Button>}
    </div>
  )
}

/** kcal groß, darunter Eiweiß/Kohlenhydrate/Fett in ihren festen Farben */
export function MacroLine({ kcal, protein, carbs, fat }: { kcal: number; protein: number; carbs: number; fat: number }) {
  const g = (v: number) => `${formatNumber(v, v < 10 && v % 1 ? 1 : 0)} g`
  return (
    <Group className="grid grid-cols-4 divide-x divide-line py-3 text-center">
      <div><p className="text-[20px] font-bold tabular-nums">{formatNumber(kcal)}</p><p className="text-[12px] text-muted">kcal</p></div>
      <div><p className="text-[17px] font-semibold tabular-nums text-protein">{g(protein)}</p><p className="text-[12px] text-muted">Eiweiß</p></div>
      <div><p className="text-[17px] font-semibold tabular-nums text-carbs">{g(carbs)}</p><p className="text-[12px] text-muted">Kohlenh.</p></div>
      <div><p className="text-[17px] font-semibold tabular-nums text-fat">{g(fat)}</p><p className="text-[12px] text-muted">Fett</p></div>
    </Group>
  )
}
