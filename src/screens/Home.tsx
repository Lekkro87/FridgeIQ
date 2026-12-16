import { Carrot, ChefHat, Leaf, ScanLine, Settings, Target, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ItemDetailSheet } from '../components/ItemDetailSheet'
import { formatQty } from '../components/ItemRow'
import { Badge, ExpiryPill, FoodIcon, Group, Row, Section } from '../components/ui'
import { formatEuro, plural } from '../lib/date'
import { ownerName, useActiveItems, useAllItems, useMembers, useOwnRecipes, useSettings, useThemeColor } from '../lib/hooks'
import { isOverdueOrToday, urgentItems, weekStats } from '../lib/items'
import { fitsGoal, formatNumber, hasKcalGoal, WEIGHT_GOALS } from '../lib/nutritionGoal'
import { suggestRecipes } from '../lib/recipeMatch'
import { recipeAllowed } from '../data/plans'
import { RecipeCard } from './Recipes'

// Farbe des grünen Kopfbereichs (= brand-dark), auch für die Statusleiste am iPhone
const HEADER_GREEN = '#166437'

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
  useThemeColor(HEADER_GREEN)

  const overdue = items.filter(isOverdueOrToday)
  const urgent = urgentItems(items).slice(0, 5)
  const stats = weekStats(all)
  // Rettungsquote: Anteil der verbrauchten an allen erledigten Produkten dieser Woche
  const closed = stats.rescuedCount + stats.wastedCount
  const quote = closed ? `${Math.round((stats.rescuedCount / closed) * 100)} %` : '–'
  const ownRecipes = useOwnRecipes()
  const suggestions = suggestRecipes(items, ownRecipes).filter((m) => recipeAllowed(m.recipe, settings?.plan))
  const recipes = suggestions.filter((m) => m.have > 0).slice(0, 6)
  const selected = items.find((i) => i.id === selectedId) ?? null
  const profile = settings?.profile
  // Rezeptideen fürs Ernährungsziel (am besten mit dem, was schon da ist)
  const goalRecipes = hasKcalGoal(profile) ? suggestions.filter((m) => fitsGoal(m.recipe, profile)).slice(0, 6) : []

  return (
    <div>
      {/* Grüner Kopfbereich: Begrüßung und Wochenbilanz */}
      <header className="pt-safe bg-brand-dark px-5 pb-14 text-white">
        <div className="flex items-start justify-between gap-3 pt-3">
          <div className="min-w-0">
            <p className="text-[15px] text-white/70">{today()}</p>
            <h1 className="text-[30px] font-bold leading-tight tracking-tight [overflow-wrap:anywhere]">{greeting(settings?.name)}</h1>
          </div>
          <Link to="/einstellungen" aria-label="Einstellungen"
            className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 active:bg-white/25">
            <Settings size={19} strokeWidth={2.2} />
          </Link>
        </div>

        <p className="mt-7 flex items-center gap-1.5 text-[15px] font-medium text-white/75">
          <Leaf size={16} strokeWidth={2.4} /> Diese Woche gerettet
        </p>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="text-[54px] font-bold leading-none tracking-tight tabular-nums">{stats.rescuedCount}</span>
          <span className="text-[19px] font-semibold text-white/80">Lebensmittel</span>
        </p>
        <div className="mt-5 grid grid-cols-3 gap-2">
          <HeaderStat value={formatEuro(stats.rescuedValue)} label="gespart" />
          <HeaderStat value={String(items.length)} label="im Vorrat" />
          <HeaderStat value={quote} label="Rettungsquote" />
        </div>
      </header>

      {/* Inhalt auf heller Fläche, die über den grünen Bereich ragt */}
      <div className="relative -mt-8 space-y-7 rounded-t-[30px] bg-bg pt-5">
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
        <div className="grid grid-cols-2 gap-3 px-4">
          <ActionTile icon={ScanLine} title="Einkauf scannen" caption="Barcode und Ablaufdatum" onClick={() => navigate('/scan')} primary />
          <ActionTile icon={Carrot} title="Frisches" caption="Obst, Gemüse, Fleisch" onClick={() => navigate('/scan?modus=frisch')} />
        </div>

        {/* Ernährungsziel aus den Startfragen */}
        {profile?.kcalGoal && profile.weightGoal && (
          <div className="px-4">
            <Group>
              <Row onClick={() => navigate('/einstellungen')}
                leading={<Badge icon={Target} color="bg-brand" />}
                title={<span className="font-semibold">Tagesziel {formatNumber(profile.kcalGoal)} kcal</span>}
                subtitle={`${WEIGHT_GOALS[profile.weightGoal].label} · ${formatNumber(Math.round(profile.kcalGoal / 30) * 10)} kcal pro Mahlzeit`}
                chevron />
            </Group>
          </div>
        )}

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

        {/* Rezeptideen als Karten mit Foto */}
        {recipes.length > 0 && (
          <Section title="Heute kochen" action="Mehr" onAction={() => navigate('/rezepte')}>
            <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
              {recipes.map((m) => <RecipeCard key={m.recipe.id} match={m} />)}
            </div>
          </Section>
        )}

        {goalRecipes.length > 0 && (
          <Section title="Passend zu deinem Ziel" action="Mehr" onAction={() => navigate('/rezepte?filter=ziel')}>
            <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
              {goalRecipes.map((m) => <RecipeCard key={m.recipe.id} match={m} />)}
            </div>
          </Section>
        )}
      </div>

      <ItemDetailSheet item={selected} onClose={() => setSelectedId(undefined)} />
    </div>
  )
}

function HeaderStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-[16px] bg-white/12 px-3 py-2.5">
      <p className="truncate text-[18px] font-bold leading-tight tabular-nums">{value}</p>
      <p className="truncate text-[12px] font-medium text-white/70">{label}</p>
    </div>
  )
}

/** Große Schaltfläche mit Icon-Quadrat, Titel und kurzer Erklärung */
function ActionTile({ icon: Icon, title, caption, onClick, primary }: {
  icon: LucideIcon; title: string; caption: string; onClick: () => void; primary?: boolean
}) {
  return (
    <button onClick={onClick}
      className={`flex flex-col items-start rounded-[22px] p-4 text-left transition-transform active:scale-[0.98] ${primary ? 'bg-brand text-white' : 'bg-card'}`}>
      <span className={`grid h-10 w-10 place-items-center rounded-[12px] ${primary ? 'bg-white/20' : 'bg-brand text-white'}`}>
        <Icon size={22} strokeWidth={2.2} />
      </span>
      <span className="mt-4 text-[17px] font-semibold leading-tight">{title}</span>
      <span className={`mt-0.5 text-[13px] ${primary ? 'text-white/80' : 'text-muted'}`}>{caption}</span>
    </button>
  )
}
