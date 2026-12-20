import { askAiConsent } from '../lib/consent'
import { FileText, Link2, Lock, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { accountsEnabled } from '../lib/account'
import { AI_MEALS, kcalTarget, suggestRecipe } from '../lib/aiRecipe'
import { useActiveItems, useSettings } from '../lib/hooks'
import { draftToRecipe, importFromUrl, parseRecipeText, type RecipeDraft } from '../lib/recipeImport'
import { saveRecipe } from '../lib/store'
import type { Recipe } from '../types'
import { Field } from './ItemDetailSheet'
import { Button, Chip, Group, Section, Segmented, Sheet, Stepper, useToast } from './ui'

// Rezept hinzufügen: Link (Rezeptseite oder TikTok) oder Text einfügen → Vorschau bearbeiten → speichern.
// Mit `initial` öffnet das Fenster direkt die Bearbeitung eines gespeicherten Rezepts.

type Mode = 'link' | 'text' | 'ki'

const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean)

function recipeToDraft(r: Recipe): RecipeDraft {
  return {
    title: r.title, servings: r.servings, time: r.time,
    ingredients: r.ingredients.map((i) => [i.amount, i.name].filter(Boolean).join(' ')),
    steps: r.steps, imageUrl: r.imageUrl, source: r.source,
    kcal: r.kcal || undefined, protein: r.protein || undefined, carbs: r.carbs || undefined, fat: r.fat || undefined,
  }
}

const textareaClass = 'block w-full resize-none bg-transparent px-4 py-3 text-[17px] leading-relaxed outline-none placeholder:text-faint'

const WISHES = ['vegetarisch', 'schnell', 'eiweißreich', 'leicht', 'ohne Backofen']

export function RecipeImportSheet({ open, onClose, initial, startMode }: { open: boolean; onClose: () => void; initial?: Recipe; startMode?: Mode }) {
  const navigate = useNavigate()
  const toast = useToast()
  const stock = useActiveItems()
  const settings = useSettings()
  const [wish, setWish] = useState('')
  const [aiServings, setAiServings] = useState(2)
  const [fromAi, setFromAi] = useState(false)
  const [meal, setMeal] = useState('')
  const [shown, setShown] = useState<string[]>([]) // Titel der schon gezeigten KI-Vorschläge
  const [mode, setMode] = useState<Mode>('link')
  const [url, setUrl] = useState('')
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<RecipeDraft | null>(null)
  // Die Felder der Vorschau als Text, damit man frei tippen kann
  const [title, setTitle] = useState('')
  const [servings, setServings] = useState(2)
  const [time, setTime] = useState('')
  const [ingText, setIngText] = useState('')
  const [stepText, setStepText] = useState('')

  const showDraft = (d: RecipeDraft) => {
    setDraft(d)
    setTitle(d.title)
    setServings(d.servings)
    setTime(d.time ? String(d.time) : '')
    setIngText(d.ingredients.join('\n'))
    setStepText(d.steps.join('\n'))
  }

  // Beim Öffnen zurücksetzen (bzw. das gespeicherte Rezept laden)
  useEffect(() => {
    if (!open) return
    setError('')
    setLoading(false)
    if (initial) showDraft(recipeToDraft(initial))
    else {
      setDraft(null)
      setFromAi(false)
      setMode(startMode ?? 'link')
      setMeal('')
      setShown([])
      setWish('')
      setUrl('')
      setText('')
    }
  }, [open, initial, startMode])

  const loadLink = async () => {
    setLoading(true)
    setError('')
    try {
      showDraft(await importFromUrl(url))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Das hat nicht geklappt.')
    } finally {
      setLoading(false)
    }
  }

  const askAi = async () => {
    if (!(await askAiConsent('Name, Menge und Resttage deines Vorrats sowie deinen Wunsch'))) return
    setLoading(true)
    setError('')
    try {
      const d = await suggestRecipe(wish.trim(), aiServings, stock ?? [], { meal, kcalGoal: settings?.profile?.kcalGoal, avoid: shown })
      showDraft(d)
      setShown((list) => [...list, d.title])
      setFromAi(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Das hat nicht geklappt.')
    } finally {
      setLoading(false)
    }
  }

  const readText = () => {
    const d = parseRecipeText(text)
    if (!d.ingredients.length && !d.steps.length) {
      setError('Darin haben wir kein Rezept erkannt. Du kannst es trotzdem selbst eintragen.')
    }
    showDraft(d)
  }

  const ingredientCount = lines(ingText).length
  const stepCount = lines(stepText).length

  const save = async () => {
    const recipe = draftToRecipe({
      ...draft!,
      title, servings, time: Number(time.replace(',', '.')) || 0,
      ingredients: lines(ingText), steps: lines(stepText),
    })
    if (fromAi) recipe.tags = ['KI-Rezept']
    const saved = initial ? { ...recipe, id: initial.id, createdAt: initial.createdAt, createdBy: initial.createdBy } : recipe
    await saveRecipe(saved)
    onClose()
    toast('Rezept gespeichert')
    if (!initial) navigate(`/rezepte/${saved.id}`)
  }

  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'Rezept bearbeiten' : 'Rezept hinzufügen'}>
      {!draft ? (
        <div className="space-y-4">
          <Segmented<Mode> value={mode} onChange={(m) => { setMode(m); setError('') }}
            options={[{ value: 'link', label: 'Link', icon: Link2 }, { value: 'text', label: 'Text', icon: FileText }, { value: 'ki', label: 'KI', icon: Sparkles }]} />

          {mode === 'ki' ? (
            settings?.plan === 'basis' ? (
              <Group className="p-5">
                <p className="flex items-center gap-2 text-[17px] font-semibold"><Lock size={18} className="text-muted" /> Nur in Premium</p>
                <p className="mt-1 text-[15px] text-muted">KI-Rezepte sind im Abo FridgeIQ Premium enthalten.</p>
                <Button className="mt-4 w-full" onClick={() => { onClose(); navigate('/abo') }}>Abo ansehen</Button>
              </Group>
            ) : !accountsEnabled ? (
              <p className="px-4 text-[15px] text-muted">KI-Rezepte brauchen ein Konto. In dieser Version ist die Anmeldung nicht eingerichtet.</p>
            ) : (
              <>
                <Group>
                  <input value={wish} onChange={(e) => setWish(e.target.value)} maxLength={200}
                    placeholder="Wunsch (optional), z. B. schnell und vegetarisch"
                    onKeyDown={(e) => { if (e.key === 'Enter' && !loading) void askAi() }}
                    className="block h-[52px] w-full border-b border-line bg-transparent px-4 text-[17px] outline-none placeholder:text-faint" />
                  <Field label="Portionen" last>
                    <Stepper value={aiServings} onChange={setAiServings} min={1} max={12} step={1} format={String} />
                  </Field>
                </Group>
                <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5">
                  {AI_MEALS.map((m) => (
                    <Chip key={m.label} active={meal === m.label} onClick={() => setMeal(meal === m.label ? '' : m.label)}>{m.label}</Chip>
                  ))}
                </div>
                {meal && settings?.profile?.kcalGoal && (
                  <p className="px-4 text-[13px] text-muted">Ziel: etwa {kcalTarget({ meal, kcalGoal: settings.profile.kcalGoal })} kcal pro Portion, passend zu deinem Tagesziel.</p>
                )}
                <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5">
                  {WISHES.map((w) => (
                    <Chip key={w} active={wish.includes(w)} onClick={() => setWish(wish.includes(w) ? wish.replace(w, '').replace(/^[ ,]+|[ ,]+$/g, '').replace(/ ?, ?,/g, ',') : [wish.trim(), w].filter(Boolean).join(', '))}>{w}</Chip>
                  ))}
                </div>
                <p className="px-4 text-[13px] text-muted">
                  Die KI (Claude von Anthropic) bekommt die Namen und Mengen deines Vorrats und schlägt ein Rezept vor, am liebsten mit
                  dem, was bald abläuft. Nichts wird gespeichert, bevor du es prüfst.
                </p>
                <Button className="w-full" disabled={loading} onClick={askAi}>
                  {loading ? 'Rezept wird erstellt …' : 'Rezept vorschlagen'}
                </Button>
              </>
            )
          ) : mode === 'link' ? (
            <>
              <Group>
                <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" type="url"
                  inputMode="url" autoCapitalize="off" autoCorrect="off" autoComplete="off" autoFocus
                  onKeyDown={(e) => { if (e.key === 'Enter' && url.trim()) void loadLink() }}
                  className="block h-[52px] w-full bg-transparent px-4 text-[17px] outline-none placeholder:text-faint" />
              </Group>
              <p className="px-4 text-[13px] text-muted">
                Link zu einer Rezeptseite (z. B. Chefkoch, lecker.de) oder zu einem TikTok-Video mit dem Rezept in der Beschreibung.
              </p>
              <Button className="w-full" disabled={!url.trim() || loading} onClick={loadLink}>
                {loading ? 'Wird geladen …' : 'Rezept laden'}
              </Button>
            </>
          ) : (
            <>
              <Group>
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={9} autoFocus
                  placeholder="Rezepttext hier einfügen, z. B. die Beschreibung unter einem Video" className={textareaClass} />
              </Group>
              <p className="px-4 text-[13px] text-muted">Wir erkennen Zutaten und Schritte. Danach kannst du alles noch anpassen.</p>
              <Button className="w-full" disabled={!text.trim()} onClick={readText}>Weiter</Button>
            </>
          )}
          {error && <p className="px-4 text-[15px] text-red">{error}</p>}
        </div>
      ) : (
        <div className="space-y-5">
          {fromAi && (
            <p className="px-4 text-[13px] text-muted">
              KI-Vorschlag: Prüfe Mengen und Zutaten, bevor du kochst. Die Nährwerte pro Portion sind grobe Schätzungen der KI.
            </p>
          )}
          {error && <p className="px-4 text-[15px] text-red">{error}</p>}
          {draft.imageUrl && (
            <img src={draft.imageUrl} alt="" onError={(e) => { e.currentTarget.style.display = 'none' }}
              className="aspect-[16/9] w-full rounded-2xl object-cover" />
          )}
          <Group>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Name des Rezepts"
              className="block h-[52px] w-full border-b border-line bg-transparent px-4 text-[17px] font-semibold outline-none placeholder:font-normal placeholder:text-faint" />
            <Field label="Portionen">
              <Stepper value={servings} onChange={setServings} min={1} max={20} step={1} format={String} />
            </Field>
            <Field label="Zeit" last>
              <input value={time} onChange={(e) => setTime(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric"
                placeholder="–" className="w-14 bg-transparent text-right text-[17px] outline-none placeholder:text-faint" />
              <span className="text-[17px] text-muted">Min.</span>
            </Field>
          </Group>

          <Section title="Zutaten" className="px-0!">
            <Group>
              <textarea value={ingText} onChange={(e) => setIngText(e.target.value)} rows={Math.max(5, ingredientCount + 1)}
                placeholder={'200 g Spaghetti\n2 Tomaten\nSalz'} className={textareaClass} />
            </Group>
            <p className="mt-1.5 px-4 text-[13px] text-muted">Eine Zutat pro Zeile, Menge vorne</p>
          </Section>

          <Section title="Zubereitung" className="px-0!">
            <Group>
              <textarea value={stepText} onChange={(e) => setStepText(e.target.value)} rows={Math.max(5, stepCount * 2 + 1)}
                placeholder="Ein Schritt pro Zeile" className={textareaClass} />
            </Group>
            <p className="mt-1.5 px-4 text-[13px] text-muted">Ein Schritt pro Zeile</p>
          </Section>

          <div className="space-y-2.5">
            <Button className="w-full" disabled={!ingredientCount} onClick={save}>Speichern</Button>
            {fromAi && !initial && (
              <Button variant="secondary" className="w-full" disabled={loading} onClick={askAi}>
                {loading ? 'Neues Rezept wird erstellt …' : 'Anderes Rezept vorschlagen'}
              </Button>
            )}
            {!initial && (
              <Button variant="plain" className="w-full" onClick={() => { setDraft(null); setError('') }}>Zurück</Button>
            )}
          </div>
        </div>
      )}
    </Sheet>
  )
}
