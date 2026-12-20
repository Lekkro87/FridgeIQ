import { ChevronLeft, Film, ImagePlus, Loader2, RefreshCw, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button, Group, Segmented, useToast } from '../components/ui'
import {
  checkVideo, fetchPost, ingredientLine, MAX_POST_TEXT, MAX_VIDEO_MB, MAX_VIDEO_SECONDS, publishPost, publishTextPost, resizePhoto,
  updatePost, updateTextPost, type Post,
} from '../lib/community'
import { useSettings } from '../lib/hooks'

// Mit :id in der Adresse (/community/beitrag/<id>/bearbeiten) wird ein eigener Beitrag bearbeitet:
// dasselbe Formular, schon ausgefüllt. Video und Foto bleiben, Likes und Kommentare auch.
// Beitrag veröffentlichen: entweder Kochvideo mit Rezept oder Text mit optionalem Foto (wie bei Twitter).
// Kochvideo mit Rezept veröffentlichen: Video, Name, Beschreibung, Zutaten, Schritte, Zeit, Portionen.
// Danach erscheint der Beitrag im Feed und auf dem eigenen Profil.

const fieldBox = 'w-full resize-none bg-transparent px-4 py-3 text-[17px] outline-none placeholder:text-faint'

type Mode = 'video' | 'text'

export default function NewPost() {
  const navigate = useNavigate()
  const toast = useToast()
  const { id: editId } = useParams()
  const settings = useSettings()
  const [editing, setEditing] = useState<Post | null>(null)
  const [loadError, setLoadError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const photoRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<Mode>('video')
  const [text, setText] = useState('')
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [video, setVideo] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [ingredients, setIngredients] = useState('')
  const [steps, setSteps] = useState('')
  const [time, setTime] = useState('')
  const [servings, setServings] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const previewUrl = useMemo(() => (video ? URL.createObjectURL(video) : undefined), [video])
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])
  const photoUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : undefined), [photo])
  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl) }, [photoUrl])

  // Bearbeiten: Beitrag laden und das Formular füllen
  useEffect(() => {
    if (!editId) return
    let alive = true
    fetchPost(editId).then((p) => {
      if (!alive) return
      if (!p) return setLoadError('Dieser Beitrag wurde nicht gefunden.')
      setEditing(p)
      setMode(p.kind)
      if (p.kind === 'text') setText(p.description)
      else {
        setTitle(p.title); setDescription(p.description)
        setIngredients(p.ingredients.map(ingredientLine).join('\n')); setSteps(p.steps.join('\n'))
        setTime(p.time_min ? String(p.time_min) : ''); setServings(p.servings ? String(p.servings) : '')
      }
    }).catch((e) => alive && setLoadError((e as Error).message))
    return () => { alive = false }
  }, [editId])
  const notMine = !!editing && !!settings && settings.accountUserId !== editing.user_id

  const pickPhoto = async (file?: File) => {
    if (!file) return
    setError('')
    try {
      setPhoto(await resizePhoto(file))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      if (photoRef.current) photoRef.current.value = ''
    }
  }

  const submitText = async () => {
    setError('')
    if (!editing && !text.trim() && !photo) return setError('Bitte schreibe einen Text oder wähle ein Foto.')
    setBusy(true)
    try {
      const post = editing ? await updateTextPost(editing, text) : await publishTextPost(text, photo)
      toast(editing ? 'Änderungen gespeichert' : 'Beitrag veröffentlicht!')
      navigate(`/community/beitrag/${post.id}`, { replace: true })
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  const pick = async (file?: File) => {
    if (!file) return
    setError('')
    try {
      await checkVideo(file)
      setVideo(file)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const lines = (t: string) => t.split('\n').map((l) => l.trim()).filter(Boolean)
  const ingredientLines = lines(ingredients)
  const stepLines = lines(steps)

  const submit = async () => {
    setError('')
    if (!editing && !video) return setError('Bitte wähle zuerst ein Video aus.')
    if (title.trim().length < 2) return setError('Bitte gib dem Rezept einen Namen.')
    if (!ingredientLines.length) return setError('Bitte trage mindestens eine Zutat ein (eine pro Zeile).')
    if (!stepLines.length) return setError('Bitte beschreibe mindestens einen Zubereitungsschritt.')
    const minutes = time.trim() ? Number(time.replace(',', '.')) : 0
    if (!Number.isFinite(minutes) || minutes < 0 || minutes > 1440) return setError('Die Zubereitungszeit passt nicht (in Minuten, höchstens 1440).')
    const portions = servings.trim() ? Math.round(Number(servings)) : undefined
    if (portions !== undefined && (!Number.isFinite(portions) || portions < 1 || portions > 50)) return setError('Die Portionen passen nicht (1 bis 50).')
    setBusy(true)
    try {
      const input = { title, description, ingredients: ingredientLines, steps: stepLines, timeMin: minutes, servings: portions }
      const post = editing ? await updatePost(editing.id, input) : await publishPost(input, video!)
      toast(editing ? 'Änderungen gespeichert' : 'Beitrag veröffentlicht!')
      navigate(`/community/beitrag/${post.id}`, { replace: true })
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="pb-6">
      <div className="pt-safe sticky top-0 z-30 bg-bg/85 backdrop-blur-xl">
        <button onClick={() => navigate(-1)} className="flex h-11 items-center gap-0.5 pl-2 pr-4 text-[17px] text-brand active:opacity-60">
          <ChevronLeft size={28} strokeWidth={2.2} /> Zurück
        </button>
      </div>
      <h1 className="px-4 pb-4 text-[34px] font-bold leading-tight tracking-tight">{editId ? 'Beitrag bearbeiten' : 'Beitrag erstellen'}</h1>

      {(loadError || notMine || (editId && !editing)) ? (
        <p className="px-4 text-[17px] text-muted">
          {loadError || (notMine ? 'Diesen Beitrag kannst du nicht bearbeiten.' : <Loader2 className="animate-spin" />)}
        </p>
      ) : (
      <div className="space-y-5 px-4">
        {!editId && <Segmented<Mode> value={mode} onChange={(m) => { setMode(m); setError('') }}
          options={[{ value: 'video', label: 'Kochvideo' }, { value: 'text', label: 'Foto & Text' }]} />}

        {mode === 'text' && (
          <>
            <Group>
              <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_POST_TEXT} rows={5}
                placeholder="Was gibt’s Neues in deiner Küche?" className={fieldBox} />
              <p className="px-4 pb-2 text-right text-[13px] tabular-nums text-muted">{text.length} / {MAX_POST_TEXT}</p>
            </Group>
            {editing ? (editing.image_path && <p className="px-1 text-[13px] text-muted">Das Foto bleibt. Um es zu ändern, lösche den Beitrag und lege ihn neu an.</p>) : photo ? (
              <div className="relative overflow-hidden rounded-[20px] bg-black">
                <img src={photoUrl} alt="Vorschau" className="mx-auto max-h-[360px] w-full object-contain" />
                <button type="button" onClick={() => setPhoto(null)} aria-label="Foto entfernen"
                  className="absolute right-2 top-2 grid h-10 w-10 place-items-center rounded-full bg-black/55 text-white active:bg-black/75">
                  <X size={20} />
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => photoRef.current?.click()}
                className="flex h-[120px] w-full flex-col items-center justify-center gap-1.5 rounded-[20px] border-[1.5px] border-dashed border-faint bg-card text-muted active:bg-fill/60">
                <ImagePlus size={30} className="text-brand" />
                <span className="text-[17px] font-semibold text-ink">Foto hinzufügen (optional)</span>
                <span className="text-[13px]">JPG, PNG oder WEBP</span>
              </button>
            )}
            <input ref={photoRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
              onChange={(e) => void pickPhoto(e.target.files?.[0])} />
            {error && <p className="px-1 text-[15px] text-red">{error}</p>}
            <Button className="w-full" onClick={submitText} disabled={busy}>
              {busy ? <><Loader2 size={20} className="animate-spin" /> {editing ? 'Wird gespeichert …' : 'Wird hochgeladen …'}</> : editing ? 'Speichern' : 'Veröffentlichen'}
            </Button>
            {!editing && <p className="px-1 text-center text-[13px] text-muted">Mit dem Veröffentlichen ist dein Beitrag für alle sichtbar, auch für Besucher mit dem Link.</p>}
          </>
        )}

        {mode === 'video' && <>
        {/* 1. Video (beim Bearbeiten bleibt das Video, wie es ist) */}
        {!editing && <div>
          {video ? (
            <div className="overflow-hidden rounded-[20px] bg-black">
              <video src={previewUrl} controls playsInline muted className="mx-auto aspect-[9/16] max-h-[420px] w-full object-contain" />
              <button type="button" onClick={() => fileRef.current?.click()}
                className="flex min-h-11 w-full items-center justify-center gap-2 bg-card text-[15px] font-medium text-brand active:bg-fill/60">
                <RefreshCw size={16} /> Anderes Video wählen
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => fileRef.current?.click()}
              className="flex h-[168px] w-full flex-col items-center justify-center gap-2 rounded-[20px] border-[1.5px] border-dashed border-faint bg-card text-muted active:bg-fill/60">
              <Film size={34} className="text-brand" />
              <span className="text-[17px] font-semibold text-ink">Video auswählen</span>
              <span className="text-[13px]">MP4, MOV oder WEBM · bis {MAX_VIDEO_MB} MB · bis {MAX_VIDEO_SECONDS / 60} Minuten</span>
            </button>
          )}
          <input ref={fileRef} type="file" accept="video/mp4,video/quicktime,video/webm" className="hidden"
            onChange={(e) => void pick(e.target.files?.[0])} />
        </div>}
        {editing && <p className="px-1 text-[13px] text-muted">Das Video bleibt. Um es zu ändern, lösche den Beitrag und lege ihn neu an.</p>}

        {/* 2.–3. Name und Beschreibung */}
        <Group>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Name des Rezepts"
            className="min-h-[52px] w-full border-b border-line bg-transparent px-4 text-[17px] font-semibold outline-none placeholder:font-normal placeholder:text-faint" />
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} rows={2}
            placeholder="Kurze Beschreibung (optional)" className={fieldBox} />
        </Group>

        {/* 4. Zutaten */}
        <div>
          <p className="mb-1.5 px-4 text-[13px] text-muted">Zutaten · eine pro Zeile, z. B. „200 g Spaghetti“</p>
          <Group>
            <textarea value={ingredients} onChange={(e) => setIngredients(e.target.value)} rows={5}
              placeholder={'200 g Spaghetti\n2 Eier\n1 Zwiebel\nSalz'} className={fieldBox} />
          </Group>
        </div>

        {/* 5. Schritte */}
        <div>
          <p className="mb-1.5 px-4 text-[13px] text-muted">Zubereitung · ein Schritt pro Zeile</p>
          <Group>
            <textarea value={steps} onChange={(e) => setSteps(e.target.value)} rows={5}
              placeholder={'Nudeln in Salzwasser kochen.\nZwiebel anbraten.\nAlles vermischen und servieren.'} className={fieldBox} />
          </Group>
        </div>

        {/* 6.–7. Zeit und Portionen */}
        <Group>
          <label className="flex min-h-[52px] items-center gap-3 border-b border-line px-4">
            <span className="shrink-0 text-[17px]">Zubereitungszeit</span>
            <input value={time} onChange={(e) => setTime(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" placeholder="z. B. 25"
              className="min-w-0 flex-1 bg-transparent py-3 text-right text-[17px] outline-none placeholder:text-faint" />
            <span className="shrink-0 text-[17px] text-muted">Min.</span>
          </label>
          <label className="flex min-h-[52px] items-center gap-3 px-4">
            <span className="shrink-0 text-[17px]">Portionen <span className="text-muted">(optional)</span></span>
            <input value={servings} onChange={(e) => setServings(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" placeholder="z. B. 2"
              className="min-w-0 flex-1 bg-transparent py-3 text-right text-[17px] outline-none placeholder:text-faint" />
          </label>
        </Group>

        {error && <p className="px-1 text-[15px] text-red">{error}</p>}

        {/* 8. Veröffentlichen */}
        <Button className="w-full" onClick={submit} disabled={busy}>
          {busy ? <><Loader2 size={20} className="animate-spin" /> {editing ? 'Wird gespeichert …' : 'Wird hochgeladen …'}</> : editing ? 'Speichern' : 'Veröffentlichen'}
        </Button>
        {busy && !editing && <p className="px-1 text-center text-[13px] text-muted">Das Video wird hochgeladen. Das kann je nach Verbindung etwas dauern, bitte diese Seite offen lassen.</p>}
        {!editing && <p className="px-1 text-center text-[13px] text-muted">Mit dem Veröffentlichen ist dein Beitrag für alle sichtbar, auch für Besucher mit dem Link.</p>}
        {editing && <p className="px-1 text-center text-[13px] text-muted">Rezepte, die andere schon zu ihren Rezepten hinzugefügt haben, bleiben so, wie sie waren.</p>}
        </>}
      </div>
      )}
    </div>
  )
}
