import { Check, ChefHat, Snowflake, Trash2, Utensils } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { CATEGORIES, LOCATIONS } from '../data/categories'
import { FRESH_NUTRITION, NUTRITION_SOURCE } from '../data/freshFoods'
import { tipsAllowed } from '../data/plans'
import { storageTipFor } from '../data/storageTips'
import { addMonths, formatDate, formatEuro, todayISO } from '../lib/date'
import { ampel, AMPEL_STYLES, expiryText } from '../lib/expiry'
import { useMembers, useSettings } from '../lib/hooks'
import { deleteItem, markDiscarded, restoreItem, undoClose } from '../lib/items'
import { useConsume } from '../lib/useRescue'
import { convert, stepFor, UNITS } from '../lib/stock'
import { insertShopping, updateItem } from '../lib/store'
import type { Item, Location } from '../types'
import { StorageTips } from './StorageTips'
import { Button, FoodIcon, Group, NutritionGrid, Segmented, Sheet, Stepper, useToast } from './ui'

/** Detailansicht eines Produkts: Menge ändern, bearbeiten, verbraucht / weggeworfen */
export function ItemDetailSheet({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const toast = useToast()
  const navigate = useNavigate()
  const settings = useSettings()
  const markUsed = useConsume()
  if (!item?.id) return null
  const id = item.id
  const update = (patch: Partial<Item>) => updateItem(id, patch)
  // Nährwerte: vom gescannten Produkt, sonst vom frischen Lebensmittel mit genau diesem Namen
  // (z. B. „Tomaten“, aber nicht „Passierte Tomaten“)
  const nutrition = item.nutrition ?? (item.barcode ? undefined : FRESH_NUTRITION[item.name])
  const nutritionSource = item.nutritionSource ?? (item.barcode ? 'Open Food Facts' : NUTRITION_SOURCE)
  const base = item.unit === 'ml' || item.unit === 'l' ? 'ml' : 'g'

  const consume = async () => {
    await markUsed(id)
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
  // Einheit wechseln: g ↔ kg und ml ↔ l rechnen um
  const changeUnit = (unit: string) => {
    const quantity = convert(item.quantity, item.unit, unit)
    update(quantity !== undefined ? { unit, quantity } : { unit })
  }
  // Falsch eingetragen: löschen, ohne dass es als weggeworfen zählt
  const remove = async () => {
    const row = await deleteItem(id)
    onClose()
    toast(`${item.name} gelöscht`, { label: 'Rückgängig', onClick: () => { if (row) restoreItem(row) } })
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
          <Stepper value={item.quantity} onChange={(v) => update({ quantity: v })} step={stepFor(item.unit)} />
          <select value={item.unit} onChange={(e) => changeUnit(e.target.value)} aria-label="Einheit"
            className="h-8 rounded-[9px] bg-fill px-1.5 font-medium outline-none">
            {(UNITS.includes(item.unit) ? UNITS : [item.unit, ...UNITS]).map((u) => <option key={u}>{u}</option>)}
          </select>
        </Field>
        <DateField label="Haltbar bis (MHD)" value={item.expiryDate} onChange={(d) => update({ expiryDate: d })} />
        <DateField label="Gekauft am" value={item.boughtAt ?? item.addedAt.slice(0, 10)} max={todayISO()}
          onChange={(d) => update({ boughtAt: d })} />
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
      {item.uid && item.status === 'aktiv' && item.quantity > 0 && (
        <Button variant="plain" icon={Utensils} className="mt-2.5 w-full" onClick={() => { onClose(); navigate(`/tagebuch?neu=1&vorrat=${item.uid}`) }}>
          Essen eintragen
        </Button>
      )}
      {canFreeze && (
        <Button variant="plain" icon={Snowflake} className="mt-2.5 w-full" onClick={freeze}>
          Einfrieren · hält ca. {freezeMonths} Monate
        </Button>
      )}
      {item.quantity <= 0 && (
        <p className="mt-4 rounded-2xl bg-amber-soft p-3.5 text-[15px] text-ink">Alles aufgebraucht? Dann tippe auf „Verbraucht“.</p>
      )}
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <Button icon={Check} onClick={consume}>Verbraucht</Button>
        <Button variant="destructive" icon={Trash2} onClick={discard}>Weggeworfen</Button>
      </div>
      <button type="button" onClick={remove} className="mt-3 w-full py-2 text-[15px] text-red active:opacity-60">
        Falsch eingetragen? Löschen
      </button>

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
  const family = useSettings()?.family
  if (!members.length || family) return null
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

/** Zeile mit Datum (TT.MM.JJJJ), Tippen öffnet die Datumsauswahl */
export function DateField({ label, value, onChange, max }: {
  label: string; value: string; onChange: (iso: string) => void; max?: string
}) {
  return (
    <Field label={label}>
      <label className="relative rounded-[9px] bg-fill px-3 py-1.5 text-[16px] font-medium">
        {formatDate(value)}
        <input type="date" value={value} max={max} onChange={(e) => e.target.value && (!max || e.target.value <= max) && onChange(e.target.value)}
          className="absolute inset-0 opacity-0" />
      </label>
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
