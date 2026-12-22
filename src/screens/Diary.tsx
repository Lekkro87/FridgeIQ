import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { CollapseRow, useCollapsingRows } from '../animations/CollapseList'
import { DaySummary } from '../components/CalorieSummary'
import { FoodLogSheet } from '../components/FoodLogSheet'
import { EmptyState, FoodIcon, Group, PageHeader, Row } from '../components/ui'
import { db } from '../db/db'
import { addDays, formatShort, todayISO } from '../lib/date'
import { MEALS, macroGoals, mealForTime, sumEntries } from '../lib/diary'
import { stockChoice, type StockChoice } from '../lib/foodSearch'
import { useSettings } from '../lib/hooks'
import { formatNumber, hasKcalGoal } from '../lib/nutritionGoal'
import type { DiaryEntry, Meal } from '../types'

// Kalorien-Tagebuch: was man an einem Tag gegessen hat, nach Mahlzeiten, mit Tagesziel und Verlauf.

const HISTORY_DAYS = 30

function dayLabel(iso: string) {
  const today = todayISO()
  if (iso === today) return 'Heute'
  if (iso === addDays(today, -1)) return 'Gestern'
  return formatShort(iso)
}

export default function Diary() {
  const settings = useSettings()
  const [params, setParams] = useSearchParams()
  const today = todayISO()
  const raw = params.get('tag')
  const date = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) && raw <= today ? raw : today
  // Beim Blättern liefert die Abfrage kurz noch den alten Tag, darum das Datum mitgeben
  const result = useLiveQuery(async () => ({ date, list: await db.diary.where('date').equals(date).sortBy('createdAt') }), [date])
  const loaded = result?.date === date ? result.list : undefined
  const entries = loaded ?? []
  const rows = useCollapsingRows(loaded, (e) => String(e.id), date)
  // Verlauf: Summen der letzten Tage mit Einträgen
  const history = useLiveQuery(async () => {
    const list = await db.diary.where('date').between(addDays(today, -HISTORY_DAYS), today, true, true).toArray()
    const byDay = new Map<string, DiaryEntry[]>()
    for (const e of list) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e])
    return [...byDay.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([day, es]) => ({ day, ...sumEntries(es) }))
  }, [today])

  const profile = settings?.profile
  const goal = hasKcalGoal(profile) ? profile.kcalGoal : undefined
  const macros = goal ? macroGoals(goal, profile?.body, profile?.weightGoal) : undefined
  const totals = sumEntries(entries)

  const [sheet, setSheet] = useState<{ meal: Meal; entry?: DiaryEntry; start?: StockChoice }>()
  // „Essen eintragen“ aus dem Plus-Menü: /tagebuch?neu=1, aus der Produktansicht zusätzlich &vorrat=<uid>
  useEffect(() => {
    if (params.get('neu') !== '1') return
    const uid = params.get('vorrat')
    params.delete('neu')
    params.delete('vorrat')
    setParams(params, { replace: true })
    if (!uid) return setSheet({ meal: mealForTime() })
    stockChoice(uid).then((start) => setSheet({ meal: mealForTime(), start }))
  }, [params, setParams])

  const goDay = (d: string) => setParams(d === today ? {} : { tag: d }, { replace: true })

  return (
    <div className="pb-6">
      <PageHeader title="Tagebuch" subtitle={goal ? `Tagesziel ${formatNumber(goal)} kcal` : 'Was du heute gegessen hast'} />

      <div className="space-y-6 px-4">
        {/* Tag wählen */}
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => goDay(addDays(date, -1))} aria-label="Vorheriger Tag"
            className="grid h-11 w-11 place-items-center rounded-full bg-card active:bg-fill"><ChevronLeft size={22} /></button>
          <p className="text-[17px] font-semibold">{dayLabel(date)}</p>
          <button type="button" onClick={() => goDay(addDays(date, 1))} aria-label="Nächster Tag" disabled={date >= today}
            className="grid h-11 w-11 place-items-center rounded-full bg-card active:bg-fill disabled:opacity-30"><ChevronRight size={22} /></button>
        </div>

        <DaySummary id={`${settings?.accountUserId ?? 'lokal'}:${date}`} loading={!loaded} totals={totals} goal={goal} macros={macros} label={`${dayLabel(date)} gegessen`} />

        {/* Mahlzeiten */}
        {MEALS.map((m) => {
          const list = entries.filter((e) => e.meal === m.key)
          const kcal = sumEntries(list).kcal
          return (
            <section key={m.key}>
              <div className="mb-1.5 flex items-center justify-between px-1">
                <h2 className="text-[22px] font-bold tracking-tight">{m.label}</h2>
                <span className="text-[15px] tabular-nums text-muted">{list.length ? `${formatNumber(kcal)} kcal` : ''}</span>
              </div>
              <Group>
                {rows.filter((r) => r.item.meal === m.key).map(({ key, item: e, state }) => (
                  <CollapseRow key={key} state={state}>
                  <Row onClick={() => setSheet({ meal: e.meal, entry: e })}
                    leading={<FoodIcon emoji={e.emoji} size={34} />}
                    title={e.name}
                    subtitle={`${amountText(e)} · E ${formatNumber(Math.round(e.protein))} g · K ${formatNumber(Math.round(e.carbs))} g · F ${formatNumber(Math.round(e.fat))} g`}
                    trailing={<span className="text-[15px] tabular-nums text-muted">{formatNumber(e.kcal)} kcal</span>} />
                  </CollapseRow>
                ))}
                <Row onClick={() => setSheet({ meal: m.key })}
                  leading={<span className="grid w-[34px] place-items-center text-brand"><Plus size={22} /></span>}
                  title={<span className="text-brand">Hinzufügen</span>} />
              </Group>
            </section>
          )
        })}

        {/* Verlauf der letzten Tage */}
        <section>
          <h2 className="mb-1.5 px-1 text-[22px] font-bold tracking-tight">Verlauf</h2>
          {!history ? null : history.length === 0 ? (
            <div className="-mx-4">
              <EmptyState animated emoji="🍽️" title="Noch keine Einträge" text="Sobald du etwas einträgst, siehst du hier deine Tage." />
            </div>
          ) : (
            <Group>
              {history.map((h) => (
                <Row key={h.day} onClick={() => goDay(h.day)} chevron
                  title={<span className={h.day === date ? 'font-semibold' : ''}>{dayLabel(h.day)}</span>}
                  subtitle={`E ${formatNumber(Math.round(h.protein))} g · K ${formatNumber(Math.round(h.carbs))} g · F ${formatNumber(Math.round(h.fat))} g`}
                  trailing={<span className="text-[15px] tabular-nums">{formatNumber(h.kcal)}{goal ? <span className="text-muted"> / {formatNumber(goal)}</span> : ''} kcal</span>} />
              ))}
            </Group>
          )}
        </section>
      </div>

      <FoodLogSheet open={!!sheet} onClose={() => setSheet(undefined)} date={date} meal={sheet?.meal ?? 'snack'} entry={sheet?.entry} start={sheet?.start} />
    </div>
  )
}

/** „150 g“ bzw. „2 Stk (240 g)“ */
function amountText(e: DiaryEntry) {
  const n = (v: number) => formatNumber(v, v % 1 ? 1 : 0)
  if (e.recipeId) return `${n(e.amount)} ${e.amount === 1 ? 'Portion' : 'Portionen'}`
  if (e.unit === 'portion') return `${n(e.amount)} ${e.piece?.label ?? 'Portion'} (${n(e.grams)} ${e.base})`
  return `${n(e.amount)} ${e.unit}`
}
