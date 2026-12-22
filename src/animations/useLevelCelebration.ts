import { useEffect } from 'react'
import { useAnimations } from './AnimationLayer'
import { nextLevel, type StoredLevel } from './rewards'

const KEY = 'fridgeiq:gefeierte-stufe'
let lastOwnRescue = 0

/** Direkt nach einer eigenen Rettung aufrufen. Der WG-Abgleich ruft das nie auf. */
export const noteOwnRescue = () => { lastOwnRescue = Date.now() }

const read = (): StoredLevel | null => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null }
}

/**
 * Feiert eine neue Stufe genau einmal. Einmal in der App einbauen, dort wo sie
 * immer aktiv ist. account und level bleiben undefined, solange noch geladen wird.
 */
export function useLevelCelebration(account: string | undefined, level: number | undefined, name: string) {
  const { showLevelUp } = useAnimations()
  useEffect(() => {
    if (account === undefined || level === undefined) return
    const { store, celebrate } = nextLevel(read(), account, level, Date.now() - lastOwnRescue < 10_000)
    if (store) try { localStorage.setItem(KEY, JSON.stringify(store)) } catch { /* Speicher voll oder gesperrt */ }
    // Kurz warten, damit "+10 Punkte" zuerst kommt. Absichtlich ohne Abbruch:
    // die Stufe ist schon gemerkt, die Feier würde sonst verloren gehen.
    if (celebrate) setTimeout(() => showLevelUp(name), 400)
  }, [account, level, name, showLevelUp])
}
