import { Info } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAnimations } from '../animations/AnimationLayer'
import { CATEGORIES, CATEGORY_KEYS, LOCATIONS } from '../data/categories'
import { db, getSettings, isInWg } from '../db/db'
import { addDays, addMonths, daysUntil, formatDate, plural, todayISO } from '../lib/date'
import { useActiveItems } from '../lib/hooks'
import { addItem, addToExisting } from '../lib/items'
import { convert, findSame, mergeByDefault, packageAmount, stepFor, UNITS } from '../lib/stock'
import { storageTipFor } from '../data/storageTips'
import type { CategoryKey, Item, Location, Nutrition } from '../types'
import { DateField, Field, OwnerField } from './ItemDetailSheet'
import { formatQty } from './ItemRow'
import { StorageTips } from './StorageTips'
import { Button, FoodIcon, Group, NutritionGrid, Segmented, Sheet, Stepper } from './ui'

/** Vorausgefüllte Werte für das Hinzufügen-Formular */
export interface ItemDraft {
  name: string
  emoji: string
  category: CategoryKey
  barcode?: string
  brand?: string
  imageUrl?: string
  packageSize?: string
  nutrition?: Nutrition
  nutritionSource?: string // woher die Nährwerte stammen (Open Food Facts, USDA)
  days?: number // typische Haltbarkeit
  location?: Location
  unit?: string
  hint?: string
  notFound?: boolean
}

export function AddItemSheet({ draft, onClose, onSaved }: {
  draft: ItemDraft | null
  onClose: () => void
  onSaved: (item: Omit<Item, 'id' | 'addedAt' | 'status'>) => void
}) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState<CategoryKey>('sonstiges')
  const [expiry, setExpiry] = useState(todayISO())
  const [dateTouched, setDateTouched] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [unit, setUnit] = useState('Stk')
  const [location, setLocation] = useState<Location>('kuehlschrank')
  const [price, setPrice] = useState('')
  const [owner, setOwner] = useState<string | null>(null)
  const [bought, setBought] = useState(todayISO())
  // null = Vorschlag (lange Haltbares zusammenrechnen, Frisches als neue Zeile)
  const [mergeChoice, setMergeChoice] = useState<boolean | null>(null)
  const stock = useActiveItems() ?? []
  const { flyToPantry } = useAnimations()
  const picture = useRef<HTMLDivElement>(null)

  // Beim Öffnen mit den Vorschlägen füllen
  useEffect(() => {
    if (!draft) return
    const cat = CATEGORIES[draft.category]
    setName(draft.name)
    setCategory(draft.category)
    setExpiry(addDays(todayISO(), draft.days ?? cat.days))
    setDateTouched(false)
    setBought(todayISO())
    setMergeChoice(null)
    // Gescannte Packung: Menge aus der Packungsgröße (500 g), damit man später grammgenau abziehen kann
    const pack = packageAmount(draft.packageSize)
    setQuantity(pack?.quantity ?? 1)
    setUnit(pack?.unit ?? draft.unit ?? (draft.barcode ? 'Pkg' : 'Stk'))
    setLocation(draft.location ?? cat.location)
    setPrice(cat.price.toFixed(2).replace('.', ','))
    // In der WG gehört Neues erstmal dir
    getSettings().then((s) => setOwner(s.family ? null : s.memberId ?? null))
  }, [draft])

  if (!draft) return null

  const changeCategory = (c: CategoryKey) => {
    setCategory(c)
    // Datum nur anpassen, wenn der Nutzer es noch nicht selbst gewählt hat
    if (!dateTouched) setExpiry(addDays(bought, CATEGORIES[c].days))
    setLocation(CATEGORIES[c].location)
    setPrice(CATEGORIES[c].price.toFixed(2).replace('.', ','))
  }
  const setDate = (iso: string) => { setExpiry(iso); setDateTouched(true) }
  // Gefrierschrank: Datum nach Gefrier-Haltbarkeit vorschlagen (solange es nicht selbst gewählt wurde)
  const changeLocation = (l: Location) => {
    setLocation(l)
    if (dateTouched) return
    const months = storageTipFor({ name, category }).freezeMonths
    setExpiry(l === 'gefrierschrank' && months > 0
      ? addMonths(bought, months)
      : addDays(bought, draft.days ?? CATEGORIES[category].days))
  }
  // Kaufdatum: die geschätzte Haltbarkeit zählt ab dem Kauf
  const changeBought = (iso: string) => {
    if (iso > todayISO()) return
    if (!dateTouched) setExpiry(addDays(expiry, daysUntil(iso) - daysUntil(bought)))
    setBought(iso)
  }
  // Einheit wechseln: g ↔ kg und ml ↔ l rechnen um (500 g → 0,5 kg)
  const changeUnit = (u: string) => {
    const q = convert(quantity, unit, u)
    if (q !== undefined) setQuantity(q)
    setUnit(u)
  }

  // Schon im Vorrat (gleicher Ort, passende Einheit)? Dann kann man die Menge dazuzählen.
  const same = findSame(stock, { name, barcode: draft.barcode, unit, location })
  const merge = !!same && (mergeChoice ?? mergeByDefault(category))

  const save = async () => {
    if (!name.trim()) return
    const from = picture.current?.getBoundingClientRect() // vor dem Schließen merken
    const emoji = draft.category === category ? draft.emoji : CATEGORIES[category].emoji
    const item = {
      name: name.trim(), emoji, category, quantity, unit, location, expiryDate: expiry,
      barcode: draft.barcode, brand: draft.brand, imageUrl: draft.imageUrl, nutrition: draft.nutrition, nutritionSource: draft.nutritionSource,
      price: parseFloat(price.replace(',', '.')) || 0, boughtAt: bought,
      ...(owner !== null || isInWg(await getSettings()) ? { ownerId: owner } : {}),
    }
    if (!(merge && same?.id != null && await addToExisting(same.id, item))) await addItem(item)
    // Unbekannten Barcode merken → beim nächsten Scan sofort erkannt
    if (draft.barcode && draft.notFound) {
      await db.products.put({ barcode: draft.barcode, name: item.name, category })
    }
    onSaved(item)
    flyToPantry({ from, emoji: item.emoji, imageUrl: item.imageUrl })
  }

  const suggestedDays = draft.days ?? CATEGORIES[category].days
  const freezeMonths = storageTipFor({ name, category }).freezeMonths
  const days = daysUntil(expiry)
  const quick: [string, string][] = [
    ['3 Tage', addDays(todayISO(), 3)],
    ['1 Woche', addDays(todayISO(), 7)],
    ['2 Wochen', addDays(todayISO(), 14)],
    ['1 Monat', addMonths(todayISO(), 1)],
  ]
  const n = draft.nutrition

  return (
    <Sheet open onClose={onClose} title={draft.notFound ? 'Neues Produkt' : 'Hinzufügen'}>
      {draft.notFound && (
        <p className="mb-3 flex gap-2.5 rounded-2xl bg-amber-soft p-3.5 text-[15px] text-ink">
          <Info size={18} className="mt-0.5 shrink-0 text-amber" />
          Dieses Produkt kennen wir noch nicht. Gib einen Namen ein, beim nächsten Scan wird es sofort erkannt.
        </p>
      )}

      {/* Produkt */}
      <div className="flex items-center gap-4 px-1 pb-4">
        <div ref={picture}><FoodIcon emoji={draft.emoji} imageUrl={draft.imageUrl} size={64} /></div>
        <div className="min-w-0 flex-1">
          <input className="w-full rounded-lg bg-transparent text-[24px] font-bold leading-tight tracking-tight outline-none placeholder:text-faint focus:bg-card"
            placeholder="Produktname" value={name} onChange={(e) => setName(e.target.value)} autoFocus={draft.notFound || !draft.name} />
          <p className="truncate text-[15px] text-muted">
            {[draft.brand, draft.packageSize].filter(Boolean).join(' · ') || CATEGORIES[category].label}
          </p>
        </div>
      </div>
      {n?.kcal != null && (
        <div className="mb-4">
          <NutritionGrid n={n} source={draft.nutritionSource} />
        </div>
      )}

      {/* Haltbarkeit */}
      <p className="mb-1.5 px-4 text-[13px] text-muted">Haltbar bis (MHD)</p>
      <Group>
        <label className="relative flex items-center justify-between gap-3 px-4 py-3">
          <span>
            <span className="block text-[22px] font-bold tabular-nums tracking-tight">{formatDate(expiry)}</span>
            <span className="text-[14px] text-muted">
              {days <= 0 ? 'Heute fällig' : `in ${days} ${days === 1 ? 'Tag' : 'Tagen'}`}
              {!dateTouched && (location === 'gefrierschrank' && freezeMonths > 0
                ? ` · eingefroren ca. ${freezeMonths} Monate`
                : ` · typisch ca. ${plural(suggestedDays, 'Tag', 'Tage')}`)}
            </span>
          </span>
          <span className="rounded-[9px] bg-fill px-3 py-1.5 text-[15px] font-medium text-brand">Ändern</span>
          <input type="date" value={expiry} min={addDays(todayISO(), -30)}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="absolute inset-0 opacity-0" />
        </label>
        <div className="grid grid-cols-4 gap-1.5 border-t border-line p-2">
          {quick.map(([label, iso]) => (
            <button key={label} onClick={() => setDate(iso)}
              className={`rounded-[9px] py-2 text-[14px] font-medium transition ${expiry === iso && dateTouched ? 'bg-brand text-white' : 'bg-fill text-ink'}`}>
              {label}
            </button>
          ))}
        </div>
      </Group>
      {draft.hint && <p className="mt-1.5 px-4 text-[13px] text-muted">Tipp: {draft.hint}</p>}

      {/* Wie lagern, kurz; Rest über „Mehr Tipps“ */}
      <div className="mt-4">
        <StorageTips key={`${draft.name}-${category}`} item={{ name: name || draft.name, category }} location={location} compact />
      </div>

      {/* Details */}
      <Group className="mt-4">
        <Field label="Menge">
          <Stepper value={quantity} onChange={setQuantity} step={stepFor(unit)} />
          <select value={unit} onChange={(e) => changeUnit(e.target.value)}
            className="h-8 rounded-[9px] bg-fill px-1.5 font-medium outline-none">
            {(UNITS.includes(unit) ? UNITS : [unit, ...UNITS]).map((u) => <option key={u}>{u}</option>)}
          </select>
        </Field>
        <DateField label="Gekauft am" value={bought} onChange={changeBought} max={todayISO()} />
        <div className="border-b border-line px-4 py-3">
          <Segmented<Location> value={location} onChange={changeLocation}
            options={(Object.keys(LOCATIONS) as Location[]).map((l) => ({ value: l, label: LOCATIONS[l].short }))} />
        </div>
        <OwnerField value={owner} onChange={setOwner} />
        <Field label="Kategorie">
          <select value={category} onChange={(e) => changeCategory(e.target.value as CategoryKey)}
            className="max-w-[11rem] bg-transparent text-right text-muted outline-none" dir="rtl">
            {CATEGORY_KEYS.map((k) => <option key={k} value={k}>{CATEGORIES[k].label}</option>)}
          </select>
        </Field>
        <Field label="Preis (geschätzt)" last>
          <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)}
            className="w-16 bg-transparent text-right text-muted outline-none" />
          <span className="text-muted">€</span>
        </Field>
      </Group>

      {same && (
        <div className="mt-4">
          <p className="mb-1.5 px-4 text-[13px] text-muted">
            Schon im Vorrat: {formatQty(same)}, haltbar bis {formatDate(same.expiryDate)}
          </p>
          <Segmented value={merge ? 'ja' : 'nein'} onChange={(v) => setMergeChoice(v === 'ja')}
            options={[{ value: 'ja', label: 'Dazuzählen' }, { value: 'nein', label: 'Neue Packung' }]} />
          <p className="mt-1.5 px-4 text-[13px] text-muted">
            {merge
              ? `Danach ${formatQty({ quantity: (convert(quantity, unit, same.unit) ?? 0) + same.quantity, unit: same.unit })}. Es bleibt das frühere Ablaufdatum, damit wir rechtzeitig warnen.`
              : 'Eigene Zeile mit eigenem Ablaufdatum.'}
          </p>
        </div>
      )}

      <Button className="mt-5 w-full" onClick={save} disabled={!name.trim() || quantity <= 0}>
        {merge ? 'Zur Menge dazuzählen' : `In den ${LOCATIONS[location].label} legen`}
      </Button>
    </Sheet>
  )
}
