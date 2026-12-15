import { CalendarDays, Info } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CATEGORIES, CATEGORY_KEYS, LOCATIONS } from '../data/categories'
import { db } from '../db/db'
import { addDays, addMonths, daysUntil, formatDate, todayISO } from '../lib/date'
import { addItem } from '../lib/items'
import type { CategoryKey, Item, Location, Nutrition } from '../types'
import { Button, FoodTile, LOCATION_ICONS, Segmented, Sheet, Stepper } from './ui'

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
    ['+3 Tage', addDays(todayISO(), 3)],
    ['+1 Woche', addDays(todayISO(), 7)],
    ['+2 Wo.', addDays(todayISO(), 14)],
    ['+1 Monat', addMonths(todayISO(), 1)],
  ]
  const n = draft.nutrition

  return (
    <Sheet open onClose={onClose} title={draft.notFound ? 'Neues Produkt' : 'Hinzufügen'}>
      {draft.notFound && (
        <p className="mb-4 flex gap-2.5 rounded-2xl bg-gelb-hell p-3.5 text-sm font-medium text-[#7a5212]">
          <Info size={18} className="mt-0.5 shrink-0" />
          Dieses Produkt kennen wir noch nicht. Gib einen Namen ein, beim nächsten Scan erkennt FridgeIQ es sofort.
        </p>
      )}

      {/* Produkt */}
      <div className="flex items-center gap-4 rounded-[1.5rem] bg-white p-3.5 shadow-card">
        <FoodTile emoji={draft.emoji} imageUrl={draft.imageUrl} category={category} size={76} />
        <div className="min-w-0 flex-1">
          <input className="font-display w-full rounded-xl bg-transparent text-[1.35rem] font-semibold leading-tight outline-none placeholder:text-braun-hell focus:bg-beige"
            placeholder="Produktname" value={name} onChange={(e) => setName(e.target.value)} autoFocus={draft.notFound || !draft.name} />
          <p className="mt-0.5 truncate text-sm font-medium text-braun">
            {[draft.brand, draft.packageSize].filter(Boolean).join(' · ') || CATEGORIES[category].label}
          </p>
        </div>
      </div>
      {n?.kcal != null && (
        <>
          <div className="mt-2.5 grid grid-cols-4 gap-2 text-center">
            {[[`${Math.round(n.kcal)}`, 'kcal'], [n.protein, 'Eiweiß'], [n.carbs, 'Kohlenh.'], [n.fat, 'Fett']].map(([v, l]) => (
              <div key={l as string} className="rounded-2xl bg-white/70 py-2">
                <p className="text-[15px] font-extrabold">{v == null ? '–' : typeof v === 'number' ? `${de(v)} g` : v}</p>
                <p className="text-[11px] font-semibold text-braun">{l}</p>
              </div>
            ))}
          </div>
          <p className="mt-1 text-center text-[11px] font-medium text-braun-hell">Nährwerte pro 100 g</p>
        </>
      )}

      {/* Haltbarkeit – Stil wie auf dem Plakat */}
      <div className="mt-4 overflow-hidden rounded-[1.5rem] bg-wald text-white shadow-float">
        <div className="dots flex items-end justify-between gap-3 p-4">
          <div>
            <p className="text-[11px] font-extrabold tracking-[0.2em] text-white/70">HALTBAR BIS:</p>
            <p className="font-display mt-1 text-[2.4rem] font-semibold leading-none">{formatDate(expiry)}</p>
            <p className="mt-1.5 text-sm text-white/75">
              {days <= 0 ? 'Heute fällig' : `In ${days} ${days === 1 ? 'Tag' : 'Tagen'}`}
              {!dateTouched && ` · typisch ca. ${suggestedDays} Tage`}
            </p>
          </div>
          <label className="relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15" aria-label="Datum wählen">
            <CalendarDays size={22} />
            <input type="date" value={expiry} min={addDays(todayISO(), -30)}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="absolute inset-0 opacity-0" />
          </label>
        </div>
        <div className="grid grid-cols-4 gap-1.5 bg-black/10 p-2">
          {quick.map(([label, iso]) => (
            <button key={label} onClick={() => setDate(iso)}
              className={`rounded-xl py-2.5 text-[13px] font-bold transition ${expiry === iso && dateTouched ? 'bg-white text-wald' : 'text-white/90 active:bg-white/15'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {draft.hint && <p className="mt-2 px-1 text-xs font-medium text-braun">Tipp: {draft.hint}</p>}

      {/* Details */}
      <div className="mt-4 space-y-4 rounded-[1.5rem] bg-white p-4 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold">Menge</span>
          <div className="flex items-center gap-1.5">
            <Stepper value={quantity} onChange={setQuantity} />
            <select value={unit} onChange={(e) => setUnit(e.target.value)}
              className="h-12 w-[4.5rem] rounded-2xl bg-beige px-2 font-bold outline-none">
              {UNITS.map((u) => <option key={u}>{u}</option>)}
            </select>
          </div>
        </div>
        <div>
          <p className="mb-2 font-semibold">Lagerort</p>
          <Segmented<Location> value={location} onChange={setLocation}
            options={(Object.keys(LOCATIONS) as Location[]).map((l) => ({ value: l, label: LOCATIONS[l].short, icon: LOCATION_ICONS[l] }))} />
        </div>
        <div className="grid grid-cols-[1fr_6.5rem] gap-2">
          <label className="text-sm font-semibold">Kategorie
            <select value={category} onChange={(e) => changeCategory(e.target.value as CategoryKey)}
              className="mt-1.5 h-12 w-full rounded-2xl bg-beige px-3 font-medium outline-none">
              {CATEGORY_KEYS.map((k) => <option key={k} value={k}>{CATEGORIES[k].emoji} {CATEGORIES[k].label}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold">Preis €
            <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)}
              className="mt-1.5 h-12 w-full rounded-2xl bg-beige px-3 font-medium outline-none" />
          </label>
        </div>
      </div>

      <Button className="mt-5 w-full text-base" onClick={save} disabled={!name.trim()}>
        In den {LOCATIONS[location].label} legen
      </Button>
    </Sheet>
  )
}
