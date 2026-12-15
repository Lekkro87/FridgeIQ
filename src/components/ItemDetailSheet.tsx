import { CalendarDays, Check, ChefHat, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import { CATEGORIES, LOCATIONS } from '../data/categories'
import { db } from '../db/db'
import { formatDate, formatEuro } from '../lib/date'
import { markConsumed, markDiscarded, undoClose } from '../lib/items'
import type { Item, Location } from '../types'
import { AmpelPill, Button, FoodTile, LOCATION_ICONS, Segmented, Sheet, Stepper, useToast } from './ui'

/** Detailansicht eines Produkts: Menge ändern, bearbeiten, verbraucht / weggeworfen */
export function ItemDetailSheet({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const toast = useToast()
  const navigate = useNavigate()
  if (!item?.id) return null
  const id = item.id
  const update = (patch: Partial<Item>) => db.items.update(id, patch)

  const consume = async () => {
    await markConsumed(id)
    onClose()
    toast(`${item.name} verbraucht. Nachkaufen?`, {
      label: 'Auf die Liste',
      onClick: () => {
        db.shopping.add({ name: item.name, category: item.category, checked: false, source: 'nachkaufen', createdAt: new Date().toISOString() })
      },
    })
  }
  const discard = async () => {
    await markDiscarded(id)
    onClose()
    toast(`${item.name} weggeworfen`, { label: 'Rückgängig', onClick: () => undoClose(id) })
  }

  return (
    <Sheet open onClose={onClose}>
      <div className="-mt-12 flex flex-col items-center text-center">
        <FoodTile emoji={item.emoji} imageUrl={item.imageUrl} category={item.category} size={96} className="shadow-card" />
        <input defaultValue={item.name} onBlur={(e) => e.target.value.trim() && update({ name: e.target.value.trim() })}
          className="font-display mt-3 w-full rounded-xl bg-transparent text-center text-[1.75rem] font-semibold outline-none focus:bg-white" />
        <p className="text-sm font-medium text-braun">{[item.brand, CATEGORIES[item.category].label].filter(Boolean).join(' · ')}</p>
        <div className="mt-2"><AmpelPill expiryDate={item.expiryDate} /></div>
      </div>

      <div className="mt-5 divide-y divide-linie/70 rounded-[1.5rem] bg-white px-4 shadow-card">
        <Row label="Menge">
          <div className="flex items-center gap-2">
            <Stepper value={item.quantity} onChange={(v) => update({ quantity: v })} />
            <span className="w-8 text-sm font-semibold text-braun">{item.unit}</span>
          </div>
        </Row>
        <Row label="Haltbar bis">
          <label className="relative flex items-center gap-2 rounded-xl bg-beige px-3 py-2.5 font-bold">
            <CalendarDays size={17} className="text-braun" />
            {formatDate(item.expiryDate)}
            <input type="date" value={item.expiryDate} onChange={(e) => e.target.value && update({ expiryDate: e.target.value })}
              className="absolute inset-0 opacity-0" />
          </label>
        </Row>
        <div className="py-3.5">
          <p className="mb-2.5 font-semibold">Lagerort</p>
          <Segmented<Location> value={item.location} onChange={(l) => update({ location: l })}
            options={(Object.keys(LOCATIONS) as Location[]).map((l) => ({ value: l, label: LOCATIONS[l].short, icon: LOCATION_ICONS[l] }))} />
        </div>
        <Row label="Wert">
          <span className="text-sm font-semibold text-braun">
            ca. {formatEuro(item.price)}{item.nutrition?.kcal != null && ` · ${Math.round(item.nutrition.kcal)} kcal/100 g`}
          </span>
        </Row>
      </div>

      <Button variant="outline" icon={ChefHat} className="mt-4 w-full" onClick={() => { onClose(); navigate(`/rezepte?zutat=${id}`) }}>
        Rette es! Passende Rezepte
      </Button>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Button icon={Check} onClick={consume}>Verbraucht</Button>
        <Button variant="danger" icon={Trash2} onClick={discard}>Weggeworfen</Button>
      </div>
    </Sheet>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-16 items-center justify-between gap-3 py-2.5">
      <span className="font-semibold">{label}</span>
      {children}
    </div>
  )
}
