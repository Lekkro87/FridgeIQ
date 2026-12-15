import { Carrot, ChefHat, ScanLine, Settings, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ItemDetailSheet } from '../components/ItemDetailSheet'
import { formatQty } from '../components/ItemRow'
import { Button, ExpiryPill, FoodIcon, Group, IconButton, PageHeader, Row, Section } from '../components/ui'
import { formatEuro, plural } from '../lib/date'
import { ownerName, useActiveItems, useAllItems, useMembers, useOwnRecipes, useSettings } from '../lib/hooks'
import { isOverdueOrToday, urgentItems, weekStats } from '../lib/items'
import { suggestRecipes } from '../lib/recipeMatch'
import { RecipeRow } from './Recipes'

function greeting(name?: string) {
  const h = new Date().getHours()
  const g = h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'
  return name ? `${g}, ${name}` : g
}

const today = () => new Date().toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' })

export default function Home() {
  const settings = useSettings()
  const items = useActiveItems() ?? []
  const all = useAllItems()
  const members = useMembers()
  const navigate = useNavigate()
  const [selectedId, setSelectedId] = useState<number>()

  const overdue = items.filter(isOverdueOrToday)
  const urgent = urgentItems(items).slice(0, 5)
  const stats = weekStats(all)
  const ownRecipes = useOwnRecipes()
  const recipes = suggestRecipes(items, ownRecipes).filter((m) => m.have > 0).slice(0, 3)
  const selected = items.find((i) => i.id === selectedId) ?? null

  return (
    <div>
      <PageHeader
        title={greeting(settings?.name)}
        subtitle={today()}
        right={<Link to="/einstellungen"><IconButton icon={Settings} label="Einstellungen" /></Link>}
      />

      <div className="space-y-7">
        {/* Wochenbilanz */}
        <div className="px-4">
          <Group className="grid grid-cols-3 divide-x divide-line py-3.5 text-center">
            <Stat value={String(stats.rescuedCount)} label="gerettet" accent />
            <Stat value={formatEuro(stats.rescuedValue)} label="gespart" />
            <Stat value={String(items.length)} label="im Vorrat" />
          </Group>
          <p className="mt-1.5 px-1 text-[13px] text-muted">Diese Woche</p>
        </div>

        {/* Warnung bei heute fälligen / abgelaufenen Produkten */}
        {overdue.length > 0 && (
          <div className="px-4">
            <Group>
              <Row
                onClick={() => navigate('/kuehlschrank')}
                leading={<span className="grid h-8 w-8 place-items-center rounded-full bg-red text-white"><TriangleAlert size={17} strokeWidth={2.4} /></span>}
                title={<span className="font-semibold">{plural(overdue.length, 'Produkt', 'Produkte')} heute fällig</span>}
                subtitle={overdue.map((i) => i.name).join(', ')}
                chevron
              />
            </Group>
          </div>
        )}

        {/* Schnellaktionen */}
        <div className="flex gap-2.5 px-4">
          <Button icon={ScanLine} className="flex-1" onClick={() => navigate('/scan')}>Einkauf scannen</Button>
          <Button variant="plain" icon={Carrot} onClick={() => navigate('/scan?modus=frisch')}>Frisches</Button>
        </div>

        {/* Läuft bald ab */}
        <Section title="Läuft bald ab" action={items.length ? 'Alle' : undefined} onAction={() => navigate('/kuehlschrank')}>
          {urgent.length === 0 ? (
            <Group className="px-4 py-4 text-[15px] text-muted">
              {items.length ? 'In den nächsten 3 Tagen läuft nichts ab. 🌱' : 'Noch nichts im Vorrat. Scanne deinen ersten Einkauf.'}
            </Group>
          ) : (
            <Group>
              {urgent.map((i) => (
                <Row key={i.id} onClick={() => setSelectedId(i.id)}
                  leading={<FoodIcon emoji={i.emoji} imageUrl={i.imageUrl} size={36} />}
                  title={i.name}
                  subtitle={[formatQty(i), ownerName(i.ownerId, members)].filter(Boolean).join(' · ')}
                  trailing={<ExpiryPill expiryDate={i.expiryDate} />}
                />
              ))}
              <Row onClick={() => navigate('/rezepte')}
                leading={<span className="grid w-9 place-items-center text-brand"><ChefHat size={22} /></span>}
                title={<span className="text-brand">Rezepte dafür finden</span>}
                chevron
              />
            </Group>
          )}
        </Section>

        {/* Rezeptideen */}
        {recipes.length > 0 && (
          <Section title="Heute kochen" action="Mehr" onAction={() => navigate('/rezepte')}>
            <Group>{recipes.map((m) => <RecipeRow key={m.recipe.id} match={m} />)}</Group>
          </Section>
        )}
      </div>

      <ItemDetailSheet item={selected} onClose={() => setSelectedId(undefined)} />
    </div>
  )
}

function Stat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <div className="px-1">
      <p className={`truncate text-[22px] font-bold tabular-nums tracking-tight ${accent ? 'text-brand' : ''}`}>{value}</p>
      <p className="text-[13px] text-muted">{label}</p>
    </div>
  )
}
