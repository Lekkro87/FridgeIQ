import { Check, ChefHat, Snowflake, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { CATEGORIES, LOCATIONS } from '../data/categories'
import { FRESH_NUTRITION, NUTRITION_SOURCE } from '../data/freshFoods'
import { tipsAllowed } from '../data/plans'
import { storageTipFor } from '../data/storageTips'
import { addMonths, formatDate, formatEuro, todayISO } from '../lib/date'
import { ampel, AMPEL_STYLES, expiryText } from '../lib/expiry'
import { useMembers, useSettings } from '../lib/hooks'
import { markConsumed, markDiscarded, undoClose } from '../lib/items'
import { insertShopping, updateItem } from '../lib/store'
import type { Item, Location } from '../types'
import { StorageTips } from './StorageTips'
import { Button, FoodIcon, Group, NutritionGrid, Segmented, Sheet, Stepper, useToast } from './ui'

/** Detailansicht eines Produkts: Menge ändern, bearbeiten, verbraucht / weggeworfen */
export function ItemDetailSheet({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const toast = useToast()
  const navigate = useNavigate()
  const settings = useSettings()
  if (!item?.id) return null
  const id = item.id
  const update = (patch: Partial<Item>) => updateItem(id, patch)
  // Nährwerte: vom gescannten Produkt, sonst vom frischen Lebensmittel mit genau diesem Namen
  // (z. B. „Tomaten“, aber nicht „Passierte Tomaten“)
  const nutrition = item.nutrition ?? (item.barcode ? undefined : FRESH_NUTRITION[item.name])
  const nutritionSource = item.nutritionSource ?? (item.barcode ? 'Open Food Facts' : NUTRITION_SOURCE)
  const base = item.unit === 'ml' || item.unit === 'l' ? 'ml' : 'g'

  const consume = async () => {
    await markConsumed(id)
    onClose()
    toast(`${item.name} verbraucht. Nachkaufen?`, {
      label: 'Auf die Liste',
      onClick: () => {
        insertShopping([{ name: item.name, category: item.category, checked: false, source: 'nachkaufen', createdAt: new Date().toISOString() }])
      },
    })
  }
  // Einfrieren statt wegwerfen: in den Gefrierschrank, neues Ablaufdatum nach Gefrier-Haltbarkeit
  const freezeMonths = storageTipFor(item).freezeMonths
  // Einfrieren-Knopf gehört zu den Konservierungstipps (Premium)
  const canFreeze = freezeMonths > 0 && item.location !== 'gefrierschrank' && tipsAllowed(settings?.plan)
  const freeze = async () => {
    const before = { location: item.location, expiryDate: item.expiryDate }
    const expiryDate = addMonths(todayISO(), freezeMonths)
    await update({ location: 'gefrierschrank', expiryDate })
    toast(`Eingefroren, haltbar bis ${formatDate(expiryDate)}`, { label: 'Rückgängig', onClick: () => update(before) })
  }
  const discard = async () => {
    await markDiscarded(id)
    onClose()
    toast(`${item.name} weggeworfen`, { label: 'Rückgängig', onClick: () => undoClose(id) })
  }

  return (
    <Sheet open onClose={onClose}>
      <div className="flex items-center gap-4 px-1 pb-4">
        <FoodIcon emoji={item.emoji} imageUrl={item.imageUrl} size={64} />
        <div className="min-w-0 flex-1">
          <input defaultValue={item.name} onBlur={(e) => e.target.value.trim() && update({ name: e.target.value.trim() })}
            className="w-full rounded-lg bg-transparent text-[24px] font-bold leading-tight tracking-tight outline-none focus:bg-card" />
          {item.brand && <p className="text-[15px] text-muted">{item.brand}</p>}
          <p className={`text-[15px] font-semibold ${AMPEL_STYLES[ampel(item.expiryDate)].text}`}>{expiryText(item.expiryDate)}</p>
        </div>
      </div>

      <Group>
        <Field label="Menge">
          <Stepper value={item.quantity} onChange={(v) => update({ quantity: v })} />
          <span className="w-9 text-[15px] text-muted">{item.unit}</span>
        </Field>
        <Field label="Haltbar bis">
          <label className="relative rounded-[9px] bg-fill px-3 py-1.5 text-[16px] font-medium">
            {formatDate(item.expiryDate)}
            <input type="date" value={item.expiryDate} onChange={(e) => e.target.value && update({ expiryDate: e.target.value })}
              className="absolute inset-0 opacity-0" />
          </label>
        </Field>
        <div className="border-b border-line px-4 py-3">
          <Segmented<Location> value={item.location} onChange={(l) => update({ location: l })}
            options={(Object.keys(LOCATIONS) as Location[]).map((l) => ({ value: l, label: LOCATIONS[l].short }))} />
        </div>
        <OwnerField value={item.ownerId} onChange={(o) => update({ ownerId: o })} />
        <Field label="Kategorie"><span className="text-[16px] text-muted">{CATEGORIES[item.category].label}</span></Field>
        <Field label="Wert" last>
          <span className="text-[16px] text-muted">
            ca. {formatEuro(item.price)}{item.nutrition?.kcal != null && ` · ${Math.round(item.nutrition.kcal)} kcal/100 ${base}`}
          </span>
        </Field>
      </Group>

      <Button variant="plain" icon={ChefHat} className="mt-4 w-full" onClick={() => { onClose(); navigate(`/rezepte?zutat=${id}`) }}>
        Rezepte dafür finden
      </Button>
      {canFreeze && (
        <Button variant="plain" icon={Snowflake} className="mt-2.5 w-full" onClick={freeze}>
          Einfrieren · hält ca. {freezeMonths} Monate
        </Button>
      )}
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <Button icon={Check} onClick={consume}>Verbraucht</Button>
        <Button variant="destructive" icon={Trash2} onClick={discard}>Weggeworfen</Button>
      </div>

      <div className="mt-6 space-y-6">
        <StorageTips key={item.id} item={item} location={item.location} />
        {nutrition?.kcal != null && <NutritionGrid n={nutrition} source={nutritionSource} base={base} />}
      </div>
    </Sheet>
  )
}

/** WG: Auswahl, wem das Produkt gehört (ohne WG unsichtbar) */
export function OwnerField({ value, onChange }: { value: string | null | undefined; onChange: (o: string | null) => void }) {
  const members = useMembers()
  if (!members.length) return null
  return (
    <Field label="Gehört">
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}
        className="max-w-[11rem] bg-transparent text-right text-muted outline-none" dir="rtl">
        {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        <option value="">Gemeinsam</option>
      </select>
    </Field>
  )
}

/** Zeile mit Beschriftung links und Wert rechts */
export function Field({ label, children, last }: { label: string; children: ReactNode; last?: boolean }) {
  return (
    <div className="flex min-h-[52px] items-center gap-3 pl-4">
      <div className={`flex min-h-[52px] flex-1 items-center justify-between gap-3 py-2 pr-4 ${last ? '' : 'border-b border-line'}`}>
        <span className="text-[17px]">{label}</span>
        <div className="flex items-center gap-2">{children}</div>
      </div>
    </div>
  )
}
