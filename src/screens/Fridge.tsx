import { useState } from 'react'
import { useNavigate } from 'react-router'
import { CollapseRow, CollapseSection, sectionState, useCollapsingRows } from '../animations/CollapseList'
import { ItemDetailSheet } from '../components/ItemDetailSheet'
import { ItemRow } from '../components/ItemRow'
import { Check, Plus, ShoppingBasket, Trash2 } from 'lucide-react'
import { Button, EmptyState, Group, IconButton, PageHeader, SearchField, Segmented, StatStrip, SwipeRow, useToast } from '../components/ui'
import { LOCATIONS } from '../data/categories'
import { daysUntil, plural } from '../lib/date'
import { ampel, type Ampel } from '../lib/expiry'
import { isInWg } from '../db/db'
import { markDiscarded, undoClose } from '../lib/items'
import { useConsume } from '../lib/useRescue'
import { ownerName, useActiveItems, useMembers, useSettings } from '../lib/hooks'
import type { Location } from '../types'

// Produkte werden nach Dringlichkeit in Abschnitte gruppiert
type GroupKey = Ampel | 'abgelaufen'
const GROUPS: { key: GroupKey; title: string; color: string; hint?: string }[] = [
  { key: 'abgelaufen', title: 'Abgelaufen', color: 'text-red', hint: 'Fleisch und Fisch nicht mehr essen. Anderes erst prüfen (schauen, riechen, kosten): Vieles ist nach dem MHD noch gut.' },
  { key: 'rot', title: 'Heute fällig', color: 'text-red' },
  { key: 'gelb', title: 'Bald verbrauchen', color: 'text-amber' },
  { key: 'gruen', title: 'Noch frisch', color: 'text-ink' },
]

const groupOf = (expiryDate: string): GroupKey => (daysUntil(expiryDate) < 0 ? 'abgelaufen' : ampel(expiryDate))

export default function Fridge() {
  const items = useActiveItems()
  const navigate = useNavigate()
  const toast = useToast()
  const settings = useSettings()
  const members = useMembers()
  const [filter, setFilter] = useState<Location | 'alle'>('alle')
  const [whose, setWhose] = useState<'alle' | 'meins' | 'gemeinsam'>('alle')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<number>()
  const consume = useConsume()

  const q = query.trim().toLowerCase()
  const inWg = isInWg(settings)
  const visible = items?.filter(
    (i) => (filter === 'alle' || i.location === filter) && (!q || i.name.toLowerCase().includes(q))
      && (!inWg || whose === 'alle' || (whose === 'meins' ? i.ownerId === settings?.memberId : i.ownerId === null)),
  )
  // Entfernte Zeilen bleiben noch kurz da und klappen zu; bei Filter/Suche ohne Bewegung neu
  const rows = useCollapsingRows(visible, (i) => String(i.id), `${filter}|${whose}|${q}`)

  if (!items) return null
  const selected = items.find((i) => i.id === selectedId) ?? null

  return (
    <div>
      <PageHeader title="Vorrat" subtitle={plural(items.length, 'Produkt', 'Produkte')}
        right={(
          <div className="flex gap-2">
            <IconButton icon={ShoppingBasket} label="Einkaufsliste" onClick={() => navigate('/einkauf')} />
            <IconButton icon={Plus} label="Von Hand hinzufügen" onClick={() => navigate('/scan?modus=suche')} />
          </div>
        )} />

      <div className="space-y-3 px-4 pb-6">
        {items.length > 0 && (
          <StatStrip stats={[
            { value: items.filter((i) => groupOf(i.expiryDate) === 'abgelaufen' || groupOf(i.expiryDate) === 'rot').length, label: 'dringend', tone: 'red' },
            { value: items.filter((i) => groupOf(i.expiryDate) === 'gelb').length, label: 'bald', tone: 'amber' },
            { value: items.filter((i) => groupOf(i.expiryDate) === 'gruen').length, label: 'frisch', tone: 'brand' },
          ]} />
        )}
        <SearchField value={query} onChange={setQuery} placeholder="Suchen" />
        {inWg && (
          <Segmented value={whose} onChange={setWhose}
            options={[{ value: 'alle', label: 'Alle' }, { value: 'meins', label: 'Meins' }, { value: 'gemeinsam', label: 'Gemeinsam' }]} />
        )}
        <Segmented<Location | 'alle'> value={filter} onChange={setFilter}
          options={[{ value: 'alle', label: 'Alle' }, ...(Object.keys(LOCATIONS) as Location[]).map((l) => ({ value: l, label: LOCATIONS[l].short }))]} />
      </div>

      {rows.length === 0 && items.length === 0 ? (
        <EmptyState animated emoji="🧊" title="Dein Vorrat ist leer" text="Scanne deinen Einkauf, dann erinnern wir dich rechtzeitig.">
          <Button onClick={() => navigate('/scan')}>Jetzt scannen</Button>
        </EmptyState>
      ) : rows.length === 0 ? (
        !q && inWg && whose === 'meins' ? (
          <EmptyState emoji="🙋" title="Noch nichts von dir" text="Was du einscannst oder einkaufst, gehört automatisch dir." />
        ) : !q && inWg && whose === 'gemeinsam' ? (
          <EmptyState emoji="🤝" title="Noch nichts Gemeinsames" text="Tippe auf ein Produkt und wähle bei „Gehört“ den Eintrag „Gemeinsam“." />
        ) : (
          <EmptyState emoji="🔎" title="Nichts gefunden" text="Probier einen anderen Suchbegriff oder Lagerort." />
        )
      ) : (
        <div className="px-4">
          {GROUPS.map((g) => {
            const list = rows.filter((r) => groupOf(r.item.expiryDate) === g.key)
            if (!list.length) return null
            const state = sectionState(list)
            return (
              <CollapseSection key={g.key} state={state}>
              <section className="pb-8">
                <h2 className={`mb-2 flex items-baseline justify-between px-1 text-[22px] font-bold tracking-tight ${g.color}`}>
                  {g.title}
                  <span className="text-[17px] font-semibold text-muted tabular-nums">{list.filter((r) => r.state !== 'leave').length}</span>
                </h2>
                {g.hint && <p className="mb-1.5 px-1 text-[13px] text-muted">{g.hint}</p>}
                <Group>
                  {list.map(({ key, item: i, state: rowState }) => (
                    <CollapseRow key={key} id={i.id} state={state === 'in' ? rowState : 'in'}>
                    {/* Nach rechts wischen = verbraucht, nach links = weggeworfen (beides mit „Rückgängig“) */}
                    <SwipeRow
                      right={{ label: 'Verbraucht', icon: Check, color: 'bg-brand', run: async () => {
                        await consume(i.id!); toast(`${i.name} verbraucht`, { label: 'Rückgängig', onClick: () => undoClose(i.id!) }) } }}
                      left={{ label: 'Weggeworfen', icon: Trash2, color: 'bg-red', run: async () => {
                        await markDiscarded(i.id!); toast(`${i.name} weggeworfen`, { label: 'Rückgängig', onClick: () => undoClose(i.id!) }) } }}>
                      <ItemRow item={i} showLocation={filter === 'alle'} onClick={() => setSelectedId(i.id)}
                        owner={whose === 'alle' ? ownerName(i.ownerId, members) : undefined} />
                    </SwipeRow>
                    </CollapseRow>
                  ))}
                </Group>
              </section>
              </CollapseSection>
            )
          })}
        </div>
      )}

      <ItemDetailSheet item={selected} onClose={() => setSelectedId(undefined)} />
    </div>
  )
}
