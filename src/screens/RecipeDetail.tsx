import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChefHat, ChevronLeft, Clapperboard, Crown, ExternalLink, Pencil, Play, ShoppingBasket, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Avatar } from '../components/Avatar'
import { Field } from '../components/ItemDetailSheet'
import { formatQty } from '../components/ItemRow'
import { RecipeImportSheet } from '../components/RecipeImportSheet'
import { Button, CheckCircle, FoodIcon, Group, Row, Section, Sheet, Stepper, useToast } from '../components/ui'
import { categoryFromTags } from '../data/categories'
import { recipeAllowed } from '../data/plans'
import { findFreshFood } from '../data/freshFoods'
import { db } from '../db/db'
import { plural, todayISO } from '../lib/date'
import { expiryText } from '../lib/expiry'
import { useActiveItems, useMembers, useSettings } from '../lib/hooks'
import { fitsGoal, formatNumber, hasKcalGoal } from '../lib/nutritionGoal'
import { takeFromStock } from '../lib/items'
import { isRescued, POINTS_PER_RESCUE } from '../lib/savings'
import { useAnimations } from '../animations/AnimationLayer'
import { noteOwnRescue } from '../animations/useLevelCelebration'
import { planStock } from '../lib/pantryDiary'
import { cookUses, type CookUse } from '../lib/recipeStock'
import { addDiaryEntry, deleteRecipe, insertShopping } from '../lib/store'
import { scaleAmount } from '../lib/portions'
import { matchRecipe, normalize, RECIPES, sizedImage } from '../lib/recipeMatch'

export default function RecipeDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  // Kommt man aus dem Wochenplan, steht Mahlzeit und Tag im Link: dann trägt „Gekocht!“ ins Tagebuch ein
  const planMeal = (['fruehstueck', 'mittag', 'abend'] as const).find((x) => x === params.get('mahlzeit'))
  const planDay = /^\d{4}-\d{2}-\d{2}$/.test(params.get('tag') ?? '') ? params.get('tag')! : undefined
  const toast = useToast()
  const { showPoints } = useAnimations()
  const items = useActiveItems() ?? []
  const settings = useSettings()
  const members = useMembers()
  const builtIn = RECIPES.find((r) => r.id === id)
  // Eigene Rezepte liegen in der Datenbank (undefined = lädt noch, null = gibt es nicht)
  const stored = useLiveQuery(async () => (id?.startsWith('eigen-') ? (await db.recipes.get(id)) ?? null : null), [id])
  const recipe = builtIn ?? stored ?? undefined
  const [chosenServings, setServings] = useState<number>()
  const [cookedOpen, setCookedOpen] = useState(false)
  // Vom Wochenplan: wie viele Portionen man selbst gegessen hat (kommt ins Tagebuch)
  const [eaten, setEaten] = useState(1)
  const [editOpen, setEditOpen] = useState(false)
  const [imageBroken, setImageBroken] = useState(false)
  // „Gekocht!“: verwendete Produkte, wie viel davon und ob abgezogen werden soll
  const [uses, setUses] = useState<(CookUse & { on: boolean })[]>([])

  if (!recipe) return stored === undefined ? null : <p className="p-8">Rezept nicht gefunden.</p>
  if (!recipeAllowed(recipe, settings?.plan)) {
    return (
      <div className="pt-safe">
        <button onClick={() => navigate(-1)} className="flex h-11 items-center gap-0.5 pl-2 pr-4 text-[17px] text-brand active:opacity-60">
          <ChevronLeft size={28} strokeWidth={2.2} /> Zurück
        </button>
        <div className="px-6 pt-16 text-center">
          <Crown size={40} className="mx-auto text-amber" />
          <h1 className="mt-4 text-[22px] font-bold tracking-tight">{recipe.title}</h1>
          <p className="mt-2 text-[15px] text-muted">Dieses Rezept gibt es mit FridgeIQ Premium.</p>
          <Button className="mt-6 w-full" onClick={() => navigate('/abo')}>Abos ansehen</Button>
        </div>
      </div>
    )
  }
  const servings = chosenServings ?? recipe.servings
  // Quelle nur als normaler Web-Link öffnen
  const sourceUrl = recipe.source && /^https?:\/\//i.test(recipe.source) ? recipe.source : undefined
  const sourceHost = sourceUrl ? new URL(sourceUrl).hostname.replace(/^www\./, '') : ''
  // In der WG: Rezepte der Mitbewohner zeigen, wer sie geteilt hat
  const byOther = !!recipe.createdBy && recipe.createdBy !== settings?.memberId
  const sharedBy = byOther ? members.find((mb) => mb.id === recipe.createdBy)?.name : undefined
  const meta = [
    recipe.time > 0 && `${recipe.time} Min.`, recipe.difficulty, recipe.tags.join(', '),
    recipe.own && (recipe.community ? `von @${recipe.community.authorName}` : sourceHost ? `von ${sourceHost}` : !byOther && 'Eigenes Rezept'),
    sharedBy && `geteilt von ${sharedBy}`,
  ].filter(Boolean).join(' · ')
  const m = matchRecipe(recipe, items)
  const missing = m.found.filter((f) => !f.item && !f.ing.basic)
  // Mengen auf die gewählte Portionenzahl umrechnen
  const amount = (a: string) => scaleAmount(a, servings / recipe.servings)

  const addMissing = async () => {
    const all = (await db.shopping.toArray()).filter((s) => !s.checked)
    const names = new Set(all.map((s) => normalize(s.name)))
    // Zusätze in Klammern weglassen: „Pasta (z. B. Fusilli)“ → „Pasta“
    const shortName = (n: string) => n.replace(/\s*\(.*?\)/g, '').trim() || n
    const toAdd = missing.filter((f) => !names.has(normalize(shortName(f.ing.name))))
    await insertShopping(toAdd.map((f) => ({
      name: shortName(f.ing.name), amount: amount(f.ing.amount),
      category: findFreshFood(shortName(f.ing.name))?.category ?? categoryFromTags([], shortName(f.ing.name)),
      checked: false, source: 'rezept' as const, createdAt: new Date().toISOString(),
    })))
    toast(toAdd.length ? `${plural(toAdd.length, 'Zutat', 'Zutaten')} auf der Einkaufsliste` : 'Steht schon alles auf der Liste')
  }

  const openCooked = async () => {
    // Packungsgröße gescannter Produkte (für Vorrat in „Pkg“: 200 g von 400 g = ½ Packung)
    const pkgs = new Map<string, string | undefined>()
    for (const f of m.found) {
      const bc = f.item?.unit === 'Pkg' ? f.item.barcode : undefined
      if (bc && !pkgs.has(bc)) pkgs.set(bc, (await db.products.get(bc))?.quantity)
    }
    const list = cookUses(m.found, servings / recipe.servings, (it) => (it.barcode ? pkgs.get(it.barcode) : undefined))
    // Mit bekannter Menge vorgewählt (nur die Rezeptmenge wird abgezogen).
    // Ohne umrechenbare Menge nicht gewählt: abhaken heißt dann „ganz aufgebraucht“.
    setUses(list.map((u) => ({ ...u, on: (u.take ?? 0) > 0 })))
    setEaten(Math.min(1, servings))
    setCookedOpen(true)
  }
  const remove = async () => {
    if (!window.confirm(`„${recipe.title}“ wirklich löschen?`)) return
    await deleteRecipe(recipe.id)
    toast('Rezept gelöscht')
    navigate('/rezepte', { replace: true })
  }

  const confirmCooked = async () => {
    let closed = 0
    const chosen = uses.filter((u) => u.on)
    let rescued = 0
    if (chosen.some((u) => u.item.expiryDate >= todayISO())) noteOwnRescue()
    for (const u of chosen) {
      if (!(await takeFromStock(u.item.id!, u.take))) continue
      closed++
      const item = await db.items.get(u.item.id!)
      if (item && isRescued(item)) rescued++
    }
    // Nur vom Wochenplan aus und nur mit bekannten Nährwerten: Portionen ins Tagebuch
    let logged = false
    if (planMeal && planDay && recipe.kcal > 0 && eaten > 0) {
      // Mahlzeit aus dem Plan, eingetragen wird auf heute
      // 1 „Portion“ = 100 g, dann sind die Werte pro 100 g genau die Werte pro Portion
      await addDiaryEntry({
        date: todayISO(), meal: planMeal, name: recipe.title, emoji: recipe.emoji,
        amount: eaten, unit: 'portion', grams: eaten * 100,
        per100: { kcal: recipe.kcal, protein: recipe.protein, carbs: recipe.carbs, fat: recipe.fat },
        base: 'g', piece: { label: 'Portion', grams: 100 }, source: 'eigen', recipeId: recipe.id,
        kcal: Math.round(recipe.kcal * eaten),
        protein: Math.round(recipe.protein * eaten * 10) / 10,
        carbs: Math.round(recipe.carbs * eaten * 10) / 10,
        fat: Math.round(recipe.fat * eaten * 10) / 10,
        createdAt: new Date().toISOString(),
      })
      logged = true
    }
    setCookedOpen(false)
    toast(logged ? 'Gekocht! Im Tagebuch eingetragen'
      : closed ? `Gekocht! ${plural(closed, 'Produkt', 'Produkte')} aufgebraucht`
      : chosen.length ? 'Gekocht! Vorrat angepasst' : 'Guten Appetit!')
    navigate('/')
    showPoints(rescued * POINTS_PER_RESCUE)
  }

  return (
    <div>
      {/* Navigationsleiste wie bei iOS */}
      <div className="pt-safe sticky top-0 z-30 bg-bg/85 backdrop-blur-xl">
        <button onClick={() => navigate(-1)} className="flex h-11 items-center gap-0.5 pl-2 pr-4 text-[17px] text-brand active:opacity-60">
          <ChevronLeft size={28} strokeWidth={2.2} /> Zurück
        </button>
      </div>

      {/* Titel */}
      <div className="px-4 pb-5">
        {recipe.imageUrl && !imageBroken ? (
          <figure>
            <img src={sizedImage(recipe.imageUrl, 1080)} alt={recipe.title} onError={() => setImageBroken(true)}
              className="mb-1 aspect-[16/10] w-full rounded-[20px] bg-fill object-cover" />
            {recipe.imageCredit && (
              <figcaption className="px-1 text-[12px] text-muted">
                Foto: <a href={recipe.imageCredit.url} target="_blank" rel="noreferrer" className="underline">{recipe.imageCredit.name}</a>
                {' '}auf <a href="https://unsplash.com/?utm_source=fridgeiq&utm_medium=referral" target="_blank" rel="noreferrer" className="underline">Unsplash</a>
              </figcaption>
            )}
          </figure>
        ) : (
          <div className="text-[64px] leading-none">{recipe.emoji}</div>
        )}
        <h1 className="mt-3 text-[30px] font-bold leading-tight tracking-tight">{recipe.title}</h1>
        {meta && <p className="mt-1 text-[15px] text-muted">{meta}</p>}
        {recipe.description && <p className="mt-2 text-[16px] leading-relaxed">{recipe.description}</p>}
      </div>

      <div className="space-y-6">
        {/* Portionen und Nährwerte */}
        <div className="px-4">
          <Group>
            <Field label="Portionen" last={!recipe.kcal}>
              <Stepper value={servings} onChange={setServings} min={1} max={20} step={1} format={String} />
            </Field>
            {recipe.kcal > 0 && <div className="grid grid-cols-4 divide-x divide-line py-3 text-center">
              {[['kcal', recipe.kcal, ''], ['Eiweiß', recipe.protein, ' g'], ['Kohlenh.', recipe.carbs, ' g'], ['Fett', recipe.fat, ' g']].map(([l, v, u]) => (
                <div key={l}>
                  <p className="text-[17px] font-semibold tabular-nums">{v}{u}</p>
                  <p className="text-[12px] text-muted">{l}</p>
                </div>
              ))}
            </div>}
          </Group>
          {recipe.kcal > 0 && (
            <p className="mt-1.5 px-4 text-[13px] text-muted">
              Nährwerte pro Portion, {recipe.own ? 'laut Rezeptseite' : 'geschätzt'}
              {/* Mit Ernährungsziel: wie viel vom Tag eine Portion ausmacht */}
              {hasKcalGoal(settings?.profile) && (
                <>
                  . Eine Portion ist etwa {formatNumber(Math.round((recipe.kcal / settings.profile.kcalGoal) * 100))} % deines Tagesziels
                  {fitsGoal(recipe, settings.profile) && <span className="font-medium text-brand"> und passt zu deinem Ziel</span>}.
                </>
              )}
            </p>
          )}
        </div>

        {/* Zutaten */}
        <Section title={<>Zutaten <span className="text-[15px] font-normal text-muted">· {m.have} von {m.total} da</span></>}>
          <Group>
            {m.found.map(({ ing, item }, i) => (
              <Row key={`${i}-${ing.name}`}
                leading={item
                  ? <CheckCircle checked />
                  : ing.basic
                    ? <span className="grid h-6 w-6 place-items-center"><span className="h-1.5 w-1.5 rounded-full bg-faint" /></span>
                    : <span className="h-6 w-6 rounded-full border-[1.5px] border-dashed border-red" />}
                title={ing.name}
                subtitle={item
                  ? <span className="text-brand">{item.name} · {expiryText(item.expiryDate)}</span>
                  : ing.basic ? 'Grundzutat' : <span className="text-red">fehlt</span>}
                trailing={<span className="shrink-0 text-[16px] text-muted">{amount(ing.amount)}</span>}
              />
            ))}
            {missing.length > 0 && (
              <Row onClick={addMissing}
                leading={<ShoppingBasket size={22} className="text-brand" />}
                title={<span className="text-brand">{plural(missing.length, 'fehlende Zutat', 'fehlende Zutaten')} auf die Liste</span>}
              />
            )}
          </Group>
        </Section>

        {/* Zubereitung */}
        {recipe.steps.length > 0 && <Section title="Zubereitung">
          <Group>
            {recipe.steps.map((s, i) => (
              <div key={i} className="flex gap-3 border-b border-line px-4 py-3.5 last:border-b-0">
                <span className="w-5 shrink-0 text-[17px] font-bold text-brand tabular-nums">{i + 1}</span>
                <span className="text-[17px] leading-relaxed">{s}</span>
              </div>
            ))}
          </Group>
        </Section>}

        <div className="space-y-2.5 px-4">
          <Group>
            {recipe.community && (
              <>
                <Row onClick={() => navigate(`/community/beitrag/${recipe.community!.postId}`)}
                  leading={<Clapperboard size={20} className="text-brand" />} title="Kochvideo ansehen" subtitle="In der Community" chevron />
                <Row onClick={() => navigate(`/profil/${recipe.community!.authorName}`)}
                  leading={<Avatar size={24} />} title={`@${recipe.community.authorName}`} subtitle="Ersteller" chevron />
              </>
            )}
            {sourceUrl && (
              <Row onClick={() => window.open(sourceUrl, '_blank', 'noopener')}
                leading={<ExternalLink size={20} className="text-brand" />}
                title="Original ansehen" subtitle={sourceHost} chevron />
            )}
            <Row
              onClick={() => window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(recipe.title + ' Rezept')}`, '_blank', 'noopener')}
              leading={<Play size={20} className="text-red" fill="currentColor" />}
              title="Kochvideo auf YouTube suchen"
              chevron
            />
          </Group>
          {recipe.own && (
            <Group>
              <Row onClick={() => setEditOpen(true)} leading={<Pencil size={20} className="text-brand" />} title="Rezept bearbeiten" chevron />
              <Row onClick={remove} leading={<Trash2 size={20} className="text-red" />} title={<span className="text-red">Rezept löschen</span>} />
            </Group>
          )}
          <Button icon={ChefHat} className="w-full" onClick={openCooked}>Gekocht!</Button>
        </div>
      </div>

      {recipe.own && <RecipeImportSheet open={editOpen} onClose={() => setEditOpen(false)} initial={recipe} />}

      <Sheet open={cookedOpen} onClose={() => setCookedOpen(false)} title="Was hast du verwendet?">
        {uses.length === 0 ? (
          <p className="px-1 text-[16px] text-muted">Du hast keine Produkte aus deinem Vorrat verwendet.</p>
        ) : (
          <>
            <Group>
              {uses.map((u, i) => {
                const it = u.item
                const plan = u.take !== undefined ? planStock(it, undefined, u.take) : undefined
                // Vorschau: „6 Stk → 3 Stk“, „500 g → aufgebraucht“ bzw. ohne Menge „ganz aufgebraucht“
                const subtitle = !u.on
                  ? (plan ? `${formatQty(it)} da · nichts abziehen` : 'Menge unbekannt · bleibt im Vorrat')
                  : plan
                    ? `${formatQty(it)} → ${plan.close ? 'aufgebraucht' : formatQty({ quantity: plan.quantity, unit: it.unit })}`
                    : 'ganz aufgebraucht'
                return (
                  <Row key={it.id}
                    onClick={() => setUses(uses.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))}
                    leading={<FoodIcon emoji={it.emoji} imageUrl={it.imageUrl} size={32} />}
                    title={it.name}
                    subtitle={subtitle}
                    trailing={<CheckCircle checked={u.on} />}
                  />
                )
              })}
            </Group>
            <p className="mt-2 px-4 text-[13px] text-muted">
              Abgehakt wird die Rezeptmenge vom Vorrat abgezogen. Wo sich die Menge nicht umrechnen lässt, heißt abhaken: ganz aufgebraucht.
            </p>
          </>
        )}
        {planMeal && recipe.kcal > 0 && (
          <div className="mt-4">
            <Group>
              <Field label="Davon hast du gegessen" last>
                <Stepper value={eaten} onChange={setEaten} min={0} max={servings} step={0.5}
                  format={(v) => `${String(v).replace('.', ',')} ${v === 1 ? 'Portion' : 'Portionen'}`} />
              </Field>
            </Group>
            <p className="mt-1.5 px-4 text-[13px] text-muted">
              {eaten > 0 ? `${formatNumber(Math.round(recipe.kcal * eaten))} kcal kommen heute ins Tagebuch.` : 'Nichts kommt ins Tagebuch.'}
            </p>
          </div>
        )}
        <Button icon={Check} className="mt-5 w-full" onClick={confirmCooked}>Fertig</Button>
      </Sheet>
    </div>
  )
}
