import { askAiConsent } from '../lib/consent'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, Camera, ChevronLeft, FileUp, Info, Loader2, Lock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Field } from '../components/ItemDetailSheet'
import { Button, CheckCircle, FoodIcon, Group, NutritionGrid, Row, Section, Segmented, Sheet, useToast } from '../components/ui'
import { CATEGORIES, CATEGORY_KEYS, LOCATIONS } from '../data/categories'
import { db } from '../db/db'
import { accountsEnabled } from '../lib/account'
import { addDays, formatDate, formatEuro, todayISO } from '../lib/date'
import { useActiveItems, useSettings } from '../lib/hooks'
import { findReceipt, lookupNutrition, saveFridgePhoto, saveReceipt, scanFridge, scanReceipt } from '../lib/receipt'
import { formatQuantity, receiptHash, toReviewLines, type ReviewLine } from '../lib/receiptParse'
import { receiptBoughtAt, UNITS } from '../lib/stock'
import type { CategoryKey, Location, ReceiptRecord, ScannedReceipt } from '../types'

// „Rechnung scannen“ (/rechnung): Foto oder PDF → Claude liest die Positionen →
// Prüfliste zum Ändern und Abwählen → erst nach „In den Vorrat“ wird gespeichert.

const parseNum = (v: string) => parseFloat(v.replace(',', '.'))
/** Nährwerte gelten pro 100 ml bei Flüssigem, sonst pro 100 g */
const baseOf = (unit: string) => (unit === 'ml' || unit === 'l' ? 'ml' : 'g')

// Mit `fridge` ist es das Kühlschrankfoto (/kuehlschrankfoto): gleicher Ablauf, anderer Text,
// kein Verlauf und Produkte, die schon im Vorrat sind, sind zunächst abgewählt.
export default function Receipt({ fridge = false }: { fridge?: boolean }) {
  const settings = useSettings()
  const navigate = useNavigate()
  const toast = useToast()
  const stock = useActiveItems()
  const history = useLiveQuery(() => db.receipts.orderBy('createdAt').reverse().limit(10).toArray(), []) ?? []
  const camera = useRef<HTMLInputElement>(null)
  const picker = useRef<HTMLInputElement>(null)

  const [phase, setPhase] = useState<'start' | 'lesen' | 'pruefen'>('start')
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState<ScannedReceipt | null>(null)
  const [hash, setHash] = useState('')
  const [lines, setLines] = useState<ReviewLine[]>([])
  const [duplicate, setDuplicate] = useState<ReceiptRecord>()
  const [editKey, setEditKey] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const lookup = useRef<AbortController | null>(null)
  useEffect(() => () => lookup.current?.abort(), [])

  const locked = settings?.plan === 'basis'

  const onFile = async (file: File | undefined) => {
    if (!file) return
    if (!(await askAiConsent(fridge ? 'dein Foto' : 'dein Foto bzw. PDF (auf Bons können persönliche Angaben stehen)'))) return
    setError('')
    setPhase('lesen')
    try {
      const r = await (fridge ? scanFridge : scanReceipt)(file)
      const h = fridge ? '' : receiptHash(r)
      const dup = fridge ? undefined : await findReceipt(h)
      // Lebensmittel ohne Nährwerte werden danach online gesucht
      const review = toReviewLines(r, stock ?? [], receiptBoughtAt(r.date, todayISO()))
        .map((l) => (l.food && !l.nutrition ? { ...l, nutritionStatus: 'suchen' as const } : l))
      // Schon eingelesen: erstmal nichts anhaken, damit nichts doppelt im Vorrat landet
      setLines(dup ? review.map((l) => ({ ...l, include: false }))
        : fridge ? review.map((l) => ({ ...l, include: l.include && !l.inStock })) : review)
      setReceipt(r)
      setHash(h)
      setDuplicate(dup)
      setPhase('pruefen')
      lookup.current?.abort()
      lookup.current = new AbortController()
      // Ergebnis nur übernehmen, solange die Zeile noch sucht (nicht, wenn der Nutzer sie inzwischen geändert hat)
      lookupNutrition(review, (key, patch) => setLines((ls) => ls.map((l) =>
        l.key === key && l.nutritionStatus === 'suchen' ? { ...l, ...patch } : l)), lookup.current.signal)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Das hat nicht geklappt.')
      setPhase('start')
    }
  }

  const update = (key: string, patch: Partial<ReviewLine>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))

  const reset = () => { lookup.current?.abort(); setPhase('start'); setReceipt(null); setLines([]); setDuplicate(undefined) }

  const save = async () => {
    if (!receipt) return
    setSaving(true)
    try {
      const n = fridge ? await saveFridgePhoto(lines) : await saveReceipt(receipt, hash, lines)
      toast(`${n} ${n === 1 ? 'Lebensmittel' : 'Lebensmittel'} in den Vorrat übernommen`)
      navigate('/kuehlschrank')
    } catch {
      toast('Speichern hat nicht geklappt')
      setSaving(false)
    }
  }

  // ---------- Prüfliste ----------
  if (phase === 'pruefen' && receipt) {
    const chosen = lines.filter((l) => l.include && l.name.trim() && l.quantity > 0)
    const priced = receipt.items.reduce((s, i) => s + (i.price ?? 0), 0)
    const sumOff = receipt.total != null && Math.abs(priced - receipt.total) > 0.05
    const editing = lines.find((l) => l.key === editKey)
    const empty = !receipt.isReceipt || lines.length === 0

    return (
      <div>
        <div className="pt-safe">
          <button onClick={reset} className="flex h-11 items-center gap-0.5 pl-2 pr-4 text-[17px] text-brand active:opacity-60">
            <ChevronLeft size={28} strokeWidth={2.2} /> Abbrechen
          </button>
          <h1 className="px-4 text-[34px] font-bold leading-tight tracking-tight">Prüfen</h1>
          <p className="px-4 pb-4 text-[15px] text-muted">
            {fridge ? 'Erkannt auf deinem Foto'
              : [receipt.store, receipt.date && formatDate(receipt.date), receipt.total != null && `Summe ${formatEuro(receipt.total)}`]
                .filter(Boolean).join(' · ') || 'Beleg'}
          </p>
        </div>

        <div className="space-y-3 px-4">
          {empty && (
            <Notice tone="red">{fridge ? 'Auf dem Foto haben wir keine Lebensmittel erkannt. Probier ein helleres, schärferes Foto, am besten ein Fach nach dem anderen.' : 'Auf dieser Datei haben wir keine Einkäufe gefunden. Probier ein schärferes Foto, auf dem der ganze Beleg zu sehen ist.'}</Notice>
          )}
          {duplicate && (
            <Notice tone="amber">
              Diesen Beleg hast du am {formatDate(duplicate.createdAt.slice(0, 10))} schon eingelesen. Deshalb ist nichts angehakt. Hake nur an, was noch fehlt.
            </Notice>
          )}
          {sumOff && !empty && !fridge && (
            <Notice tone="amber">
              Die erkannten Preise ergeben {formatEuro(priced)}, auf dem Beleg steht {formatEuro(receipt.total!)}. Vergleiche die Liste mit dem Beleg, vielleicht fehlt eine Zeile.
            </Notice>
          )}
          {!empty && (
            <p className="flex gap-2 px-1 text-[13px] text-muted">
              <Info size={16} className="mt-px shrink-0" />
              Haltbarkeit und Nährwerte sind Vorschläge (Nährwerte aus Open Food Facts bzw. USDA). Tippe auf eine Zeile, um etwas zu prüfen oder zu ändern. {fridge ? 'Die KI kann sich irren und nicht alles sehen: Prüfe die Liste. Was schon im Vorrat ist, ist abgewählt. Das Haltbarkeitsdatum ist ein Vorschlag ab heute, nimm bei Bedarf das MHD von der Packung.' : 'Pfand, Tüten und Drogerie sind abgewählt.'}
            </p>
          )}
        </div>

        {!empty && (
          <Section className="mt-4">
            <Group>
              {lines.map((l) => (
                <div key={l.key} className="group/row flex items-center gap-2 pl-2">
                  <button type="button" aria-label={l.include ? 'Abwählen' : 'Auswählen'} onClick={() => update(l.key, { include: !l.include })}
                    className="grid h-11 w-10 shrink-0 place-items-center">
                    <CheckCircle checked={l.include} />
                  </button>
                  <button type="button" onClick={() => setEditKey(l.key)}
                    className={`flex min-h-[64px] min-w-0 flex-1 items-center gap-3 border-b border-line py-2.5 pr-4 text-left group-last/row:border-b-0 active:opacity-60 ${l.include ? '' : 'opacity-45'}`}>
                    <FoodIcon emoji={l.emoji} size={34} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[17px] leading-snug">{l.name}</span>
                      <span className="block truncate text-[14px] leading-snug text-muted">
                        {[l.brand, formatQuantity(l.quantity, l.unit), l.price != null && formatEuro(l.price)].filter(Boolean).join(' · ')}
                      </span>
                      {l.food && (
                        <span className="block truncate text-[13px] leading-snug text-muted">
                          bis {formatDate(l.expiryDate)} (Vorschlag)
                          {l.nutrition?.kcal != null ? ` · ${Math.round(l.nutrition.kcal)} kcal/100 ${baseOf(l.unit)}`
                            : l.nutritionStatus === 'suchen' ? ' · Nährwerte werden gesucht …' : ''}
                        </span>
                      )}
                      {l.inStock && (
                        <span className="block truncate text-[13px] leading-snug text-amber">
                          Schon im Vorrat: {l.inStock}{l.mergeId != null && (l.merge ? ' · wird dazugezählt' : ' · neue Zeile')}
                        </span>
                      )}
                    </span>
                  </button>
                </div>
              ))}
            </Group>
          </Section>
        )}

        <div className="space-y-2.5 px-4 pt-5">
          {!empty && (
            <Button className="w-full" disabled={!chosen.length || saving} onClick={save}>
              {chosen.length ? `${chosen.length} Lebensmittel in den Vorrat` : 'Nichts ausgewählt'}
            </Button>
          )}
          <Button variant="plain" className="w-full" onClick={reset}>{fridge ? 'Anderes Foto' : 'Anderen Beleg scannen'}</Button>
        </div>

        {editing && <LineSheet line={editing} onChange={(p) => update(editing.key, p)} onClose={() => setEditKey(null)} />}
      </div>
    )
  }

  // ---------- Start / Lesen ----------
  return (
    <div>
      <div className="pt-safe">
        <button onClick={() => navigate(-1)} className="flex h-11 items-center gap-0.5 pl-2 pr-4 text-[17px] text-brand active:opacity-60">
          <ChevronLeft size={28} strokeWidth={2.2} /> Zurück
        </button>
        <h1 className="px-4 text-[34px] font-bold leading-tight tracking-tight">{fridge ? 'Kühlschrankfoto' : 'Rechnung scannen'}</h1>
        <p className="px-4 pb-4 text-[15px] text-muted">{fridge ? 'Foto machen, die KI erkennt, was drin ist.' : 'Gekaufte Lebensmittel direkt in den Vorrat.'}</p>
      </div>

      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden"
        onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={picker} type="file" accept={fridge ? 'image/*' : 'image/*,application/pdf'} className="hidden"
        onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />

      <div className="space-y-4 px-4">
        {phase === 'lesen' ? (
          <Group className="flex flex-col items-center px-6 py-10 text-center">
            <Loader2 size={36} className="animate-spin text-brand" />
            <p className="mt-3 text-[17px] font-semibold">{fridge ? 'Foto wird ausgewertet …' : 'Rechnung wird gelesen …'}</p>
            <p className="mt-1 text-[15px] text-muted">Das dauert meist 10 bis 40 Sekunden.</p>
          </Group>
        ) : locked ? (
          <Group className="p-5">
            <p className="flex items-center gap-2 text-[17px] font-semibold"><Lock size={18} className="text-muted" /> Nur in Premium</p>
            <p className="mt-1 text-[15px] text-muted">{fridge ? 'Das Kühlschrankfoto' : 'Rechnung scannen'} ist im Abo FridgeIQ Premium enthalten.</p>
            <Button className="mt-4 w-full" onClick={() => navigate('/abo')}>Abo ansehen</Button>
          </Group>
        ) : !accountsEnabled ? (
          <Notice tone="amber">{fridge ? 'Das Kühlschrankfoto' : 'Rechnung scannen'} braucht ein Konto. In dieser Version ist die Anmeldung nicht eingerichtet.</Notice>
        ) : (
          <>
            <Group>
              <Row onClick={() => camera.current?.click()} chevron title={<span className="font-semibold">Foto machen</span>}
                subtitle={fridge ? 'Kühlschrank oder Schrank, am besten ein Fach nach dem anderen' : 'Kassenbon mit der Kamera'}
                leading={<span className="grid h-10 w-10 place-items-center rounded-[12px] bg-brand-soft text-brand"><Camera size={22} strokeWidth={2.2} /></span>} />
              <Row onClick={() => picker.current?.click()} chevron title={<span className="font-semibold">{fridge ? 'Bild wählen' : 'Bild oder PDF wählen'}</span>}
                subtitle={fridge ? 'Ein vorhandenes Foto aus der Galerie' : 'z. B. Online-Rechnung oder Screenshot'}
                leading={<span className="grid h-10 w-10 place-items-center rounded-[12px] bg-brand-soft text-brand"><FileUp size={22} strokeWidth={2.2} /></span>} />
            </Group>
            {error && <Notice tone="red">{error}</Notice>}
            <p className="px-1 text-[13px] text-muted">
              Das Bild wird nur zur Auswertung an Claude (KI von Anthropic) geschickt und von FridgeIQ nicht gespeichert.
              Du siehst alles in einer Liste und entscheidest, was in den Vorrat kommt.
            </p>
          </>
        )}
      </div>

      {!fridge && <Section title="Zuletzt eingelesen" className="mt-7">
        {history.length ? (
          <Group>
            {history.map((h) => (
              <Row key={h.id} title={h.store || 'Beleg'}
                subtitle={`${formatDate((h.date ?? h.createdAt).slice(0, 10))} · ${h.savedCount} von ${h.itemCount} übernommen`}
                trailing={h.total != null && <span className="text-[15px] tabular-nums text-muted">{formatEuro(h.total)}</span>} />
            ))}
          </Group>
        ) : (
          <p className="px-1 text-[15px] text-muted">Noch keine Rechnung eingelesen.</p>
        )}
      </Section>}
    </div>
  )
}

function Notice({ tone, children }: { tone: 'red' | 'amber'; children: React.ReactNode }) {
  return (
    <p className={`flex gap-2.5 rounded-[20px] p-3.5 text-[15px] ${tone === 'red' ? 'bg-red-soft' : 'bg-amber-soft'}`}>
      <AlertTriangle size={18} className={`mt-0.5 shrink-0 ${tone === 'red' ? 'text-red' : 'text-amber'}`} />
      <span>{children}</span>
    </p>
  )
}

/** Eine Zeile der Prüfliste bearbeiten */
function LineSheet({ line, onChange, onClose }: { line: ReviewLine; onChange: (p: Partial<ReviewLine>) => void; onClose: () => void }) {
  const input = 'w-24 rounded-[9px] bg-fill px-3 py-1.5 text-right text-[16px] tabular-nums outline-none'
  const changeCategory = (c: CategoryKey) => onChange({
    category: c, emoji: CATEGORIES[c].emoji, location: CATEGORIES[c].location, expiryDate: addDays(todayISO(), CATEGORIES[c].days),
  })
  return (
    <Sheet open onClose={onClose} title="Position ändern">
      <div className="flex items-center gap-4 px-1 pb-2">
        <FoodIcon emoji={line.emoji} size={56} />
        <input defaultValue={line.name} onChange={(e) => onChange({ name: e.target.value })} placeholder="Name"
          className="min-w-0 flex-1 rounded-lg bg-transparent text-[24px] font-bold tracking-tight outline-none focus:bg-card" />
      </div>
      <p className="mb-3 whitespace-pre-line px-1 text-[13px] text-muted">Auf dem Beleg: {line.raw || '–'}</p>

      <Group>
        <Field label="In den Vorrat">
          <button type="button" onClick={() => onChange({ include: !line.include })} aria-label="In den Vorrat"><CheckCircle checked={line.include} /></button>
        </Field>
        {line.mergeId != null && (
          <Field label="Zur Menge im Vorrat dazu">
            <button type="button" onClick={() => onChange({ merge: !line.merge })} aria-label="Zur Menge im Vorrat dazuzählen">
              <CheckCircle checked={!!line.merge} />
            </button>
          </Field>
        )}
        <Field label="Marke">
          <input defaultValue={line.brand ?? ''} placeholder="–" onChange={(e) => onChange({ brand: e.target.value })}
            className="w-40 rounded-[9px] bg-fill px-3 py-1.5 text-right text-[16px] outline-none" />
        </Field>
        <Field label="Menge">
          <input inputMode="decimal" defaultValue={String(line.quantity).replace('.', ',')} className={input}
            onChange={(e) => { const v = parseNum(e.target.value); if (v > 0 && v <= 100_000) onChange({ quantity: v }) }} />
          <select value={line.unit} onChange={(e) => onChange({ unit: e.target.value })} className="bg-transparent text-[16px] text-muted outline-none">
            {UNITS.map((u) => <option key={u}>{u}</option>)}
          </select>
        </Field>
        <Field label="Preis">
          <input inputMode="decimal" defaultValue={line.price != null ? line.price.toFixed(2).replace('.', ',') : ''} placeholder="–" className={input}
            onChange={(e) => { const v = parseNum(e.target.value); onChange({ price: Number.isFinite(v) && v >= 0 ? v : null }) }} />
          <span className="text-[16px] text-muted">€</span>
        </Field>
        <Field label="Kategorie">
          <select value={line.category} onChange={(e) => changeCategory(e.target.value as CategoryKey)}
            className="max-w-[12rem] bg-transparent text-right text-[16px] text-muted outline-none" dir="rtl">
            {CATEGORY_KEYS.map((c) => <option key={c} value={c}>{CATEGORIES[c].label}</option>)}
          </select>
        </Field>
        <Field label="Haltbar bis (MHD)">
          <label className="relative rounded-[9px] bg-fill px-3 py-1.5 text-[16px] font-medium">
            {formatDate(line.expiryDate)}
            <input type="date" value={line.expiryDate} onChange={(e) => e.target.value && onChange({ expiryDate: e.target.value })}
              className="absolute inset-0 opacity-0" />
          </label>
        </Field>
        <div className="px-4 py-3">
          <Segmented<Location> value={line.location} onChange={(l) => onChange({ location: l })}
            options={(Object.keys(LOCATIONS) as Location[]).map((l) => ({ value: l, label: LOCATIONS[l].short }))} />
        </div>
      </Group>
      <p className="mt-1.5 px-4 text-[13px] text-muted">Das Datum ist ein Vorschlag. Steht ein MHD auf der Packung, nimm das.</p>

      {line.food && (
        <div className="mt-5">
          <p className="mb-1.5 px-1 text-[15px] font-semibold">Nährwerte</p>
          {line.nutrition ? (
            <>
              <NutritionGrid n={line.nutrition} source={line.nutritionSource} base={baseOf(line.unit)} />
              <p className="mt-1 px-4 text-[13px] text-muted">Vorschlag. Passt das Produkt nicht, nimm die Werte raus.</p>
              <Button variant="plain" className="mt-2 w-full"
                onClick={() => onChange({ nutrition: undefined, nutritionSource: undefined, nutritionStatus: 'keine' })}>
                Nährwerte nicht übernehmen
              </Button>
            </>
          ) : (
            <p className="px-1 text-[15px] text-muted">
              {line.nutritionStatus === 'suchen' ? 'Werden gerade gesucht …' : 'Keine Nährwerte (nichts Passendes gefunden oder herausgenommen). Es wird ohne Nährwerte gespeichert.'}
            </p>
          )}
        </div>
      )}
      <Button className="mt-4 w-full" onClick={onClose}>Fertig</Button>
    </Sheet>
  )
}
