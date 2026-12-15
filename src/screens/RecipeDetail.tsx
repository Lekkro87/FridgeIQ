import { ChefHat, ChevronLeft, Clock, Gauge, Play, ShoppingBasket, Users } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button, CheckCircle, IconButton, Sheet, useToast } from '../components/ui'
import { categoryFromTags } from '../data/categories'
import { findFreshFood } from '../data/freshFoods'
import { db } from '../db/db'
import { daysUntil, plural } from '../lib/date'
import { expiryText } from '../lib/expiry'
import { useActiveItems } from '../lib/hooks'
import { markConsumed } from '../lib/items'
import { matchRecipe, normalize, RECIPES } from '../lib/recipeMatch'
import { recipeTint } from './Recipes'

export default function RecipeDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const items = useActiveItems() ?? []
  const [cookedOpen, setCookedOpen] = useState(false)
  const [usedUp, setUsedUp] = useState<Set<number>>(new Set())

  const recipe = RECIPES.find((r) => r.id === id)
  if (!recipe) return <p className="p-8">Rezept nicht gefunden.</p>
  const m = matchRecipe(recipe, items)
  const missing = m.found.filter((f) => !f.item && !f.ing.basic)
  const usedItems = [...new Map(m.found.filter((f) => f.item).map((f) => [f.item!.id!, f.item!])).values()]

  const addMissing = async () => {
    const all = (await db.shopping.toArray()).filter((s) => !s.checked)
    const names = new Set(all.map((s) => normalize(s.name)))
    const toAdd = missing.filter((f) => !names.has(normalize(f.ing.name)))
    await db.shopping.bulkAdd(toAdd.map((f) => ({
      name: f.ing.name, amount: f.ing.amount,
      category: findFreshFood(f.ing.name)?.category ?? categoryFromTags([], f.ing.name),
      checked: false, source: 'rezept' as const, createdAt: new Date().toISOString(),
    })))
    toast(toAdd.length ? `${plural(toAdd.length, 'Zutat', 'Zutaten')} auf der Einkaufsliste` : 'Steht schon alles auf der Liste')
  }

  const openCooked = () => {
    // Vorgewählt: nur frische Sachen. Vorräte (Nudeln, Reis …) bleiben meist übrig.
    setUsedUp(new Set(usedItems.filter((i) => daysUntil(i.expiryDate) <= 14).map((i) => i.id!)))
    setCookedOpen(true)
  }
  const confirmCooked = async () => {
    for (const itemId of usedUp) await markConsumed(itemId)
    setCookedOpen(false)
    toast(usedUp.size ? `Gekocht! ${plural(usedUp.size, 'Produkt', 'Produkte')} gerettet 🎉` : 'Guten Appetit! 🎉')
    navigate('/')
  }

  return (
    <div className="animate-fade">
      {/* Kopfbereich */}
      <div className={`pt-safe relative rounded-b-[2.5rem] px-5 pb-8 ${recipeTint(recipe.id)}`}>
        <IconButton icon={ChevronLeft} label="Zurück" onClick={() => navigate(-1)} className="mt-1" />
        <div className="mx-auto -mt-4 grid h-36 w-36 place-items-center rounded-full bg-white/70 text-[5.5rem] shadow-card">
          <span className="leading-none">{recipe.emoji}</span>
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-1.5">
          {recipe.tags.map((t) => (
            <span key={t} className="rounded-full bg-white/70 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-braun">{t}</span>
          ))}
        </div>
        <h1 className="font-display mt-3 text-center text-[2.1rem] font-semibold leading-[1.05]">{recipe.title}</h1>
        <div className="mt-4 flex justify-center gap-5 text-sm font-bold text-braun">
          <span className="flex items-center gap-1.5"><Clock size={16} strokeWidth={2.4} />{recipe.time} Min.</span>
          <span className="flex items-center gap-1.5"><Gauge size={16} strokeWidth={2.4} />{recipe.difficulty}</span>
          <span className="flex items-center gap-1.5"><Users size={16} strokeWidth={2.4} />{recipe.servings} Port.</span>
        </div>
      </div>

      <div className="space-y-4 px-5 pt-5">
        {/* Nährwerte pro Portion */}
        <div className="grid grid-cols-4 divide-x divide-linie rounded-[1.5rem] bg-white py-3 text-center shadow-card">
          {[['kcal', recipe.kcal, ''], ['Eiweiß', recipe.protein, ' g'], ['Kohlenh.', recipe.carbs, ' g'], ['Fett', recipe.fat, ' g']].map(([l, v, u]) => (
            <div key={l}>
              <p className="font-display text-xl font-semibold">{v}<span className="text-sm">{u}</span></p>
              <p className="text-[11px] font-bold text-braun-hell">{l}</p>
            </div>
          ))}
        </div>
        <p className="-mt-2 text-center text-[11px] font-medium text-braun-hell">pro Portion · Schätzwerte</p>

        {/* Zutaten */}
        <section className="rounded-[1.75rem] bg-white p-5 shadow-card">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-[1.35rem] font-semibold">Zutaten</h2>
            <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${m.have === m.total ? 'bg-gruen-hell text-wald' : 'bg-sand text-braun'}`}>
              {m.have} von {m.total} da
            </span>
          </div>
          <ul className="mt-3 divide-y divide-linie/70">
            {m.found.map(({ ing, item }) => (
              <li key={ing.name} className="flex items-center gap-3 py-3">
                {ing.basic && !item
                  ? <span className="grid h-7 w-7 shrink-0 place-items-center"><span className="h-2 w-2 rounded-full bg-linie" /></span>
                  : item ? <CheckCircle checked /> : <span className="h-7 w-7 shrink-0 rounded-full border-2 border-dashed border-tomate/50" />}
                <span className="min-w-0 flex-1">
                  <span className={`block font-semibold ${!item && !ing.basic ? 'text-tinte' : ''}`}>{ing.name}</span>
                  {item && <span className="block truncate text-xs font-medium text-gruen">{item.name} · {expiryText(item.expiryDate)}</span>}
                  {!item && !ing.basic && <span className="block text-xs font-medium text-tomate">fehlt</span>}
                  {!item && ing.basic && <span className="block text-xs font-medium text-braun-hell">Grundzutat</span>}
                </span>
                <span className="shrink-0 text-sm font-semibold text-braun">{ing.amount}</span>
              </li>
            ))}
          </ul>
          {missing.length > 0 && (
            <Button variant="secondary" icon={ShoppingBasket} className="mt-3 w-full" onClick={addMissing}>
              {plural(missing.length, 'fehlende Zutat', 'fehlende Zutaten')} auf die Liste
            </Button>
          )}
        </section>

        {/* Zubereitung */}
        <section className="rounded-[1.75rem] bg-white p-5 shadow-card">
          <h2 className="font-display text-[1.35rem] font-semibold">Zubereitung</h2>
          <ol className="mt-4 space-y-4">
            {recipe.steps.map((s, i) => (
              <li key={i} className="flex gap-3.5">
                <span className="font-display grid h-8 w-8 shrink-0 place-items-center rounded-full bg-wald text-[15px] font-semibold text-white">{i + 1}</span>
                <span className="pt-1 leading-relaxed">{s}</span>
              </li>
            ))}
          </ol>
        </section>

        <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(recipe.title + ' Rezept')}`}
          target="_blank" rel="noreferrer"
          className="flex min-h-13 items-center justify-center gap-2 rounded-2xl bg-white font-bold text-tomate shadow-card">
          <Play size={18} fill="currentColor" /> Kochvideo ansehen
        </a>
        <Button icon={ChefHat} className="w-full text-base" onClick={openCooked}>Gekocht!</Button>
      </div>

      <Sheet open={cookedOpen} onClose={() => setCookedOpen(false)} title="Was ist aufgebraucht?">
        {usedItems.length === 0 ? (
          <p className="text-braun">Du hast keine Produkte aus deinem Vorrat verwendet.</p>
        ) : (
          <>
            <div className="divide-y divide-linie/70 rounded-[1.5rem] bg-white px-4 shadow-card">
              {usedItems.map((it) => {
                const on = usedUp.has(it.id!)
                return (
                  <button key={it.id} onClick={() => {
                    const next = new Set(usedUp)
                    if (on) next.delete(it.id!); else next.add(it.id!)
                    setUsedUp(next)
                  }} className="flex w-full items-center gap-3 py-3.5 text-left">
                    <CheckCircle checked={on} />
                    <span className="text-2xl leading-none">{it.emoji}</span>
                    <span className="flex-1 font-semibold">{it.name}</span>
                  </button>
                )
              })}
            </div>
            <p className="mt-3 px-1 text-sm text-braun">Abgehakte Produkte zählen als verbraucht und gerettet. Den Rest lassen wir im Vorrat.</p>
          </>
        )}
        <Button className="mt-5 w-full" onClick={confirmCooked}>Fertig</Button>
      </Sheet>
    </div>
  )
}
