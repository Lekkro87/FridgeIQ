import { Lightbulb, Plus, Refrigerator, X } from 'lucide-react'
import { useState } from 'react'
import { formatQty } from '../components/ItemRow'
import { Button, CheckCircle, EmptyState, PageHeader, useToast } from '../components/ui'
import { CATEGORIES, CATEGORY_KEYS, categoryFromTags } from '../data/categories'
import { findFreshFood } from '../data/freshFoods'
import { db } from '../db/db'
import { addDays, daysUntil, formatShort, plural, todayISO } from '../lib/date'
import { useActiveItems, useShopping } from '../lib/hooks'
import { addItem } from '../lib/items'
import { normalize } from '../lib/recipeMatch'
import type { Item, ShoppingEntry } from '../types'

/** Findet Produkte im Vorrat, die zum eingegebenen Namen passen */
function inFridge(name: string, items: Item[]): Item[] {
  const n = normalize(name.trim())
  if (n.length < 3) return []
  const stem = n.replace(/(n|en|e|s)$/, '')
  return items.filter((i) => normalize(i.name).includes(stem) || n.includes(normalize(i.name)))
}

export default function Shopping() {
  const entries = useShopping()
  const items = useActiveItems() ?? []
  const toast = useToast()
  const [text, setText] = useState('')

  const matches = inFridge(text, items)

  const add = async () => {
    const name = text.trim()
    if (!name) return
    const category = findFreshFood(name)?.category ?? categoryFromTags([], name)
    await db.shopping.add({ name, category, checked: false, source: 'manuell', createdAt: new Date().toISOString() })
    setText('')
  }

  const toggle = (e: ShoppingEntry) => db.shopping.update(e.id!, { checked: !e.checked })
  const remove = (e: ShoppingEntry) => db.shopping.delete(e.id!)

  const checked = entries.filter((e) => e.checked)
  const open = entries.filter((e) => !e.checked)

  // Abgehakte Einträge mit einem Tipp in den Vorrat übernehmen (mit geschätztem Ablaufdatum)
  const moveToFridge = async () => {
    for (const e of checked) {
      const fresh = findFreshFood(e.name)
      const cat = CATEGORIES[e.category]
      await addItem({
        name: e.name, emoji: fresh?.emoji ?? cat.emoji, category: e.category,
        quantity: 1, unit: fresh?.unit ?? 'Stk', location: fresh?.location ?? cat.location,
        expiryDate: addDays(todayISO(), fresh?.days ?? cat.days), price: cat.price,
      })
      await db.shopping.delete(e.id!)
    }
    toast(`${plural(checked.length, 'Produkt', 'Produkte')} im Vorrat. Ablaufdaten kannst du dort anpassen.`)
  }

  const groups = CATEGORY_KEYS.map((k) => ({ key: k, entries: open.filter((e) => e.category === k) })).filter((g) => g.entries.length)
  const progress = entries.length ? (checked.length / entries.length) * 100 : 0

  return (
    <div className="animate-fade">
      <PageHeader overline={entries.length ? `${checked.length} von ${entries.length} im Wagen` : 'Einkaufen'} title="Einkaufsliste" />

      {entries.length > 0 && (
        <div className="mx-5 mb-4 h-2 overflow-hidden rounded-full bg-sand">
          <div className="h-full rounded-full bg-gruen transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}

      <form className="mx-5 flex items-center gap-2 rounded-2xl bg-white p-1.5 pl-4 shadow-card" onSubmit={(e) => { e.preventDefault(); add() }}>
        <input placeholder="Was brauchst du?" value={text} onChange={(e) => setText(e.target.value)}
          className="min-w-0 flex-1 bg-transparent py-2.5 outline-none placeholder:text-braun-hell" />
        <button type="submit" disabled={!text.trim()} aria-label="Hinzufügen"
          className="grid h-11 w-11 place-items-center rounded-xl bg-wald text-white disabled:opacity-30">
          <Plus size={22} strokeWidth={2.6} />
        </button>
      </form>
      {matches.length > 0 && (
        <div className="animate-rise mx-5 mt-2.5 flex gap-2.5 rounded-2xl bg-gelb-hell p-3.5 text-sm text-[#7a5212]">
          <Lightbulb size={18} className="mt-0.5 shrink-0" />
          <p>
            Du hast noch{' '}
            {matches.map((m, i) => (
              <span key={m.id}>{i > 0 && '; '}<b>{formatQty(m)} {m.name}</b>
                {daysUntil(m.expiryDate) <= 0 ? ' (heute fällig)' : `, hält bis ${formatShort(m.expiryDate)}`}</span>
            ))}
          </p>
        </div>
      )}

      {entries.length === 0 ? (
        <EmptyState emoji="🧺" title="Alles erledigt" text="Füge Einträge hinzu oder übernimm fehlende Zutaten aus einem Rezept." />
      ) : (
        <div className="mt-6 space-y-5 px-5">
          {groups.map((g) => (
            <section key={g.key}>
              <h2 className="mb-2 flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.1em] text-braun">
                <span className="text-base">{CATEGORIES[g.key].emoji}</span>{CATEGORIES[g.key].label}
              </h2>
              <div className="divide-y divide-linie/70 overflow-hidden rounded-[1.5rem] bg-white shadow-card">
                {g.entries.map((e) => <Row key={e.id} e={e} onToggle={toggle} onRemove={remove} />)}
              </div>
            </section>
          ))}

          {checked.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-extrabold uppercase tracking-[0.1em] text-braun">Im Wagen</h2>
              <div className="divide-y divide-linie/70 overflow-hidden rounded-[1.5rem] bg-white/70 shadow-card">
                {checked.map((e) => <Row key={e.id} e={e} onToggle={toggle} onRemove={remove} />)}
              </div>
              <Button icon={Refrigerator} className="mt-3 w-full" onClick={moveToFridge}>
                {plural(checked.length, 'Produkt', 'Produkte')} in den Vorrat
              </Button>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

function Row({ e, onToggle, onRemove }: { e: ShoppingEntry; onToggle: (e: ShoppingEntry) => void; onRemove: (e: ShoppingEntry) => void }) {
  return (
    <div className="flex items-center gap-3 py-1 pl-4 pr-2">
      <button className="flex min-h-13 flex-1 items-center gap-3 text-left" onClick={() => onToggle(e)}>
        <CheckCircle checked={e.checked} />
        <span className="min-w-0">
          <span className={`block font-semibold ${e.checked ? 'text-braun-hell line-through' : ''}`}>{e.name}</span>
          {(e.amount || e.source !== 'manuell') && (
            <span className="block text-xs font-medium text-braun-hell">
              {[e.amount, e.source === 'rezept' ? 'aus Rezept' : e.source === 'nachkaufen' ? 'nachkaufen' : ''].filter(Boolean).join(' · ')}
            </span>
          )}
        </span>
      </button>
      <button onClick={() => onRemove(e)} aria-label="Löschen" className="grid h-10 w-10 place-items-center rounded-full text-braun-hell active:bg-beige">
        <X size={18} strokeWidth={2.4} />
      </button>
    </div>
  )
}
