/** Regeln, wann gefeiert wird. Reine Logik ohne React, damit man sie testen kann. */

export type StoredLevel = { account: string; level: number }

/**
 * Entscheidet, ob eine neue Stufe gefeiert wird.
 * - erster Start oder anderes Konto: Stufe still merken
 * - höhere Stufe: merken, und feiern, wenn ich selbst gerade etwas gerettet habe
 * - niedrigere Stufe (Rückgängig): nichts ändern, damit nicht noch einmal gefeiert wird
 */
export function nextLevel(stored: StoredLevel | null, account: string, level: number, ownRescue: boolean): { store: StoredLevel | null; celebrate: boolean } {
  if (stored?.account !== account) return { store: { account, level }, celebrate: false }
  if (level > stored.level) return { store: { account, level }, celebrate: ownRescue }
  return { store: null, celebrate: false }
}

/**
 * Einkauf komplett? Nur direkt nach dem eigenen Abhaken aufrufen, mit der Liste,
 * wie sie NACH dem Speichern aussieht.
 */
export const isShoppingDone = (nowChecked: boolean, listAfter: { checked: boolean }[]) =>
  nowChecked && listAfter.length > 0 && listAfter.every((item) => item.checked)
