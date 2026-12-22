import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarDays, Carrot, ChefHat, ChevronRight, Euro, Leaf, Package, Percent, NotebookPen, ScanBarcode, Settings, ShoppingBasket } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ItemDetailSheet } from '../components/ItemDetailSheet'
import { formatQty } from '../components/ItemRow'
import { CalorieRing, MacroBar } from '../components/CalorieSummary'
import { ExpiryPill, FoodIcon, Group, LinkCard, QuickRow, Row, Section } from '../components/ui'
import { db } from '../db/db'
import { macroGoals, sumEntries } from '../lib/diary'
import { formatEuro, todayISO } from '../lib/date'
import { ownerName, useActiveItems, useAllItems, useMembers, useOwnRecipes, useSettings } from '../lib/hooks'
import { urgentItems, weekStats } from '../lib/items'
import { impact } from '../lib/savings'
import type { Item } from '../types'
import { fitsGoal, formatNumber, hasKcalGoal } from '../lib/nutritionGoal'
import { suggestRecipes } from '../lib/recipeMatch'
import { recipeAllowed } from '../data/plans'
import { RecipeCard } from './Recipes'

// Farbe des grünen Kopfbereichs (= brand, Waldgrün), auch für die Statusleiste am iPhone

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

  const urgent = urgentItems(items).slice(0, 5)
  const stats = weekStats(all)
  // Rettungsquote: Anteil der verbrauchten an allen erledigten Produkten dieser Woche
  const closed = stats.rescuedCount + stats.wastedCount
  const ratio = closed ? stats.rescuedCount / closed : 0
  const soonCount = urgentItems(items).length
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
      <header className="pt-safe px-5 pb-14 text-white"
        style={{ backgroundImage: 'radial-gradient(circle at 100% 0%, color-mix(in oklab, var(--color-lime) 28%, transparent), transparent 55%), linear-gradient(165deg, var(--color-brand), color-mix(in oklab, var(--color-brand) 78%, var(--color-lime)))' }}>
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
        <h1 className="mt-3 text-[26px] font-bold leading-tight tracking-tight [overflow-wrap:anywhere]">{greeting(settings?.name)}</h1>
        <p className="mt-0.5 text-[15px] text-white/75">
          {soonCount === 0 ? 'Nichts läuft in den nächsten Tagen ab.' : soonCount === 1 ? '1 Produkt läuft bald ab.' : `${soonCount} Produkte laufen bald ab.`}
        </p>

        <Link to="/statistik" className="mt-5 flex items-center gap-1.5 text-[15px] font-medium text-white/75 active:opacity-60">
          <Leaf size={16} strokeWidth={2.4} className="text-lime" /> Diese Woche · Statistik <ChevronRight size={16} />
        </Link>
        {/* Ring = Rettungsquote, in der Mitte die Zahl der geretteten Produkte */}
        <div className="mt-3 flex items-center gap-5">
          <div className="relative h-[116px] w-[116px] shrink-0" role="img" aria-label={`${stats.rescuedCount} gerettet, Rettungsquote ${quote}`}>
            <svg viewBox="0 0 116 116" className="h-full w-full -rotate-90">
              <circle cx="58" cy="58" r="50" fill="none" stroke="rgb(255 255 255 / 0.18)" strokeWidth="10" />
              <circle cx="58" cy="58" r="50" fill="none" stroke="var(--color-lime)" strokeWidth="10" strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 50} strokeDashoffset={2 * Math.PI * 50 * (1 - ratio)} />
            </svg>
            <div className="absolute inset-0 grid place-content-center text-center">
              <span className="text-[38px] font-bold leading-none tabular-nums">{stats.rescuedCount}</span>
              <span className="mt-0.5 text-[13px] font-medium text-white/80">gerettet</span>
            </div>
          </div>
          <div className="min-w-0 text-[15px] leading-snug text-white/80">
            {closed ? <>Du hast <b className="text-white">{quote}</b> der Produkte vor dem Müll bewahrt.</> : 'Sobald du etwas verbrauchst, füllt sich der Ring.'}
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          <HeaderStat icon={<Euro size={15} strokeWidth={2.4} />} value={formatEuro(stats.rescuedValue)} label="gespart" />
          <HeaderStat icon={<Package size={15} strokeWidth={2.4} />} value={String(items.length)} label="im Vorrat" />
          <HeaderStat icon={<Percent size={15} strokeWidth={2.4} />} value={quote} label="Rettungsquote" />
        </div>
      </header>

      {/* Inhalt auf heller Fläche, die über den grünen Bereich ragt */}
      <div className="relative -mt-8 space-y-9 rounded-t-[32px] bg-bg pb-4 pt-6">
        {/* 1. Was muss ich jetzt tun? Bald ablaufende (und abgelaufene) Produkte */}
        <Section title="Jetzt dran" action={items.length ? 'Alle' : undefined} onAction={() => navigate('/kuehlschrank')}>
          {urgent.length === 0 ? (
            <Group className="px-4 py-5 text-center">
              <p className="text-[15px] text-muted">
                {items.length ? 'In den nächsten 3 Tagen läuft nichts ab. 🌱' : 'Noch nichts im Vorrat.'}
              </p>
              {!items.length && (
                <button type="button" onClick={() => navigate('/scan')}
                  className="mt-3 inline-flex h-11 items-center gap-2 rounded-[12px] bg-brand px-5 text-[16px] font-semibold text-white active:bg-brand-dark">
                  <ScanBarcode size={19} strokeWidth={2.2} /> Ersten Einkauf scannen
                </button>
              )}
            </Group>
          ) : (
            <Group>
              {urgent.some((i) => i.expiryDate <= todayISO()) && (
                <div className="flex items-center gap-3 bg-red px-4 py-3.5 text-white">
                  <span className="text-[40px] font-bold leading-none tabular-nums">{urgent.filter((i) => i.expiryDate <= todayISO()).length}</span>
                  <span className="text-[16px] font-semibold leading-tight">heute fällig oder<br />schon abgelaufen</span>
                </div>
              )}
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

        {/* 2. Schnellaktionen als schmale Zeile */}
        <div className="px-4">
          <QuickRow actions={[
            { icon: ScanBarcode, label: 'Barcode', onClick: () => navigate('/scan') },
            { icon: Carrot, label: 'Frisches', onClick: () => navigate('/scan?modus=frisch') },
            { icon: ShoppingBasket, label: 'Einkauf', onClick: () => navigate('/einkauf') },
            { icon: ChefHat, label: 'Rezepte', onClick: () => navigate('/rezepte') },
          ]} />
        </div>

        {/* 3. Drei Karten in gleicher Form: Kalorien, Statistik, Wochenplan */}
        <div className="space-y-3 px-4">
          <TodayCalories />
          <StatsCard all={all} />
          <LinkCard icon={CalendarDays} title="Wochenplan" onClick={() => navigate('/wochenplan')}>
            <p className="text-[15px] text-muted">Frühstück, Mittag und Abend für die ganze Woche</p>
          </LinkCard>
        </div>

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
  const loaded = useLiveQuery(() => db.diary.where('date').equals(todayISO()).toArray(), [])
  const entries = loaded ?? []
  const totals = sumEntries(entries)
  const ringId = `${settings?.accountUserId ?? 'lokal'}:${todayISO()}`
  const profile = settings?.profile
  if (!hasKcalGoal(profile)) {
    return (
      <LinkCard icon={NotebookPen} title="Kalorien-Tagebuch" onClick={() => navigate('/tagebuch')}>
        <p className="text-[15px] text-muted">
          {entries.length ? `Heute ${formatNumber(totals.kcal)} kcal gegessen` : 'Trag ein, was du isst'}
        </p>
      </LinkCard>
    )
  }
  const macros = macroGoals(profile.kcalGoal, profile.body, profile.weightGoal)
  return (
    <LinkCard icon={NotebookPen} title="Heute gegessen" onClick={() => navigate('/tagebuch')}>
      <div className="flex items-center gap-4">
        <CalorieRing id={ringId} eaten={loaded && totals.kcal} goal={profile.kcalGoal} size={116} />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-[15px] text-muted">{formatNumber(totals.kcal)} von {formatNumber(profile.kcalGoal)} kcal</p>
          <MacroBar id={ringId} label="Eiweiß" value={loaded && totals.protein} goal={macros.protein} color="bg-protein" />
          <MacroBar id={ringId} label="Kohlenh." value={loaded && totals.carbs} goal={macros.carbs} color="bg-carbs" />
          <MacroBar id={ringId} label="Fett" value={loaded && totals.fat} goal={macros.fat} color="bg-fat" />
        </div>
      </div>
    </LinkCard>
  )
}

/** Karte „Deine Statistik“: Stufe, Punkte, Fortschritt und Verlauf der letzten 8 Wochen, führt zur Statistik */
function StatsCard({ all }: { all: Item[] }) {
  const navigate = useNavigate()
  const s = impact(all, todayISO())
  const max = Math.max(1, ...s.weeks.map((w) => w.rescued))
  return (
    <LinkCard icon={Leaf} title="Deine Statistik" onClick={() => navigate('/statistik')}>
      <div className="flex items-end gap-4">
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-2"><span className="text-[40px] font-bold leading-none tabular-nums">{s.points}</span><span className="text-[15px] text-muted">Punkte · <span className="font-semibold text-ink">{s.level}</span></span></p>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-fill">
            <div className="h-full rounded-full bg-brand" style={{ width: `${Math.round(s.progress * 100)}%` }} />
          </div>
          <p className="mt-1.5 text-[13px] text-muted">
            {s.next ? `Noch ${s.next.missing} Punkte bis ${s.next.name}` : 'Höchste Stufe erreicht'}
            {' · '}{formatEuro(s.rescuedValue)} gespart
          </p>
        </div>
        {/* Gerettete Produkte pro Woche */}
        <div className="flex h-14 items-end gap-1" aria-hidden>
          {s.weeks.map((w) => (
            <span key={w.start} className="w-2 rounded-sm bg-lime"
              style={{ height: `${Math.max(8, (w.rescued / max) * 100)}%`, opacity: w.rescued ? 1 : 0.4 }} />
          ))}
        </div>
      </div>
    </LinkCard>
  )
}

function HeaderStat({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="rounded-[16px] bg-white/12 px-3 py-2.5">
      <span className="text-lime">{icon}</span>
      <p className="mt-1 truncate text-[20px] font-bold leading-tight tabular-nums">{value}</p>
      <p className="truncate text-[12px] font-medium text-white/70">{label}</p>
    </div>
  )
}
