import { Info } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CATEGORIES, CATEGORY_KEYS, LOCATIONS } from '../data/categories'
import { db, getSettings } from '../db/db'
import { addDays, addMonths, daysUntil, formatDate, todayISO } from '../lib/date'
import { addItem } from '../lib/items'
import type { CategoryKey, Item, Location, Nutrition } from '../types'
import { Field, OwnerField } from './ItemDetailSheet'
import { Button, FoodIcon, Group, Segmented, Sheet, Stepper } from './ui'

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
  days?: number // typische Haltbarkeit
  location?: Location
  unit?: string
  hint?: string
  notFound?: boolean
}

/** Zahl mit deutschem Komma */
const de = (n: number) => n.toLocaleString('de-AT')

export const UNITS = ['Stk', 'Pkg', 'g', 'kg', 'ml', 'l', 'Bund', 'Portion']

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

  // Beim Öffnen mit den Vorschlägen füllen
  useEffect(() => {
    if (!draft) return
    const cat = CATEGORIES[draft.category]
    setName(draft.name)
    setCategory(draft.category)
    setExpiry(addDays(todayISO(), draft.days ?? cat.days))
    setDateTouched(false)
    setQuantity(1)
    setUnit(draft.unit ?? (draft.barcode ? 'Pkg' : 'Stk'))
    setLocation(draft.location ?? cat.location)
    setPrice(cat.price.toFixed(2).replace('.', ','))
    // In der WG gehört Neues erstmal dir
    getSettings().then((s) => setOwner(s.memberId ?? null))
  }, [draft])

  if (!draft) return null

  const changeCategory = (c: CategoryKey) => {
    setCategory(c)
    // Datum nur anpassen, wenn der Nutzer es noch nicht selbst gewählt hat
    if (!dateTouched) setExpiry(addDays(todayISO(), CATEGORIES[c].days))
    setLocation(CATEGORIES[c].location)
    setPrice(CATEGORIES[c].price.toFixed(2).replace('.', ','))
  }
  const setDate = (iso: string) => { setExpiry(iso); setDateTouched(true) }

  const save = async () => {
    if (!name.trim()) return
    const emoji = draft.category === category ? draft.emoji : CATEGORIES[category].emoji
    const item = {
      name: name.trim(), emoji, category, quantity, unit, location, expiryDate: expiry,
      barcode: draft.barcode, brand: draft.brand, imageUrl: draft.imageUrl, nutrition: draft.nutrition,
      price: parseFloat(price.replace(',', '.')) || 0,
      ...(owner !== null || (await getSettings()).householdId ? { ownerId: owner } : {}),
    }
    await addItem(item)
    // Unbekannten Barcode merken → beim nächsten Scan sofort erkannt
    if (draft.barcode && draft.notFound) {
      await db.products.put({ barcode: draft.barcode, name: item.name, category })
    }
    onSaved(item)
  }

  const suggestedDays = draft.days ?? CATEGORIES[category].days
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
        <FoodIcon emoji={draft.emoji} imageUrl={draft.imageUrl} size={64} />
        <div className="min-w-0 flex-1">
          <input className="w-full rounded-lg bg-transparent text-[24px] font-bold leading-tight tracking-tight outline-none placeholder:text-faint focus:bg-card"
            placeholder="Produktname" value={name} onChange={(e) => setName(e.target.value)} autoFocus={draft.notFound || !draft.name} />
          <p className="truncate text-[15px] text-muted">
            {[draft.brand, draft.packageSize].filter(Boolean).join(' · ') || CATEGORIES[category].label}
          </p>
        </div>
      </div>
      {n?.kcal != null && (
        <Group className="mb-4 grid grid-cols-4 divide-x divide-line py-2.5 text-center">
          {[[`${Math.round(n.kcal)}`, 'kcal'], [n.protein, 'Eiweiß'], [n.carbs, 'Kohlenh.'], [n.fat, 'Fett']].map(([v, l]) => (
            <div key={l as string}>
              <p className="text-[16px] font-semibold tabular-nums">{v == null ? '–' : typeof v === 'number' ? `${de(v)} g` : v}</p>
              <p className="text-[12px] text-muted">{l}</p>
            </div>
          ))}
        </Group>
      )}

      {/* Haltbarkeit */}
      <p className="mb-1.5 px-4 text-[13px] text-muted">Haltbar bis</p>
      <Group>
        <label className="relative flex items-center justify-between gap-3 px-4 py-3">
          <span>
            <span className="block text-[22px] font-bold tabular-nums tracking-tight">{formatDate(expiry)}</span>
            <span className="text-[14px] text-muted">
              {days <= 0 ? 'Heute fällig' : `in ${days} ${days === 1 ? 'Tag' : 'Tagen'}`}
              {!dateTouched && ` · typisch ca. ${suggestedDays} Tage`}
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

      {/* Details */}
      <Group className="mt-4">
        <Field label="Menge">
          <Stepper value={quantity} onChange={setQuantity} />
          <select value={unit} onChange={(e) => setUnit(e.target.value)}
            className="h-8 rounded-[9px] bg-fill px-1.5 font-medium outline-none">
            {UNITS.map((u) => <option key={u}>{u}</option>)}
          </select>
        </Field>
        <div className="border-b border-line px-4 py-3">
          <Segmented<Location> value={location} onChange={setLocation}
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

      <Button className="mt-5 w-full" onClick={save} disabled={!name.trim()}>
        In den {LOCATIONS[location].label} legen
      </Button>
    </Sheet>
  )
}
