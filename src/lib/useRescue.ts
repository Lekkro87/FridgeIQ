import { useAnimations } from '../animations/AnimationLayer'
import { rowRect } from '../animations/CollapseList'
import { ROW_MS } from '../animations/motion'
import { noteOwnRescue } from '../animations/useLevelCelebration'
import { db } from '../db/db'
import { markConsumed } from './items'
import { isRescued, POINTS_PER_RESCUE } from './savings'

/** Als verbraucht markieren. War es rechtzeitig, schwebt „+10 Punkte“ an der Zeile hoch. */
export function useConsume() {
  const { showPoints } = useAnimations()
  return async (id: number) => {
    const at = rowRect(id) // vor dem Speichern, danach klappt die Zeile weg
    const item = await db.items.get(id)
    const rescued = !!item && isRescued({ ...item, status: 'verbraucht', closedAt: new Date().toISOString() })
    if (rescued) noteOwnRescue() // vor dem Speichern, damit eine neue Stufe gefeiert wird
    await markConsumed(id)
    if (rescued) setTimeout(() => showPoints(POINTS_PER_RESCUE, at), ROW_MS)
  }
}
