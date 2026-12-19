import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarDays, Carrot, ChefHat, ChevronRight, Leaf, NotebookPen, ScanBarcode, Settings, ShoppingBasket, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ItemDetailSheet } from '../components/ItemDetailSheet'
import { formatQty } from '../components/ItemRow'
import { CalorieRing, MacroBar } from '../components/CalorieSummary'
import { Badge, ExpiryPill, FoodIcon, Group, Row, Section } from '../components/ui'
import { db } from '../db/db'
import { macroGoals, sumEntries } from '../lib/diary'
import { formatEuro, plural, todayISO } from '../lib/date'
import { ownerName, useActiveItems, useAllItems, useMembers, useOwnRecipes, useSettings, useThemeColor } from '../lib/hooks'
import { isOverdueOrToday, urgentItems, weekStats } from '../lib/items'
import { impact } from '../lib/savings'
import type { Item } from '../types'
import { fitsGoal, formatNumber, hasKcalGoal } from '../lib/nutritionGoal'
import { suggestRecipes } from '../lib/recipeMatch'
import { recipeAllowed } from '../data/plans'
import { RecipeCard } from './Recipes'

// Farbe des grünen Kopfbereichs (= brand, Waldgrün), auch für die Statusleiste am iPhone
const HEADER_GREEN = '#0F5C3A'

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
      <header className="pt-safe bg-brand px-5 pb-14 text-white">
        <div className="flex items-center justify-between gap-3 pt-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <img src="/icons/logo-v2.svg" alt="" className="h-8 w-8 shrink-0 rounded-[9px] ring-1 ring-white/20" />
            <p className="truncate text-[15px] text-white/75">{today()}</p>
          </div>
          <Link to="/einstellungen" aria-label="Einstellungen"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 active:bg-white/25">
            <Settings size={19} strokeWidth={2.2} />
          </Link>
        </div>
        <h1 className="mt-3 text-[30px] font-bold leading-tight tracking-tight [overflow-wrap:anywhere]">{greeting(settings?.name)}</h1>

        <Link to="/statistik" className="mt-6 flex items-center gap-1.5 text-[15px] font-medium text-white/75 active:opacity-60">
          <Leaf size={16} strokeWidth={2.4} className="text-lime" /> Diese Woche gerettet · Statistik <ChevronRight size={16} />
        </Link>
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
        <div className="grid grid-cols-2 gap-2.5 px-4">
          <QuickTile icon={ScanBarcode} title="Barcode" caption="Scannen" onClick={() => navigate('/scan')} />
          <QuickTile icon={Carrot} title="Frisches" caption="Obst, Gemüse" onClick={() => navigate('/scan?modus=frisch')} />
          <QuickTile icon={ShoppingBasket} title="Einkauf" caption="Deine Liste" onClick={() => navigate('/einkauf')} />
          <QuickTile icon={ChefHat} title="Rezepte" caption="Was kochen?" onClick={() => navigate('/rezepte')} />
        </div>

        {/* Wochenplan */}
        <div className="px-4">
          <Group>
            <Row onClick={() => navigate('/wochenplan')}
              leading={<span className="grid w-9 place-items-center text-brand"><CalendarDays size={22} /></span>}
              title="Wochenplan" subtitle="Frühstück, Mittag und Abend für die Woche" chevron />
          </Group>
        </div>

        {/* Kalorien heute (aus dem Tagebuch) */}
        <div className="space-y-2.5 px-4">
          <TodayCalories />
          <StatsCard all={all} />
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

/** Karte „Heute gegessen“: Ring mit übrigen kcal und Nährwerten, führt ins Tagebuch */
function TodayCalories() {
  const navigate = useNavigate()
  const settings = useSettings()
  const entries = useLiveQuery(() => db.diary.where('date').equals(todayISO()).toArray(), []) ?? []
  const totals = sumEntries(entries)
  const profile = settings?.profile
  if (!hasKcalGoal(profile)) {
    return (
      <Group>
        <Row onClick={() => navigate('/tagebuch')} chevron
          leading={<Badge icon={NotebookPen} color="bg-brand" />}
          title={<span className="font-semibold">{entries.length ? `Heute ${formatNumber(totals.kcal)} kcal gegessen` : 'Kalorien-Tagebuch'}</span>}
          subtitle={entries.length ? 'Zum Tagebuch' : 'Trag ein, was du isst'} />
      </Group>
    )
  }
  const macros = macroGoals(profile.kcalGoal, profile.body, profile.weightGoal)
  return (
    <button type="button" onClick={() => navigate('/tagebuch')}
      className="flex w-full items-center gap-4 rounded-[20px] bg-card p-4 text-left active:bg-fill/60">
      <CalorieRing eaten={totals.kcal} goal={profile.kcalGoal} size={96} />
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-[15px]"><span className="font-semibold">Heute</span> <span className="text-muted">{formatNumber(totals.kcal)} von {formatNumber(profile.kcalGoal)} kcal</span></p>
        <MacroBar label="Eiweiß" value={totals.protein} goal={macros.protein} color="bg-protein" />
        <MacroBar label="Kohlenh." value={totals.carbs} goal={macros.carbs} color="bg-carbs" />
        <MacroBar label="Fett" value={totals.fat} goal={macros.fat} color="bg-fat" />
      </div>
    </button>
  )
}

/** Karte „Deine Statistik“: Stufe, Punkte, Fortschritt und Verlauf der letzten 8 Wochen, führt zur Statistik */
function StatsCard({ all }: { all: Item[] }) {
  const navigate = useNavigate()
  const s = impact(all, todayISO())
  const max = Math.max(1, ...s.weeks.map((w) => w.rescued))
  return (
    <button type="button" onClick={() => navigate('/statistik')}
      className="block w-full rounded-[20px] bg-card p-4 text-left active:bg-fill/60">
      <div className="flex items-center gap-2">
        <Leaf size={18} strokeWidth={2.4} className="text-brand" />
        <p className="flex-1 text-[17px] font-semibold">Deine Statistik</p>
        <ChevronRight size={18} className="text-faint" />
      </div>
      <div className="mt-3 flex items-end gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[15px]"><span className="font-semibold">{s.level}</span> <span className="text-muted">· {s.points} Punkte</span></p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-fill">
            <div className="h-full rounded-full bg-brand" style={{ width: `${Math.round(s.progress * 100)}%` }} />
          </div>
          <p className="mt-1.5 text-[13px] text-muted">
            {s.next ? `Noch ${s.next.missing} Punkte bis ${s.next.name}` : 'Höchste Stufe erreicht'}
            {' · '}{formatEuro(s.rescuedValue)} gespart
          </p>
        </div>
        {/* Gerettete Produkte pro Woche */}
        <div className="flex h-12 items-end gap-1" aria-hidden>
          {s.weeks.map((w) => (
            <span key={w.start} className="w-2 rounded-sm bg-lime"
              style={{ height: `${Math.max(8, (w.rescued / max) * 100)}%`, opacity: w.rescued ? 1 : 0.4 }} />
          ))}
        </div>
      </div>
    </button>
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

/** Schnellaktion: Icon-Quadrat links, Titel und kurze Erklärung rechts */
function QuickTile({ icon: Icon, title, caption, onClick }: {
  icon: LucideIcon; title: string; caption: string; onClick: () => void
}) {
  return (
    <button type="button" onClick={onClick}
      className="flex min-w-0 items-center gap-3 rounded-[18px] bg-card p-3 text-left transition-transform active:scale-[0.98]">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-brand-soft text-brand">
        <Icon size={21} strokeWidth={2.2} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[16px] font-semibold leading-tight">{title}</span>
        <span className="block truncate text-[13px] text-muted">{caption}</span>
      </span>
    </button>
  )
}
