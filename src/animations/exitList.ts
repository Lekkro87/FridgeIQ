/** Reine Logik für wegklappende Zeilen, ohne React, damit man sie testen kann. */

export type RowState = 'in' | 'enter' | 'leave'
export type Row<T> = { key: string; item: T; state: RowState }

/** Ändern sich mehr Zeilen auf einmal (Filter, WG-Abgleich), wird nichts bewegt. */
export const MAX_MOVING = 6

const baseKey = (row: Row<unknown>) => row.key.split('#')[0]

/**
 * Vergleicht die bisher gezeigten Zeilen mit den neuen Daten. Verschwundene
 * Einträge bleiben mit state "leave" an ihrer alten Stelle, bis sie zugeklappt sind.
 */
export function mergeRows<T>(prev: Row<T>[] | undefined, items: T[], keyOf: (item: T) => string): Row<T>[] {
  if (!prev) return items.map((item) => ({ key: keyOf(item), item, state: 'in' }))

  const old = new Map(prev.map((row) => [baseKey(row), row]))
  const wanted = new Set(items.map(keyOf))
  const removed = prev.filter((row) => row.state !== 'leave' && !wanted.has(baseKey(row))).length
  const added = items.filter((item) => (old.get(keyOf(item))?.state ?? 'leave') === 'leave').length
  if (removed + added > MAX_MOVING) return mergeRows(undefined, items, keyOf)

  const rows: Row<T>[] = items.map((item) => {
    const key = keyOf(item)
    const before = old.get(key)
    if (!before) return { key, item, state: 'enter' }
    // Rückgängig, während die Zeile noch zuklappt: neuer Schlüssel, damit die
    // weggewischte Zeile wieder ganz normal aufgebaut wird.
    if (before.state === 'leave') return { key: `${key}#${Number(before.key.split('#')[1] ?? 0) + 1}`, item, state: 'enter' }
    return { ...before, item }
  })

  let after = -1
  for (const row of prev) {
    const at = rows.findIndex((r) => baseKey(r) === baseKey(row))
    if (at >= 0) {
      after = at
    } else {
      rows.splice(++after, 0, { ...row, state: 'leave' })
    }
  }
  return rows
}
