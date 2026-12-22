import test from 'node:test'
import assert from 'node:assert/strict'
import { MAX_MOVING, mergeRows, type Row } from '../src/animations/exitList.ts'
import { isShoppingDone, nextLevel } from '../src/animations/rewards.ts'

const id = (x: string) => x
const show = (rows: Row<string>[]) => rows.map((r) => `${r.key}:${r.state}`).join(' ')

test('beim ersten Laden bewegt sich nichts', () => {
  assert.equal(show(mergeRows(undefined, ['a', 'b'], id)), 'a:in b:in')
})
test('gelöschte Zeile bleibt an ihrer Stelle und klappt zu', () => {
  const start = mergeRows(undefined, ['a', 'b', 'c'], id)
  const rows = mergeRows(start, ['a', 'c'], id)
  assert.equal(show(rows), 'a:in b:leave c:in')
  assert.equal(show(mergeRows(rows, ['a', 'c'], id)), 'a:in b:leave c:in', 'erneutes Zeichnen ändert nichts')
})
test('erste, letzte und mehrere Zeilen auf einmal', () => {
  const start = mergeRows(undefined, ['a', 'b', 'c', 'd'], id)
  assert.equal(show(mergeRows(start, ['c'], id)), 'a:leave b:leave c:in d:leave')
  assert.equal(show(mergeRows(start, [], id)), 'a:leave b:leave c:leave d:leave')
})
test('Rückgängig während des Zuklappens baut die Zeile frisch auf', () => {
  const start = mergeRows(undefined, ['a', 'b'], id)
  const gone = mergeRows(start, ['a'], id)
  const back = mergeRows(gone, ['a', 'b'], id)
  assert.equal(show(back), 'a:in b#1:enter')
  assert.equal(show(mergeRows(mergeRows(back, ['a'], id), ['a', 'b'], id)), 'a:in b#2:enter')
})
test('Rückgängig nach dem Zuklappen klappt wieder auf', () => {
  assert.equal(show(mergeRows(mergeRows(undefined, ['a'], id), ['a', 'b'], id)), 'a:in b:enter')
})
test('große Änderungen (WG-Abgleich) laufen ohne Bewegung', () => {
  const many = Array.from({ length: MAX_MOVING + 1 }, (_, i) => `n${i}`)
  assert.ok(mergeRows(mergeRows(undefined, ['a'], id), ['a', ...many], id).every((r) => r.state === 'in'))
})

test('Stufe: erster Start still, danach genau einmal feiern', () => {
  const first = nextLevel(null, 'ich', 2, true)
  assert.deepEqual(first, { store: { account: 'ich', level: 2 }, celebrate: false })
  const up = nextLevel(first.store, 'ich', 3, true)
  assert.equal(up.celebrate, true)
  assert.equal(nextLevel(up.store, 'ich', 3, true).celebrate, false)
})
test('Stufe: nach Rückgängig nicht noch einmal', () => {
  const stored = { account: 'ich', level: 3 }
  assert.deepEqual(nextLevel(stored, 'ich', 2, true), { store: null, celebrate: false })
  assert.equal(nextLevel(stored, 'ich', 3, true).celebrate, false)
})
test('Stufe: Kontowechsel und WG-Abgleich bleiben still', () => {
  assert.deepEqual(nextLevel({ account: 'ich', level: 1 }, 'du', 4, true), { store: { account: 'du', level: 4 }, celebrate: false })
  assert.deepEqual(nextLevel({ account: 'ich', level: 1 }, 'ich', 2, false), { store: { account: 'ich', level: 2 }, celebrate: false })
})

test('Einkauf komplett nur beim eigenen Abhaken des letzten Eintrags', () => {
  const an = { checked: true }, aus = { checked: false }
  assert.equal(isShoppingDone(true, [an, an]), true)
  assert.equal(isShoppingDone(true, [an, aus]), false)
  assert.equal(isShoppingDone(false, [an, an]), false)
  assert.equal(isShoppingDone(true, []), false)
})
