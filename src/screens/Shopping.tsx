import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Lightbulb, Plus, Refrigerator, Tag, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { useAnimations } from '../animations/AnimationLayer'
import { StrikeText } from '../animations/CheckCircle'
import { CollapseRow, CollapseSection, sectionState, useCollapsingRows, useSettledGroup } from '../animations/CollapseList'
import { ROW_MS } from '../animations/motion'
import { isShoppingDone } from '../animations/rewards'
import { db } from '../db/db'
import { formatQty } from '../components/ItemRow'
import { Button, CheckCircle, EmptyState, Group, PageHeader, Row, Sheet, SwipeRow, useToast } from '../components/ui'
import { CATEGORIES, CATEGORY_KEYS, categoryFromTags, LOCATIONS } from '../data/categories'
import { findFreshFood } from '../data/freshFoods'
import { addDays, daysUntil, formatShort, plural, todayISO } from '../lib/date'
import { dealsFor, dealText, type Deal } from '../lib/deals'
import { useActiveItems, useDeals } from '../lib/hooks'
import { addItem, addToExisting } from '../lib/items'
import { findSame, mergeByDefault } from '../lib/stock'
import { deleteShopping, insertShopping, updateShopping } from '../lib/store'
import { normalize } from '../lib/recipeMatch'
import type { Item, ShoppingEntry } from '../types'

/** Findet Produkte im Vorrat, die zum eingegebenen Namen passen */
function inFridge(name: string, items: Item[]): Item[] {
  const n = normalize(name.trim())
  if (n.length < 3) return []
  const stem = n.replace(/(n|en|e|s)$/, '')
  return items.filter((i) => normalize(i.name).includes(stem) || n.includes(normalize(i.name)))
}

/** Schätzt für einen Listeneintrag Lagerort, Haltbarkeit und Menge */
function guess(e: ShoppingEntry) {
  // Frisches Lebensmittel nur bei gleicher Kategorie (sonst wird z. B. Kokosmilch aus der Dose zu frischer Milch)
  const found = findFreshFood(e.name)
  const fresh = found?.category === e.category ? found : undefined
  const cat = CATEGORIES[e.category]
  // Menge aus „200 g“ oder „2 Stk“ übernehmen, sonst 1
  const m = e.amount?.match(/^(\d+(?:[.,]\d+)?)\s*(g|kg|ml|l|Stk|Pkg|Bund)\b/i)
  return {
    emoji: fresh?.emoji ?? cat.emoji,
    location: fresh?.location ?? cat.location,
    days: fresh?.days ?? cat.days,
    quantity: m ? parseFloat(m[1].replace(',', '.')) : 1,
    unit: m ? m[2] : fresh?.unit ?? 'Stk',
    price: cat.price,
  }
}

export default function Shopping() {
  // undefined, solange geladen wird (sonst würden die Zeilen beim Öffnen „aufklappen“)
  const loaded = useLiveQuery(() => db.shopping.toArray(), [])
  const entries = loaded ?? []
  const { showShoppingDone } = useAnimations()
  const items = useActiveItems() ?? []
  const toast = useToast()
  const deals = useDeals()
  const [text, setText] = useState('')
  const [doneOpen, setDoneOpen] = useState(false)
  const [picked, setPicked] = useState<Set<number>>(new Set())

  const matches = inFridge(text, items)

  const add = async () => {
    const name = text.trim()
    if (!name) return
    const category = findFreshFood(name)?.category ?? categoryFromTags([], name)
    await insertShopping([{ name, category, checked: false, source: 'manuell', createdAt: new Date().toISOString() }])
    setText('')
  }

  const toggle = async (e: ShoppingEntry) => {
    await updateShopping(e.id!, { checked: !e.checked })
    // Letzten Eintrag abgehakt: feiern, sobald die Zeile in „Im Wagen“ angekommen ist
    if (isShoppingDone(!e.checked, await db.shopping.toArray())) setTimeout(showShoppingDone, 420 + ROW_MS)
  }
  const remove = async (e: ShoppingEntry) => {
    await deleteShopping([e.id!])
    const { id: _id, ...rest } = e
    toast(`${e.name} gelöscht`, { label: 'Rückgängig', onClick: () => insertShopping([rest]) })
  }

  const checked = entries.filter((e) => e.checked)

  // „Eingekauft“: Wenn schon etwas abgehakt ist, sind das die gekauften Sachen, sonst alles.
  const openDone = () => {
    setPicked(new Set((checked.length ? checked : entries).map((e) => e.id!)))
    setDoneOpen(true)
  }

  // Alle ausgewählten Einträge auf einmal in den Vorrat legen (mit geschätztem Ablaufdatum).
  // Lange Haltbares, das schon da ist (Nudeln, Konserven …), wird zur vorhandenen Menge dazugezählt.
  const moveToFridge = async () => {
    const chosen = entries.filter((e) => picked.has(e.id!))
    for (const e of chosen) {
      const g = guess(e)
      const item = {
        name: e.name, emoji: g.emoji, category: e.category, quantity: g.quantity, unit: g.unit,
        location: g.location, expiryDate: addDays(todayISO(), g.days), price: g.price,
      }
      const same = mergeByDefault(e.category) ? findSame(items, item) : undefined
      if (!(same?.id != null && await addToExisting(same.id, item))) await addItem(item)
    }
    await deleteShopping(chosen.map((e) => e.id!))
    setDoneOpen(false)
    toast(`${plural(chosen.length, 'Produkt', 'Produkte')} im Vorrat`)
  }

  // Abgehakte Einträge bleiben kurz an ihrem Platz und wandern dann nach „Im Wagen“
  const keyOf = (e: ShoppingEntry) => String(e.id)
  const settled = useSettledGroup(entries, keyOf, (e) => e.checked)
  const openRows = useCollapsingRows(loaded?.filter((e) => !settled(e)), keyOf)
  const doneRows = useCollapsingRows(loaded?.filter((e) => settled(e)), keyOf)

  const groups = CATEGORY_KEYS.map((k) => ({ key: k, rows: openRows.filter((r) => r.item.category === k) })).filter((g) => g.rows.length)
  const sections = [
    ...groups.map((g) => ({ key: g.key, title: CATEGORIES[g.key].label, muted: false, rows: g.rows })),
    ...(doneRows.length ? [{ key: 'wagen', title: 'Im Wagen', muted: true, rows: doneRows }] : []),
  ]

  return (
    <div>
      <PageHeader
        title="Einkauf"
        subtitle={entries.length ? `${checked.length} von ${entries.length} im Wagen` : 'Deine Einkaufsliste'}
        right={entries.length > 0 && (
          <button onClick={openDone} className="rounded-full bg-brand px-3.5 py-1.5 text-[15px] font-semibold text-white active:bg-brand-dark">
            Eingekauft
          </button>
        )}
      />

      <form className="mx-4 flex items-center gap-2 rounded-2xl bg-card py-1.5 pl-4 pr-1.5" onSubmit={(e) => { e.preventDefault(); add() }}>
        <input placeholder="Was brauchst du?" value={text} onChange={(e) => setText(e.target.value)}
          className="min-w-0 flex-1 bg-transparent py-2 text-[17px] outline-none placeholder:text-faint" />
        <button type="submit" disabled={!text.trim()} aria-label="Hinzufügen"
          className="grid h-10 w-10 place-items-center rounded-full bg-brand text-white disabled:bg-fill disabled:text-faint">
          <Plus size={22} strokeWidth={2.6} />
        </button>
      </form>
      {matches.length > 0 && (
        <div className="animate-rise mx-4 mt-2 flex gap-2.5 rounded-2xl bg-amber-soft p-3.5 text-[15px]">
          <Lightbulb size={18} className="mt-0.5 shrink-0 text-amber" />
          <p>
            Du hast noch{' '}
            {matches.map((m, i) => (
              <span key={m.id}>{i > 0 && '; '}<b>{formatQty(m)} {m.name}</b>
                {daysUntil(m.expiryDate) <= 0 ? ' (heute fällig)' : `, hält bis ${formatShort(m.expiryDate)}`}</span>
            ))}
          </p>
        </div>
      )}

      {entries.length === 0 && sections.length === 0 ? (
        <EmptyState emoji="🧺" title="Alles erledigt" text="Füge Einträge hinzu oder übernimm fehlende Zutaten aus einem Rezept." />
      ) : (
        <div className="mt-6 px-4">
          {sections.map((s) => {
            const state = sectionState(s.rows)
            return (
              <CollapseSection key={s.key} state={state}>
                <section className="pb-6">
                  <h2 className={`mb-2 px-1 text-[22px] font-bold tracking-tight ${s.muted ? 'text-muted' : ''}`}>{s.title}</h2>
                  <Group>
                    {s.rows.map(({ key, item: e, state: rowState }) => (
                      <CollapseRow key={key} state={state === 'in' ? rowState : 'in'}>
                        <EntryRow e={e} deals={e.checked ? [] : dealsFor(e.name, deals, todayISO())} onToggle={toggle} onRemove={remove} />
                      </CollapseRow>
                    ))}
                  </Group>
                </section>
              </CollapseSection>
            )
          })}

          <Button icon={Refrigerator} className="w-full" onClick={openDone}>
            {checked.length ? `${plural(checked.length, 'Produkt', 'Produkte')} in den Vorrat` : 'Alles eingekauft'}
          </Button>
        </div>
      )}

      {/* Einkauf abschließen: alles auf einmal in den Vorrat */}
      <Sheet open={doneOpen} onClose={() => setDoneOpen(false)} title="In den Vorrat legen">
        <div className="mb-1.5 flex items-baseline justify-between px-4 text-[13px] text-muted">
          <span>{picked.size} von {entries.length} ausgewählt</span>
          <button className="text-[15px] text-brand"
            onClick={() => setPicked(picked.size === entries.length ? new Set() : new Set(entries.map((e) => e.id!)))}>
            {picked.size === entries.length ? 'Keine' : 'Alle'}
          </button>
        </div>
        <Group>
          {entries.map((e) => {
            const g = guess(e)
            const on = picked.has(e.id!)
            return (
              <Row key={e.id}
                onClick={() => {
                  const next = new Set(picked)
                  if (on) next.delete(e.id!); else next.add(e.id!)
                  setPicked(next)
                }}
                leading={<span className="w-8 text-center text-[26px] leading-none">{g.emoji}</span>}
                title={e.name}
                subtitle={`${String(g.quantity).replace('.', ',')} ${g.unit} · ${LOCATIONS[g.location].label} · hält ca. ${
                  g.days >= 300 ? '1 Jahr' : g.days >= 60 ? `${Math.round(g.days / 30)} Monate` : plural(g.days, 'Tag', 'Tage')}`}
                trailing={<CheckCircle checked={on} />}
              />
            )
          })}
        </Group>
        <p className="mt-2 px-4 text-[13px] text-muted">Ablaufdaten sind geschätzt. Du kannst sie danach im Vorrat anpassen.</p>
        <Button icon={Refrigerator} className="mt-4 w-full" disabled={!picked.size} onClick={moveToFridge}>
          {plural(picked.size, 'Produkt', 'Produkte')} einräumen
        </Button>
      </Sheet>
    </div>
  )
}

function EntryRow({ e, deals, onToggle, onRemove }: { e: ShoppingEntry; deals: Deal[]; onToggle: (e: ShoppingEntry) => void; onRemove: (e: ShoppingEntry) => void }) {
  const note = [e.amount, e.source === 'rezept' ? 'aus Rezept' : e.source === 'nachkaufen' ? 'nachkaufen' : ''].filter(Boolean).join(' · ')
  return (
    // Nach rechts wischen = abhaken, nach links = löschen
    <SwipeRow
      right={{ label: e.checked ? 'Zurück' : 'Im Wagen', icon: Check, color: 'bg-brand', stay: true, run: () => onToggle(e) }}
      left={{ label: 'Löschen', icon: Trash2, color: 'bg-red', run: () => onRemove(e) }}>
    <Row
      onClick={() => onToggle(e)}
      leading={<CheckCircle checked={e.checked} />}
      title={<StrikeText done={e.checked}>{e.name}</StrikeText>}
      subtitle={(note || deals.length > 0) ? (
        <>
          {note}
          {deals.slice(0, 2).map((d) => (
            <span key={d.id} className="mt-0.5 flex items-center gap-1 font-medium text-brand">
              <Tag size={13} />{dealText(d)}
            </span>
          ))}
        </>
      ) : undefined}
      trailing={
        <span role="button" tabIndex={0} aria-label="Löschen"
          onClick={(ev) => { ev.stopPropagation(); onRemove(e) }}
          onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); onRemove(e) } }}
          className="-mr-2 grid h-9 w-9 place-items-center rounded-full text-faint active:bg-fill">
          <X size={18} strokeWidth={2.4} />
        </span>
      }
    />
    </SwipeRow>
  )
}
