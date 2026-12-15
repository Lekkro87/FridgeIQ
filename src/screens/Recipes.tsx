import { Plus, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { RecipeImportSheet } from '../components/RecipeImportSheet'
import { Button, Chip, EmptyState, FoodIcon, Group, IconButton, PageHeader, Row, SearchField } from '../components/ui'
import { addDays, todayISO } from '../lib/date'
import { expiryText } from '../lib/expiry'
import { useActiveItems, useOwnRecipes, useSettings } from '../lib/hooks'
import { recipesForItem, suggestRecipes, type RecipeMatch } from '../lib/recipeMatch'
import type { Recipe } from '../types'

// Filter für die Rezeptliste
const FILTERS: { key: string; label: string; test: (m: RecipeMatch) => boolean }[] = [
  { key: 'alle', label: 'Alle', test: () => true },
  { key: 'eigene', label: 'Meine Rezepte', test: (m) => !!m.recipe.own },
  { key: 'schnell', label: 'Bis 20 Min.', test: (m) => m.recipe.time <= 20 },
  { key: 'veggie', label: 'Vegetarisch', test: (m) => m.recipe.tags.includes('vegetarisch') },
  { key: 'protein', label: 'High-Protein', test: (m) => m.recipe.tags.includes('High-Protein') },
  { key: 'leicht', label: 'Unter 450 kcal', test: (m) => m.recipe.kcal > 0 && m.recipe.kcal < 450 },
  { key: 'familie', label: 'Familie', test: (m) => m.recipe.tags.includes('Familie') },
  { key: 'guenstig', label: 'Günstig', test: (m) => m.recipe.tags.includes('günstig') },
  { key: 'mealprep', label: 'Mealprep', test: (m) => m.recipe.tags.includes('Mealprep') },
]

export default function Recipes() {
  const items = useActiveItems() ?? []
  const [params, setParams] = useSearchParams()
  const [filter, setFilter] = useState('alle')
  const [query, setQuery] = useState('')
  const [importOpen, setImportOpen] = useState(false)
  const own = useOwnRecipes()
  const inWg = !!useSettings()?.householdId

  // „Rezepte dafür finden“: Rezepte für ein bestimmtes Produkt
  const rescueItem = items.find((i) => String(i.id) === params.get('zutat'))

  const list = useMemo(() => {
    const base = rescueItem ? recipesForItem(rescueItem, items, own) : suggestRecipes(items, own)
    const f = FILTERS.find((x) => x.key === filter)!
    const q = query.trim().toLowerCase()
    return base.filter((m) => f.test(m) && (!q || m.recipe.title.toLowerCase().includes(q)
      || m.recipe.ingredients.some((i) => i.name.toLowerCase().includes(q))))
  }, [items, rescueItem, filter, query, own])

  return (
    <div>
      <PageHeader title="Rezepte" subtitle="Passend zu deinem Vorrat"
        right={<IconButton icon={Plus} label="Rezept hinzufügen" onClick={() => setImportOpen(true)} />} />

      <div className="px-4">
        {rescueItem ? (
          <Group className="mb-1">
            <Row
              leading={<FoodIcon emoji={rescueItem.emoji} imageUrl={rescueItem.imageUrl} size={36} />}
              title={<span className="font-semibold">Rezepte mit {rescueItem.name}</span>}
              subtitle={expiryText(rescueItem.expiryDate)}
              trailing={
                <button onClick={() => setParams({})} aria-label="Filter entfernen"
                  className="grid h-[30px] w-[30px] place-items-center rounded-full bg-fill text-muted">
                  <X size={16} strokeWidth={2.8} />
                </button>
              }
            />
          </Group>
        ) : (
          <SearchField value={query} onChange={setQuery} placeholder="Rezept oder Zutat suchen" />
        )}
      </div>
      <div className="flex gap-2 overflow-x-auto px-4 py-3">
        {FILTERS.filter((f) => f.key !== 'eigene' || own.length > 0).map((f) => (
          <Chip key={f.key} active={filter === f.key} onClick={() => setFilter(f.key)}>
            {/* In der WG sind es die Rezepte aller Mitbewohner */}
            {f.key === 'eigene' && inWg ? 'WG-Rezepte' : f.label}
          </Chip>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState emoji="🍳" title="Kein passendes Rezept" text="Versuch einen anderen Filter oder Suchbegriff." />
      ) : (
        <div className="px-4">
          <Group>{list.map((m) => <RecipeRow key={m.recipe.id} match={m} />)}</Group>
        </div>
      )}

      {!rescueItem && (
        <div className="px-4 pt-6 pb-2">
          <Button variant="plain" icon={Plus} className="w-full" onClick={() => setImportOpen(true)}>
            Eigenes Rezept hinzufügen
          </Button>
        </div>
      )}

      <RecipeImportSheet open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  )
}

/** Eine Zeile in der Rezeptliste: Emoji, Titel, Zeit/kcal und wie viel schon da ist */
export function RecipeRow({ match: m }: { match: RecipeMatch }) {
  const navigate = useNavigate()
  const soon = addDays(todayISO(), 3)
  const urgentUsed = [...new Set(m.found.filter((f) => f.item && f.item.expiryDate <= soon).map((f) => f.item!.name))]
  const complete = m.have === m.total
  // Zeit und kcal nur zeigen, wenn bekannt (bei importierten Rezepten fehlen sie oft)
  const facts = [m.recipe.time > 0 && `${m.recipe.time} Min.`, m.recipe.kcal > 0 && `${m.recipe.kcal} kcal`].filter(Boolean)
  return (
    <Row
      onClick={() => navigate(`/rezepte/${m.recipe.id}`)}
      leading={<RecipeThumb recipe={m.recipe} />}
      title={<span className="font-semibold">{m.recipe.title}</span>}
      subtitle={
        <>
          {facts.map((f) => `${f} · `)}
          <span className={complete ? 'font-medium text-brand' : ''}>{complete ? 'alles da' : `${m.have} von ${m.total} da`}</span>
          {urgentUsed.length > 0 && (
            <span className="block truncate font-medium text-amber">Rettet {urgentUsed.join(', ')}</span>
          )}
        </>
      }
      chevron
    />
  )
}

/** Rezeptbild (bei importierten Rezepten) oder Emoji */
function RecipeThumb({ recipe }: { recipe: Recipe }) {
  const [broken, setBroken] = useState(false)
  if (recipe.imageUrl && !broken) {
    return <img src={recipe.imageUrl} alt="" onError={() => setBroken(true)} className="h-12 w-12 shrink-0 rounded-[12px] bg-bg object-cover" />
  }
  return <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[12px] bg-bg text-[30px] leading-none">{recipe.emoji}</span>
}
