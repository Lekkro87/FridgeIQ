import { ChevronRight, Crown, Plus, Sparkles, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { RecipeImportSheet } from '../components/RecipeImportSheet'
import { Button, Chip, EmptyState, FoodIcon, Group, IconButton, PageHeader, Row, SearchField, Segmented } from '../components/ui'
import { communityEnabled } from '../lib/community'
import { addDays, todayISO } from '../lib/date'
import { expiryText } from '../lib/expiry'
import { isInWg } from '../db/db'
import { useActiveItems, useOwnRecipes, useSettings } from '../lib/hooks'
import { fitsGoal, goalRecipeHint, hasKcalGoal, WEIGHT_GOALS } from '../lib/nutritionGoal'
import { RECIPES, recipesForItem, sizedImage, suggestRecipes, type RecipeMatch } from '../lib/recipeMatch'
import { BASIS_RECIPE_LIMIT, recipeAllowed } from '../data/plans'
import type { Profile, Recipe } from '../types'

// Filter für die Rezeptliste
const FILTERS: { key: string; label: string; test: (m: RecipeMatch, profile?: Profile) => boolean }[] = [
  { key: 'alle', label: 'Alle', test: () => true },
  { key: 'ziel', label: 'Mein Ziel', test: (m, profile) => fitsGoal(m.recipe, profile) },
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
  const [filter, setFilter] = useState(params.get('filter') ?? 'alle')
  const [query, setQuery] = useState('')
  const [importOpen, setImportOpen] = useState(false)
  const [aiStart, setAiStart] = useState(false) // Fenster direkt im KI-Reiter öffnen
  const own = useOwnRecipes()
  const settings = useSettings()
  const navigate = useNavigate()
  const inWg = isInWg(settings)
  const profile = settings?.profile
  const withGoal = hasKcalGoal(profile)

  // „Rezepte dafür finden“: Rezepte für ein bestimmtes Produkt
  const rescueItem = items.find((i) => String(i.id) === params.get('zutat'))

  const list = useMemo(() => {
    // Im Basis-Abo nur ein Teil der eingebauten Rezepte
    const base = (rescueItem ? recipesForItem(rescueItem, items, own) : suggestRecipes(items, own))
      .filter((m) => recipeAllowed(m.recipe, settings?.plan))
    const f = FILTERS.find((x) => x.key === filter)!
    const q = query.trim().toLowerCase()
    return base.filter((m) => f.test(m, profile) && (!q || m.recipe.title.toLowerCase().includes(q)
      || m.recipe.ingredients.some((i) => i.name.toLowerCase().includes(q))))
  }, [items, rescueItem, filter, query, own, profile, settings?.plan])

  return (
    <div>
      <PageHeader title="Rezepte" subtitle="Passend zu deinem Vorrat"
        right={<IconButton icon={Plus} label="Rezept hinzufügen" onClick={() => { setAiStart(false); setImportOpen(true) }} />} />

      {communityEnabled && (
        <div className="px-4 pb-3">
          <Segmented<'rezepte' | 'community'> value="rezepte" onChange={(v) => { if (v === 'community') navigate('/community') }}
            options={[{ value: 'rezepte', label: 'Rezepte' }, { value: 'community', label: 'Community' }]} />
        </div>
      )}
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
      {/* KI-Rezept gut sichtbar oben: eine Karte in Markenfarbe */}
      <div className="px-4 pt-3">
        <button type="button" onClick={() => { setAiStart(true); setImportOpen(true) }}
          className="flex w-full items-center gap-3 rounded-[20px] bg-brand px-4 py-3.5 text-left text-white active:bg-brand-dark">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-white/15"><Sparkles size={24} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-bold">KI-Rezept aus deinem Vorrat</span>
            <span className="block text-[14px] text-white/80">Ein Gericht mit dem, was bald abläuft.</span>
          </span>
          <ChevronRight size={20} className="shrink-0 text-white/70" />
        </button>
      </div>
      <div className="flex gap-2 overflow-x-auto px-4 py-3">
        {FILTERS.filter((f) => (f.key !== 'eigene' || own.length > 0) && (f.key !== 'ziel' || withGoal)).map((f) => (
          <Chip key={f.key} active={filter === f.key} onClick={() => setFilter(f.key)}>
            {/* In der WG sind es die Rezepte aller Mitbewohner */}
            {f.key === 'eigene' && inWg ? 'WG-Rezepte' : f.label}
          </Chip>
        ))}
      </div>

      {filter === 'ziel' && withGoal && (
        <p className="-mt-1 px-5 pb-3 text-[14px] text-muted">
          {WEIGHT_GOALS[profile.weightGoal].label}: {goalRecipeHint(profile)}
        </p>
      )}

      {list.length === 0 ? (
        <EmptyState emoji="🍳" title="Kein passendes Rezept" text="Versuch einen anderen Filter oder Suchbegriff." />
      ) : (
        <div className="px-4">
          <Group>{list.map((m) => <RecipeRow key={m.recipe.id} match={m} />)}</Group>
        </div>
      )}

      {settings?.plan === 'basis' && (
        <div className="px-4 pt-4">
          <Group>
            <Row onClick={() => navigate('/abo')} leading={<Crown size={22} className="text-amber" />}
              title={`Basis: ${BASIS_RECIPE_LIMIT} von ${RECIPES.length} Rezepten`}
              subtitle="Alle Rezepte gibt es mit Premium" trailing={<ChevronRight size={18} className="text-faint" />} />
          </Group>
        </div>
      )}

      {!rescueItem && (
        <div className="space-y-1 px-4 pt-6 pb-2">
          <Button variant="plain" icon={Plus} className="w-full" onClick={() => { setAiStart(false); setImportOpen(true) }}>
            Eigenes Rezept hinzufügen
          </Button>
        </div>
      )}

      <RecipeImportSheet open={importOpen} onClose={() => setImportOpen(false)} startMode={aiStart ? 'ki' : undefined} />
    </div>
  )
}

/** Eine Zeile in der Rezeptliste: Emoji, Titel, Zeit/kcal und wie viel schon da ist */
/** Namen der Zutaten aus dem Vorrat, die in den nächsten 3 Tagen ablaufen */
function rescuedNames(m: RecipeMatch) {
  const soon = addDays(todayISO(), 3)
  return [...new Set(m.found.filter((f) => f.item && f.item.expiryDate <= soon).map((f) => f.item!.name))]
}

export function RecipeRow({ match: m }: { match: RecipeMatch }) {
  const navigate = useNavigate()
  const urgentUsed = rescuedNames(m)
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

/** Große Rezeptkarte mit Foto (Startseite, waagrecht scrollbar) */
export function RecipeCard({ match: m }: { match: RecipeMatch }) {
  const navigate = useNavigate()
  const rescued = rescuedNames(m)
  const complete = m.have === m.total
  const facts = [m.recipe.time > 0 && `${m.recipe.time} Min.`, complete ? 'alles da' : `${m.have} von ${m.total} da`].filter(Boolean)
  return (
    <button onClick={() => navigate(`/rezepte/${m.recipe.id}`)}
      className="w-[224px] shrink-0 snap-start overflow-hidden rounded-[22px] bg-card text-left transition-transform active:scale-[0.98]">
      <RecipeImage recipe={m.recipe} className="h-[132px] w-full" emojiClass="text-[60px]" width={480} />
      <div className="min-h-[86px] px-3.5 pb-3.5 pt-3">
        <p className="line-clamp-2 text-[16px] font-semibold leading-snug">{m.recipe.title}</p>
        <p className="truncate text-[13px] text-muted">{facts.join(' · ')}</p>
        {rescued.length > 0 && <p className="truncate text-[13px] font-medium text-amber">Rettet {rescued.join(', ')}</p>}
      </div>
    </button>
  )
}

/** Rezeptbild oder, wenn es keins gibt (oder es nicht lädt), das Emoji auf grauem Grund */
export function RecipeImage({ recipe, className, emojiClass, width }: { recipe: Recipe; className: string; emojiClass: string; width: number }) {
  const [broken, setBroken] = useState(false)
  if (recipe.imageUrl && !broken) {
    return <img src={sizedImage(recipe.imageUrl, width)} alt="" loading="lazy" onError={() => setBroken(true)} className={`shrink-0 bg-fill object-cover ${className}`} />
  }
  return <span className={`grid shrink-0 place-items-center bg-fill leading-none ${className} ${emojiClass}`}>{recipe.emoji}</span>
}

function RecipeThumb({ recipe }: { recipe: Recipe }) {
  return <RecipeImage recipe={recipe} className="h-14 w-14 rounded-[14px]" emojiClass="text-[32px]" width={160} />
}
