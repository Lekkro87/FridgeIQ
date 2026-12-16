import { ChevronDown, ChevronRight, CookingPot, Crown, Lightbulb, Refrigerator, Snowflake, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { tipsAllowed } from '../data/plans'
import { useSettings } from '../lib/hooks'
import { storageTipFor, THAW_TIP } from '../data/storageTips'
import type { Item, Location } from '../types'
import { Group } from './ui'

/**
 * „Lagern & haltbar machen“: wo man ein Lebensmittel lagert, Tipps gegen Verschwendung,
 * Einfrieren und andere Wege, es haltbar zu machen.
 * compact: zuerst nur der Lagerhinweis, der Rest über „Mehr Tipps“.
 */
export function StorageTips({ item, location, compact }: {
  item: Pick<Item, 'name' | 'category'>; location?: Location; compact?: boolean
}) {
  const [open, setOpen] = useState(!compact)
  const settings = useSettings()
  if (!tipsAllowed(settings?.plan)) return <LockedTips />
  const tip = storageTipFor(item)
  const frozen = location === 'gefrierschrank'
  const freezeText = tip.freezeMonths > 0 ? `Einfrieren: hält ca. ${tip.freezeMonths} Monate. ${tip.freeze}` : tip.freeze

  return (
    <section>
      <h3 className="mb-1.5 px-4 text-[13px] text-muted">Lagern & haltbar machen</h3>
      <Group>
        <TipRow icon={frozen ? Snowflake : Refrigerator} text={frozen ? THAW_TIP : tip.store} />
        {open ? (
          <>
            {tip.tips.map((t) => <TipRow key={t} icon={Lightbulb} text={t} />)}
            {!frozen && <TipRow icon={Snowflake} text={freezeText} />}
            {tip.preserve && <TipRow icon={CookingPot} text={tip.preserve} />}
          </>
        ) : (
          <button type="button" onClick={() => setOpen(true)}
            className="flex min-h-[44px] w-full items-center gap-1.5 px-4 text-[15px] text-brand active:bg-fill/60">
            Mehr Tipps <ChevronDown size={16} />
          </button>
        )}
      </Group>
    </section>
  )
}

/** Im Basis-Abo: Hinweis statt Tipps, mit Weg zur Abo-Seite */
function LockedTips() {
  const navigate = useNavigate()
  return (
    <section>
      <h3 className="mb-1.5 px-4 text-[13px] text-muted">Lagern & haltbar machen</h3>
      <Group>
        <button type="button" onClick={() => navigate('/abo')}
          className="flex min-h-[52px] w-full items-center gap-3 px-4 py-3 text-left active:bg-fill/60">
          <Crown size={19} className="shrink-0 text-amber" />
          <span className="flex-1 text-[15px] leading-snug">Aufbewahrungs- und Konservierungstipps gibt es in <b>Premium</b>.</span>
          <ChevronRight size={18} className="shrink-0 text-faint" />
        </button>
      </Group>
    </section>
  )
}

function TipRow({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="flex gap-3 border-b border-line px-4 py-3 last:border-b-0">
      <Icon size={19} strokeWidth={2} className="mt-0.5 shrink-0 text-brand" />
      <p className="text-[15px] leading-snug">{text}</p>
    </div>
  )
}
