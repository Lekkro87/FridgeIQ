import { useLiveQuery } from 'dexie-react-hooks'
import { useLevelCelebration } from '../animations/useLevelCelebration'
import { db } from '../db/db'
import { todayISO } from '../lib/date'
import { useSettings } from '../lib/hooks'
import { impact, LEVELS } from '../lib/savings'

/** Feiert eine neue Stufe der Rettungs-Punkte (immer aktiv, zeigt selbst nichts an) */
export function LevelWatcher() {
  const settings = useSettings()
  const items = useLiveQuery(() => db.items.toArray(), [])
  const name = items && impact(items, todayISO()).level
  const level = name === undefined ? undefined : LEVELS.findIndex((l) => l.name === name)
  useLevelCelebration(settings && (settings.accountUserId ?? 'lokal'), level, name ?? '')
  return null
}
