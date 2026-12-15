import { ArrowRight, Carrot, Leaf, ScanLine, Settings, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ItemDetailSheet } from '../components/ItemDetailSheet'
import { Countdown, FoodTile, IconButton, SectionTitle } from '../components/ui'
import { formatEuro, plural } from '../lib/date'
import { useActiveItems, useAllItems, useSettings } from '../lib/hooks'
import { isOverdueOrToday, urgentItems, weekStats } from '../lib/items'
import { suggestRecipes } from '../lib/recipeMatch'
import { RecipeCard } from './Recipes'

function greeting() {
  const h = new Date().getHours()
  if (h < 11) return 'Guten Morgen'
  if (h < 17) return 'Hallo'
  return 'Guten Abend'
}

const today = () => new Date().toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' })

export default function Home() {
  const settings = useSettings()
  const items = useActiveItems() ?? []
  const all = useAllItems()
  const navigate = useNavigate()
  const [selectedId, setSelectedId] = useState<number>()

  const overdue = items.filter(isOverdueOrToday)
  const urgent = urgentItems(items).slice(0, 8)
  const stats = weekStats(all)
  const closedThisWeek = stats.rescuedCount + stats.wastedCount
  const quote = closedThisWeek ? Math.round((stats.rescuedCount / closedThisWeek) * 100) : 0
  const recipes = suggestRecipes(items).filter((m) => m.have > 0).slice(0, 3)
  const selected = items.find((i) => i.id === selectedId) ?? null

  return (
    <div className="animate-fade">
      <header className="pt-safe flex items-start justify-between gap-3 px-5 pb-5">
        <div className="pt-2">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-braun-hell">{today()}</p>
          <h1 className="font-display mt-1 text-[2.1rem] font-semibold leading-[1.05]">
            {greeting()}{settings?.name ? <>,<br />{settings.name}</> : ''}
          </h1>
        </div>
        <Link to="/einstellungen" className="mt-2"><IconButton icon={Settings} label="Einstellungen" /></Link>
      </header>

      <div className="space-y-6 px-5">
        {/* Hero: Wochenbilanz */}
        <section className="dots relative overflow-hidden rounded-[2rem] bg-wald p-5 text-white shadow-float">
          <div className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-gruen/40" />
          <div className="absolute -bottom-16 right-10 h-32 w-32 rounded-full bg-white/5" />
          <div className="relative">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-white/75">
              <Leaf size={15} strokeWidth={2.4} /> Diese Woche gerettet
            </p>
            <p className="font-display mt-1 text-[3.2rem] font-semibold leading-none">
              {stats.rescuedCount}
              <span className="ml-2 text-xl font-medium text-white/70">Lebensmittel</span>
            </p>
            <div className="mt-5 grid grid-cols-3 gap-2">
              <HeroStat value={formatEuro(stats.rescuedValue)} label="gespart" />
              <HeroStat value={String(items.length)} label="im Vorrat" />
              <HeroStat value={closedThisWeek ? `${quote} %` : '–'} label="Rettungsquote" />
            </div>
          </div>
        </section>

        {/* Deutliche Warnung bei heute fälligen / abgelaufenen Produkten */}
        {overdue.length > 0 && (
          <Link to="/kuehlschrank" className="animate-rise flex items-center gap-3 rounded-[1.5rem] bg-tomate p-4 text-white shadow-card">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/20">
              <TriangleAlert size={22} strokeWidth={2.4} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{plural(overdue.length, 'Produkt', 'Produkte')} heute fällig</span>
              <span className="block truncate text-sm text-white/85">{overdue.map((i) => i.name).join(', ')}</span>
            </span>
            <ArrowRight size={20} />
          </Link>
        )}

        {/* Schnellaktionen */}
        <div className="grid grid-cols-[1.35fr_1fr] gap-3">
          <button onClick={() => navigate('/scan')}
            className="flex flex-col items-start rounded-[1.5rem] bg-gruen p-4 text-left text-white shadow-card active:scale-[0.98]">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/20"><ScanLine size={24} strokeWidth={2.3} /></span>
            <span className="mt-5 text-lg font-extrabold leading-tight">Einkauf scannen</span>
            <span className="text-xs font-medium text-white/80">Barcode → Ablaufdatum</span>
          </button>
          <button onClick={() => navigate('/scan?modus=frisch')}
            className="flex flex-col items-start rounded-[1.5rem] bg-white p-4 text-left shadow-card active:scale-[0.98]">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gruen-hell text-wald"><Carrot size={24} strokeWidth={2.2} /></span>
            <span className="mt-5 text-lg font-extrabold leading-tight">Frisches</span>
            <span className="text-xs font-medium text-braun">ohne Barcode</span>
          </button>
        </div>

        {/* Läuft bald ab: horizontale Karten */}
        <section>
          <SectionTitle title="Läuft bald ab" action={items.length ? 'Alle' : undefined} onAction={() => navigate('/kuehlschrank')} />
          {urgent.length === 0 ? (
            <div className="flex items-center gap-3 rounded-[1.5rem] bg-white p-4 shadow-card">
              <span className="text-3xl">🌱</span>
              <p className="text-sm text-braun"><b className="text-tinte">Alles frisch!</b> In den nächsten 3 Tagen läuft nichts ab.</p>
            </div>
          ) : (
            <div className="-mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-2">
              {urgent.map((i) => (
                <div key={i.id} onClick={() => setSelectedId(i.id)}
                  className="flex w-[9.5rem] shrink-0 snap-start flex-col rounded-[1.5rem] bg-white p-3 shadow-card active:scale-[0.98]">
                  <div className="flex items-start justify-between">
                    <FoodTile emoji={i.emoji} imageUrl={i.imageUrl} category={i.category} size={50} />
                    <Countdown expiryDate={i.expiryDate} size="sm" />
                  </div>
                  <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-[15px] font-bold leading-tight">{i.name}</p>
                  <button onClick={(e) => { e.stopPropagation(); navigate(`/rezepte?zutat=${i.id}`) }}
                    className="mt-2 rounded-xl bg-tomate-hell py-2 text-sm font-extrabold text-tomate active:scale-95">
                    Rette es!
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Rezeptideen */}
        {recipes.length > 0 && (
          <section>
            <SectionTitle title="Heute kochen" action="Mehr" onAction={() => navigate('/rezepte')} />
            <div className="space-y-3">{recipes.map((m) => <RecipeCard key={m.recipe.id} match={m} />)}</div>
          </section>
        )}
      </div>

      <ItemDetailSheet item={selected} onClose={() => setSelectedId(undefined)} />
    </div>
  )
}

function HeroStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-white/10 px-3 py-2.5 backdrop-blur-sm">
      <p className="truncate text-[17px] font-extrabold leading-tight">{value}</p>
      <p className="text-[11px] font-semibold text-white/70">{label}</p>
    </div>
  )
}
