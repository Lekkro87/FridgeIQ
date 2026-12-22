import { useEffect, useState } from 'react'
import { useAnimationBusy } from './AnimationLayer'

/** Zuletzt gezeigter Wert je Schlüssel. Überlebt auch einen Seitenwechsel. */
const lastShown = new Map<string, number>()

/**
 * Gibt zuerst den alten Wert zurück und erst dann den neuen, wenn Haken, Punkte
 * usw. fertig sind. So wachsen Ring und Balken sichtbar, statt sich hinter dem
 * schließenden Fenster zu bewegen.
 *
 * key:   muss Konto und Tag enthalten, z. B. `${konto}:${tag}:kcal`
 * value: undefined, solange die Datenbank noch lädt (nicht 0!)
 */
export function useGrowingValue(key: string, value: number | undefined): number {
  const busy = useAnimationBusy()
  const [state, setState] = useState(() => ({ key, shown: lastShown.get(key) ?? value }))
  let shown = state.shown
  if (state.key !== key || (shown === undefined && value !== undefined)) {
    shown = lastShown.get(key) ?? value
    setState({ key, shown })
  }

  useEffect(() => {
    if (value === undefined || busy) return
    if (shown === value) {
      lastShown.set(key, value)
      return
    }
    // Kurzer Puffer: Datenbank und Haken melden sich nicht exakt gleichzeitig.
    const timer = setTimeout(() => {
      lastShown.set(key, value)
      setState({ key, shown: value })
    }, 120)
    return () => clearTimeout(timer)
  }, [key, value, shown, busy])

  return shown ?? 0
}
