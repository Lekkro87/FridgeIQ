import { useEffect, useLayoutEffect, useReducer, useRef, type ReactNode } from 'react'
import { mergeRows, type Row, type RowState } from './exitList'
import { ROW_MS, SLACK_MS } from './motion'

type Timer = ReturnType<typeof setTimeout>

/**
 * Hält gelöschte Einträge noch 240 ms fest, damit sie zuklappen können.
 * Gespeichert wird völlig unabhängig davon: diese Liste schaut nur zu.
 *
 * items:    undefined, solange die Datenbank noch lädt
 * resetKey: ändert er sich (Filter, Suche), wird ohne Bewegung neu aufgebaut
 */
export function useCollapsingRows<T>(items: T[] | undefined, keyOf: (item: T) => string, resetKey = ''): Row<T>[] {
  const shown = useRef<{ resetKey: string; rows: Row<T>[] } | undefined>(undefined)
  const timers = useRef(new Map<string, Timer>())
  const [, rerender] = useReducer((n: number) => n + 1, 0)

  const before = shown.current?.resetKey === resetKey ? shown.current.rows : undefined
  const rows = items ? mergeRows(before, items, keyOf) : []

  useLayoutEffect(() => {
    if (!items) return
    shown.current = { resetKey, rows }
    // Jede Zeile in Bewegung bekommt genau einen Timer: danach ist sie weg bzw. normal.
    const moving = new Map(rows.filter((r) => r.state !== 'in').map((r) => [`${r.state} ${r.key}`, r]))
    for (const [id, timer] of timers.current) {
      if (!moving.has(id)) { clearTimeout(timer); timers.current.delete(id) }
    }
    for (const [id, { key, state }] of moving) {
      if (timers.current.has(id)) continue
      timers.current.set(id, setTimeout(() => {
        timers.current.delete(id)
        if (!shown.current) return
        shown.current.rows = state === 'leave'
          ? shown.current.rows.filter((r) => r.key !== key)
          : shown.current.rows.map((r) => (r.key === key ? { ...r, state: 'in' } : r))
        rerender()
      }, ROW_MS + SLACK_MS))
    }
  })
  useEffect(() => {
    const all = timers.current
    return () => { all.forEach((t) => clearTimeout(t)); all.clear() }
  }, [])

  return rows
}

/**
 * Hülle um eine Zeile, die auf- und zuklappen kann.
 * "group/swipe" und das versteckte <span> sorgen dafür, dass wie bisher nur die
 * letzte Zeile keine Trennlinie hat. Direkt darin muss SwipeRow oder Row stehen.
 */
export function CollapseRow({ id, state, children }: { id?: string | number; state: RowState; children: ReactNode }) {
  return (
    <div className="anim-row group/swipe" data-row-id={id} data-state={state} inert={state === 'leave'}>
      <div>{children}<span className="hidden" /></div>
    </div>
  )
}

/** Hülle um einen ganzen Abschnitt mit Überschrift. */
export function CollapseSection({ state, children }: { state: RowState; children: ReactNode }) {
  return <div className="anim-row" data-state={state} inert={state === 'leave'}><div>{children}</div></div>
}

/** Position einer Zeile, um dort "+10 Punkte" zu zeigen. Vor dem Speichern aufrufen. */
export const rowRect = (id: string | number) =>
  document.querySelector(`[data-row-id="${id}"]`)?.getBoundingClientRect()

/** Zustand eines ganzen Abschnitts: klappt mit Überschrift weg, wenn die letzte Zeile geht. */
export const sectionState = (rows: { state: RowState }[]): RowState =>
  rows.every((r) => r.state === 'leave') ? 'leave' : rows.every((r) => r.state === 'enter') ? 'enter' : 'in'

/**
 * Einkaufsliste: Ein abgehakter Eintrag bleibt kurz an seinem Platz (Haken und
 * Strich werden gezeichnet) und wandert erst danach in die andere Gruppe.
 */
export function useSettledGroup<T, G>(items: T[], keyOf: (item: T) => string, groupOf: (item: T) => G, ms = 420): (item: T) => G {
  const settled = useRef(new Map<string, G>())
  const timers = useRef(new Map<string, Timer>())
  const [, rerender] = useReducer((n: number) => n + 1, 0)

  useLayoutEffect(() => {
    const present = new Set(items.map(keyOf))
    for (const key of settled.current.keys()) if (!present.has(key)) settled.current.delete(key)
    for (const item of items) {
      const key = keyOf(item)
      const group = groupOf(item)
      if (!settled.current.has(key)) settled.current.set(key, group)
      const timer = timers.current.get(key)
      if (settled.current.get(key) === group) {
        if (timer) { clearTimeout(timer); timers.current.delete(key) }
      } else if (!timer) {
        timers.current.set(key, setTimeout(() => {
          timers.current.delete(key)
          settled.current.set(key, group)
          rerender()
        }, ms))
      }
    }
  })
  useEffect(() => {
    const all = timers.current
    return () => { all.forEach((t) => clearTimeout(t)); all.clear() }
  }, [])

  return (item) => settled.current.get(keyOf(item)) ?? groupOf(item)
}
