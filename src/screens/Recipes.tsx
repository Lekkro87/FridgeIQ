import { Clock, Flame, LifeBuoy, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Chip, EmptyState, FoodTile, PageHeader } from '../components/ui'
import { addDays, todayISO } from '../lib/date'
import { expiryText } from '../lib/expiry'
import { useActiveItems } from '../lib/hooks'
import { recipesForItem, suggestRecipes, type RecipeMatch } from '../lib/recipeMatch'

// Filter für die Rezeptliste
const FILTERS: { key: string; label: string; test: (m: RecipeMatch) => boolean }[] = [
  { key: 'alle', label: 'Alle', test: () => true },
  { key: 'schnell', label: 'Bis 20 Min.', test: (m) => m.recipe.time <= 20 },
  { key: 'veggie', label: 'Vegetarisch', test: (m) => m.recipe.tags.includes('vegetarisch') },
  { key: 'protein', label: 'High-Protein', test: (m) => m.recipe.tags.includes('High-Protein') },
  { key: 'leicht', label: 'Unter 450 kcal', test: (m) => m.recipe.kcal < 450 },
  { key: 'familie', label: 'Familie', test: (m) => m.recipe.tags.includes('Familie') },
  { key: 'guenstig', label: 'Günstig', test: (m) => m.recipe.tags.includes('günstig') },
  { key: 'mealprep', label: 'Mealprep', test: (m) => m.recipe.tags.includes('Mealprep') },
]

/** Jedes Rezept bekommt immer dieselbe Hintergrundfarbe */
const TINTS = ['bg-gruen-hell', 'bg-gelb-hell', 'bg-tomate-hell', 'bg-kakao', 'bg-himmel']
export function recipeTint(id: string) {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return TINTS[h % TINTS.length]
}

export default function Recipes() {
  const items = useActiveItems() ?? []
  const [params, setParams] = useSearchParams()
  const [filter, setFilter] = useState('alle')
  const [query, setQuery] = useState('')

  // „Rette es!“: Rezepte für ein bestimmtes Produkt
  const rescueItem = items.find((i) => String(i.id) === params.get('zutat'))

  const list = useMemo(() => {
    const base = rescueItem ? recipesForItem(rescueItem, items) : suggestRecipes(items)
    const f = FILTERS.find((x) => x.key === filter)!
    const q = query.trim().toLowerCase()
    return base.filter((m) => f.test(m) && (!q || m.recipe.title.toLowerCase().includes(q)
      || m.recipe.ingredients.some((i) => i.name.toLowerCase().includes(q))))
  }, [items, rescueItem, filter, query])

  return (
    <div className="animate-fade">
      <PageHeader overline="Passend zu deinem Vorrat" title="Rezepte" />

      {rescueItem && (
        <div className="mx-5 mb-4 flex items-center gap-3 rounded-[1.5rem] bg-wald p-3.5 text-white shadow-float">
          <FoodTile emoji={rescueItem.emoji} imageUrl={rescueItem.imageUrl} category={rescueItem.category} size={48} />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-white/70"><LifeBuoy size={13} /> Rette es</p>
            <p className="truncate font-bold">{rescueItem.name} · {expiryText(rescueItem.expiryDate)}</p>
          </div>
          <button onClick={() => setParams({})} aria-label="Filter entfernen" className="grid h-10 w-10 place-items-center rounded-full bg-white/15">
            <X size={18} strokeWidth={2.5} />
          </button>
        </div>
      )}

      <div className="px-5">
        <label className="flex items-center gap-2.5 rounded-2xl bg-white px-4 shadow-card">
          <Search size={19} className="text-braun-hell" />
          <input placeholder="Rezept oder Zutat suchen …" value={query} onChange={(e) => setQuery(e.target.value)}
            className="min-w-0 flex-1 bg-transparent py-3.5 outline-none placeholder:text-braun-hell" />
        </label>
      </div>
      <div className="flex gap-2 overflow-x-auto px-5 py-4">
        {FILTERS.map((f) => <Chip key={f.key} active={filter === f.key} onClick={() => setFilter(f.key)}>{f.label}</Chip>)}
      </div>

      {list.length === 0 ? (
        <EmptyState emoji="🍳" title="Kein passendes Rezept" text="Versuch einen anderen Filter oder Suchbegriff." />
      ) : (
        <div className="space-y-3 px-5">
          {list.map((m) => <RecipeCard key={m.recipe.id} match={m} />)}
        </div>
      )}
    </div>
  )
}

export function RecipeCard({ match: m }: { match: RecipeMatch }) {
  const soon = addDays(todayISO(), 3)
  const urgentUsed = [...new Set(m.found.filter((f) => f.item && f.item.expiryDate <= soon).map((f) => f.item!.name))]
  const pct = m.total ? (m.have / m.total) * 100 : 0
  const complete = m.have === m.total
  const tag = m.recipe.tags[0]
  return (
    <Link to={`/rezepte/${m.recipe.id}`} className="block overflow-hidden rounded-[1.75rem] bg-white shadow-card active:scale-[0.99]">
      <div className="flex gap-4 p-3">
        <div className={`grid h-[6.5rem] w-[6.5rem] shrink-0 place-items-center rounded-[1.35rem] text-[3.4rem] ${recipeTint(m.recipe.id)}`}>
          <span className="leading-none">{m.recipe.emoji}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col py-0.5">
          {tag && <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-braun-hell">{tag}</p>}
          <p className="font-display mt-0.5 text-[1.15rem] font-semibold leading-[1.15]">{m.recipe.title}</p>
          <p className="mt-1.5 flex items-center gap-3 text-[13px] font-semibold text-braun">
            <span className="flex items-center gap-1"><Clock size={14} strokeWidth={2.4} />{m.recipe.time} Min.</span>
            <span className="flex items-center gap-1"><Flame size={14} strokeWidth={2.4} />{m.recipe.kcal} kcal</span>
          </p>
          <div className="mt-auto flex items-center gap-2 pt-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sand">
              <div className={`h-full rounded-full ${complete ? 'bg-gruen' : 'bg-gruen/80'}`} style={{ width: `${pct}%` }} />
            </div>
            <span className="shrink-0 text-xs font-bold">{m.have}/{m.total} da</span>
          </div>
        </div>
      </div>
      {urgentUsed.length > 0 && (
        <p className="flex items-center gap-1.5 truncate bg-tomate-hell px-4 py-2 text-[13px] font-bold text-tomate">
          <LifeBuoy size={15} strokeWidth={2.4} className="shrink-0" />
          <span className="truncate">Rettet {urgentUsed.join(', ')}</span>
        </p>
      )}
    </Link>
  )
}
