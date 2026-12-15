import { Search, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ItemDetailSheet } from '../components/ItemDetailSheet'
import { ItemRow } from '../components/ItemRow'
import { Button, Chip, EmptyState, LOCATION_ICONS, PageHeader } from '../components/ui'
import { LOCATIONS } from '../data/categories'
import { plural } from '../lib/date'
import { ampel, type Ampel } from '../lib/expiry'
import { useActiveItems } from '../lib/hooks'
import type { Location } from '../types'

// Produkte werden nach Dringlichkeit in Abschnitte gruppiert
const GROUPS: { key: Ampel; title: string; dot: string }[] = [
  { key: 'rot', title: 'Heute fällig', dot: 'bg-tomate' },
  { key: 'gelb', title: 'Bald verbrauchen', dot: 'bg-gelb' },
  { key: 'gruen', title: 'Noch frisch', dot: 'bg-gruen' },
]

export default function Fridge() {
  const items = useActiveItems()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Location | 'alle'>('alle')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<number>()

  if (!items) return null
  const selected = items.find((i) => i.id === selectedId) ?? null
  const q = query.trim().toLowerCase()
  const visible = items.filter(
    (i) => (filter === 'alle' || i.location === filter) && (!q || i.name.toLowerCase().includes(q)),
  )
  const overdue = items.filter((i) => ampel(i.expiryDate) === 'rot')

  return (
    <div className="animate-fade">
      <PageHeader overline={plural(items.length, 'Produkt', 'Produkte')} title="Mein Vorrat" />

      {overdue.length > 0 && (
        <div className="mx-5 mb-4 flex items-center gap-3 rounded-[1.5rem] bg-tomate-hell p-3.5 text-tomate">
          <TriangleAlert size={22} strokeWidth={2.4} className="shrink-0" />
          <p className="text-sm font-semibold">
            <b>{plural(overdue.length, 'Produkt ist', 'Produkte sind')} heute fällig</b> oder abgelaufen. Jetzt verbrauchen oder prüfen.
          </p>
        </div>
      )}

      <div className="px-5">
        <label className="flex items-center gap-2.5 rounded-2xl bg-white px-4 shadow-card">
          <Search size={19} className="text-braun-hell" />
          <input placeholder="Im Vorrat suchen …" value={query} onChange={(e) => setQuery(e.target.value)}
            className="min-w-0 flex-1 bg-transparent py-3.5 outline-none placeholder:text-braun-hell" />
        </label>
      </div>
      <div className="flex gap-2 overflow-x-auto px-5 py-4">
        <Chip active={filter === 'alle'} onClick={() => setFilter('alle')}>Alle</Chip>
        {(Object.keys(LOCATIONS) as Location[]).map((l) => {
          const Icon = LOCATION_ICONS[l]
          return (
            <Chip key={l} active={filter === l} onClick={() => setFilter(l)}>
              <span className="flex items-center gap-1.5"><Icon size={15} strokeWidth={2.4} />{LOCATIONS[l].label}</span>
            </Chip>
          )
        })}
      </div>

      {items.length === 0 ? (
        <EmptyState emoji="🧊" title="Dein Vorrat ist leer" text="Scanne deinen Einkauf, dann erinnern wir dich rechtzeitig.">
          <Button onClick={() => navigate('/scan')}>Jetzt scannen</Button>
        </EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState emoji="🔎" title="Nichts gefunden" text="Probier einen anderen Suchbegriff oder Filter." />
      ) : (
        <div className="space-y-6 px-5">
          {GROUPS.map((g) => {
            const list = visible.filter((i) => ampel(i.expiryDate) === g.key)
            if (!list.length) return null
            return (
              <section key={g.key}>
                <h2 className="mb-2.5 flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.1em] text-braun">
                  <span className={`h-2.5 w-2.5 rounded-full ${g.dot}`} />
                  {g.title}
                  <span className="font-semibold text-braun-hell">{list.length}</span>
                </h2>
                <div className="space-y-2.5">
                  {list.map((i) => <ItemRow key={i.id} item={i} onClick={() => setSelectedId(i.id)} />)}
                </div>
              </section>
            )
          })}
        </div>
      )}

      <ItemDetailSheet item={selected} onClose={() => setSelectedId(undefined)} />
    </div>
  )
}
