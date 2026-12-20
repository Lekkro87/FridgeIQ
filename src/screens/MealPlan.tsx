import { ChefHat, ChevronLeft, Dices, ShoppingBasket, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, EmptyState, FoodIcon, Group, Row, Section, Sheet, useToast } from '../components/ui'
import { categoryFromTags } from '../data/categories'
import { findFreshFood } from '../data/freshFoods'
import { recipeAllowed } from '../data/plans'
import { db } from '../db/db'
import { addDays, formatShort, plural, todayISO } from '../lib/date'
import { useActiveItems, useOwnRecipes, usePlan, useSettings } from '../lib/hooks'
import {
  dayKcal, generatePlan, missingForPlan, PLAN_MEAL_LABEL, PLAN_MEALS, pickFor, slotId, type PlanInput, type PlanMeal,
} from '../lib/mealPlan'
import { formatNumber, hasKcalGoal } from '../lib/nutritionGoal'
import { matchRecipe, normalize, RECIPES } from '../lib/recipeMatch'
import { insertShopping, removePlanEntry, savePlan, setPlanEntry } from '../lib/store'
import type { Recipe } from '../types'

// Wochenplan: Frühstück, Mittag und Abend für die nächsten 7 Tage, passend zu Kalorienziel und Vorrat.

const DAYS = 7

function dayLabel(iso: string, today: string) {
  if (iso === today) return 'Heute'
  if (iso === addDays(today, 1)) return 'Morgen'
  return formatShort(iso)
}

export default function MealPlan() {
  const navigate = useNavigate()
  const toast = useToast()
  const settings = useSettings()
  const items = useActiveItems() ?? []
  const own = useOwnRecipes()
  const today = todayISO()
  const plan = usePlan(today)
  const [openSlot, setOpenSlot] = useState<{ date: string; meal: PlanMeal }>()

  const profile = settings?.profile
  const kcalGoal = hasKcalGoal(profile) ? profile.kcalGoal : undefined
  // Alle Rezepte, die im Abo erlaubt sind (eigene immer)
  const recipes = useMemo(() => [...own, ...RECIPES].filter((r) => recipeAllowed(r, settings?.plan)), [own, settings?.plan])
  const byId = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes])
  const input: PlanInput = { recipes, active: items, kcalGoal, lose: profile?.weightGoal === 'abnehmen' }

  // Gerichte, deren Rezept es nicht mehr gibt (gelöscht, Abo geändert), zählen als leer
  const slots = plan.filter((p) => byId.has(p.recipeId) && p.date < addDays(today, DAYS))
  const dates = Array.from({ length: DAYS }, (_, i) => addDays(today, i))
  const find = (date: string, meal: PlanMeal) => slots.find((s) => s.date === date && s.meal === meal)

  const create = async () => {
    await savePlan(generatePlan(today, DAYS, input))
    toast('Wochenplan erstellt')
  }

  /** Neues Gericht für einen Platz: nicht das aktuelle und keins, das schon im Plan steht */
  const pickNew = async (date: string, meal: PlanMeal) => {
    const used = new Set(slots.map((s) => s.recipeId))
    const pick = pickFor(meal, dates.indexOf(date), input, used)
    if (!pick) { toast('Kein anderes Rezept gefunden'); return }
    await setPlanEntry({ id: slotId(date, meal), date, meal, recipeId: pick.id })
  }

  // Zutaten, die für den Plan fehlen
  const missing = useMemo(() => missingForPlan(slots, byId, items), [slots, byId, items])
  const addMissing = async () => {
    const onList = new Set((await db.shopping.toArray()).filter((s) => !s.checked).map((s) => normalize(s.name)))
    const toAdd = missing.filter((m) => !onList.has(normalize(m.name)))
    await insertShopping(toAdd.map((m) => ({
      name: m.name, amount: m.amounts.length === 1 ? m.amounts[0] : m.amounts.join(' + '),
      category: findFreshFood(m.name)?.category ?? categoryFromTags([], m.name),
      checked: false, source: 'rezept' as const, createdAt: new Date().toISOString(),
    })))
    toast(toAdd.length ? `${plural(toAdd.length, 'Zutat', 'Zutaten')} auf der Einkaufsliste` : 'Steht schon alles auf der Liste')
  }

  const chosen = openSlot ? find(openSlot.date, openSlot.meal) : undefined
  const chosenRecipe = chosen ? byId.get(chosen.recipeId) : undefined

  return (
    <div className="pb-8">
      <div className="pt-safe">
        <button type="button" onClick={() => navigate(-1)} className="flex h-11 items-center gap-0.5 pl-2 pr-4 text-[17px] text-brand active:opacity-60">
          <ChevronLeft size={28} strokeWidth={2.2} /> Zurück
        </button>
        <h1 className="px-4 text-[38px] font-bold leading-[1.05] tracking-tight">Wochenplan</h1>
        <p className="px-4 pb-4 text-[15px] text-muted">
          {kcalGoal ? `Passend zu deinem Ziel von ${formatNumber(kcalGoal)} kcal am Tag.` : 'Frühstück, Mittag und Abend für die nächsten 7 Tage.'}
        </p>
      </div>

      {slots.length === 0 ? (
        <EmptyState emoji="🗓️" title="Noch kein Plan" text="FridgeIQ wählt Rezepte für die Woche, nimmt bald ablaufende Zutaten zuerst und achtet auf dein Kalorienziel.">
          <Button icon={Dices} onClick={create}>Plan erstellen</Button>
          {!kcalGoal && (
            <Link to="/ziel" className="mt-4 block text-[15px] text-brand active:opacity-60">Kalorienziel festlegen für einen passenderen Plan</Link>
          )}
        </EmptyState>
      ) : (
        <div className="space-y-6">
          {dates.map((date) => {
            const kcal = dayKcal(slots, date, byId)
            return (
              <Section key={date} title={dayLabel(date, today)}>
                <Group>
                  {PLAN_MEALS.map((meal) => {
                    const slot = find(date, meal)
                    const recipe = slot && byId.get(slot.recipeId)
                    return (
                      <Row key={meal} onClick={() => (recipe ? setOpenSlot({ date, meal }) : pickNew(date, meal))}
                        leading={recipe
                          ? <FoodIcon emoji={recipe.emoji} size={36} />
                          : <span className="grid w-9 place-items-center text-faint"><ChefHat size={22} /></span>}
                        title={recipe ? recipe.title : <span className="text-brand">Gericht wählen</span>}
                        subtitle={recipe ? subtitle(recipe, meal, items) : PLAN_MEAL_LABEL[meal]}
                        chevron={!!recipe}
                      />
                    )
                  })}
                </Group>
                {kcal > 0 && (
                  <p className="mt-1.5 px-1 text-[13px] text-muted">
                    Zusammen {formatNumber(kcal)} kcal{kcalGoal ? ` von ${formatNumber(kcalGoal)} (der Rest ist für Snacks)` : ''}
                  </p>
                )}
              </Section>
            )
          })}

          <div className="space-y-2.5 px-4">
            <Button className="w-full" icon={ShoppingBasket} onClick={addMissing} disabled={!missing.length}>
              {missing.length ? `${plural(missing.length, 'fehlende Zutat', 'fehlende Zutaten')} auf die Liste` : 'Alle Zutaten sind da'}
            </Button>
            <Button className="w-full" variant="secondary" icon={Dices} onClick={create}>Neuen Plan erstellen</Button>
          </div>
        </div>
      )}

      {/* Ein Gericht ansehen, tauschen oder entfernen */}
      <Sheet open={!!chosen && !!chosenRecipe} onClose={() => setOpenSlot(undefined)} title={chosenRecipe?.title}>
        {openSlot && chosen && chosenRecipe && (
          <Group>
            <Row onClick={() => navigate(`/rezepte/${chosenRecipe.id}?mahlzeit=${openSlot.meal}&tag=${openSlot.date}`)}
              leading={<span className="grid w-9 place-items-center text-brand"><ChefHat size={22} /></span>}
              title="Rezept ansehen" chevron />
            <Row onClick={async () => { await pickNew(openSlot.date, openSlot.meal); setOpenSlot(undefined) }}
              leading={<span className="grid w-9 place-items-center text-brand"><Dices size={22} /></span>}
              title="Anderes Gericht vorschlagen" />
            <Row onClick={async () => { await removePlanEntry(chosen.id); setOpenSlot(undefined) }}
              leading={<span className="grid w-9 place-items-center text-red"><Trash2 size={22} /></span>}
              title={<span className="text-red">Aus dem Plan nehmen</span>} />
          </Group>
        )}
      </Sheet>
    </div>
  )
}

/** „Mittagessen · 520 kcal · 20 Min. · 3 von 5 Zutaten da“ */
function subtitle(r: Recipe, meal: PlanMeal, items: Parameters<typeof matchRecipe>[1]) {
  const m = matchRecipe(r, items)
  return [
    PLAN_MEAL_LABEL[meal], `${formatNumber(r.kcal)} kcal`, r.time > 0 && `${r.time} Min.`,
    m.have > 0 && `${m.have} von ${m.total} Zutaten da`,
  ].filter(Boolean).join(' · ')
}
