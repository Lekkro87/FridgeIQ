import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Clock, Copy, Flag, Heart, Loader2, MessageCircle, Pause, Pencil, Plus, Send, Share2, Trash2, Users, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Avatar } from './Avatar'
import { Button, Group, Row, Sheet, useToast } from './ui'
import { db } from '../db/db'
import {
  addComment, addPostToRecipes, deleteComment, deletePost, fetchComments, postUrl, savedRecipeId, setLike,
  imageUrl, REPORT_REASONS, reportPost, shortCount, timeAgo, videoUrl, type Post, type PostComment, type ReportReason,
} from '../lib/community'
import { plural } from '../lib/date'
import { useSettings } from '../lib/hooks'

// Ein Beitrag im Video-Feed (9:16): Video, Ersteller, Rezeptvorschau, Like, Kommentare, Teilen
// und der Knopf „Zu meinen Rezepten hinzufügen“.

interface SlideProps {
  post: Post
  /** Wird gerade angezeigt → Video spielt */
  active: boolean
  /** Aktuell oder direkt daneben → Video wird geladen (die anderen nicht, spart Datenvolumen) */
  near: boolean
  liked: boolean
  muted: boolean
  signedIn: boolean
  onToggleMute: () => void
  onForceMute: () => void
  onLike: () => void
  /** Zähler oder Beitrag geändert (Kommentar geschrieben/gelöscht) */
  onCommentCount: (delta: number) => void
  onDeleted: () => void
  /** Nicht angemeldet: zur Anmeldung leiten */
  onLoginNeeded: () => void
}

export function PostSlide({ post, active, near, liked, muted, signedIn, onToggleMute, onForceMute, onLike, onCommentCount, onDeleted, onLoginNeeded }: SlideProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const settings = useSettings()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [paused, setPaused] = useState(false)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [contain, setContain] = useState(false)
  const [progress, setProgress] = useState(0)
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [recipeOpen, setRecipeOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const saved = useLiveQuery(async () => !!(await db.recipes.get(savedRecipeId(post.id))), [post.id])

  // Abspielen, wenn sichtbar; pausieren, wenn nicht mehr
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (active && !paused) {
      v.play().catch(() => {
        // Ton ohne Bedienung nicht erlaubt → stumm weiterspielen
        v.muted = true
        onForceMute()
        v.play().catch(() => setPaused(true))
      })
    } else v.pause()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, paused, near])

  // Wieder von vorn, wenn man zurückkommt; Pause-Zustand zurücksetzen
  useEffect(() => {
    if (!active) { setPaused(false); const v = videoRef.current; if (v) v.currentTime = 0 }
  }, [active])

  const ingredientNames = post.ingredients.filter((i) => !i.basic).map((i) => i.name.replace(/\s*\(.*?\)/g, '')).slice(0, 3)
  const moreIngredients = Math.max(0, post.ingredients.length - ingredientNames.length)

  const add = async () => {
    if (!signedIn) return onLoginNeeded()
    if (saved) return navigate(`/rezepte/${savedRecipeId(post.id)}`)
    setAdding(true)
    try {
      const r = await addPostToRecipes(post)
      toast(r === 'added' ? 'Rezept erfolgreich zu deinen Rezepten hinzugefügt!' : 'Dieses Rezept ist schon in deinen Rezepten.')
    } catch {
      toast('Das Rezept konnte nicht gespeichert werden.')
    } finally {
      setAdding(false)
    }
  }
  const mine = !!settings?.accountUserId && settings.accountUserId === post.user_id
  const isText = post.kind === 'text'
  const requireLogin = (fn: () => void) => () => (signedIn ? fn() : onLoginNeeded())

  return (
    <section data-post={post.id} className="relative h-full w-full snap-start snap-always overflow-hidden bg-black text-white">
      {/* Text-Beitrag: Foto (falls vorhanden) auf grünem Grund */}
      {isText && <div className="absolute inset-0 bg-gradient-to-b from-brand to-brand-dark" />}
      {isText && post.image_path && near && (
        <img src={imageUrl(post.image_path)} alt="Foto zum Beitrag" className="absolute inset-0 h-full w-full object-contain" />
      )}
      {!isText && near && !failed && post.video_path && (
        <video ref={videoRef} src={videoUrl(post.video_path)} poster={post.thumb_path ? imageUrl(post.thumb_path) : undefined} playsInline loop muted={muted} preload={active ? 'auto' : 'metadata'}
          onClick={() => setPaused((p) => !p)}
          onLoadedData={() => setReady(true)}
          onLoadedMetadata={(e) => setContain(e.currentTarget.videoWidth > e.currentTarget.videoHeight)}
          onTimeUpdate={(e) => setProgress(e.currentTarget.duration ? e.currentTarget.currentTime / e.currentTarget.duration : 0)}
          onError={() => setFailed(true)}
          className={`absolute inset-0 h-full w-full ${contain ? 'object-contain' : 'object-cover'}`} />
      )}
      {!isText && failed && <p className="absolute inset-x-0 top-1/3 px-10 text-center text-[15px] text-white/70">Dieses Video kann nicht abgespielt werden.</p>}
      {!isText && near && !ready && !failed && <Loader2 className="absolute left-1/2 top-1/2 -ml-4 -mt-4 animate-spin text-white/70" />}
      {paused && active && <Pause size={56} fill="currentColor" className="pointer-events-none absolute left-1/2 top-1/2 -ml-7 -mt-7 text-white/80" />}

      {/* Verlauf unten für lesbare Schrift */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-black/85 via-black/35 to-transparent" />

      {/* Aktionen rechts */}
      <div className="absolute bottom-[88px] right-2.5 z-10 flex flex-col items-center gap-4">
        <button type="button" onClick={() => navigate(`/profil/${post.author.username}`)} aria-label={`Profil von ${post.author.username}`}
          className="rounded-full ring-2 ring-white">
          <Avatar avatar={post.author.avatar} path={post.author.avatar_path} size={46} />
        </button>
        <Action label={liked ? 'Like entfernen' : 'Gefällt mir'} count={post.like_count} onClick={requireLogin(onLike)}>
          <Heart size={28} strokeWidth={2} className={liked ? 'fill-red text-red' : ''} />
        </Action>
        <Action label="Kommentare" count={post.comment_count} onClick={() => setCommentsOpen(true)}>
          <MessageCircle size={28} strokeWidth={2} />
        </Action>
        <Action label="Teilen" onClick={() => setShareOpen(true)}>
          <Share2 size={26} strokeWidth={2} />
        </Action>
        {!mine && (
          <Action label="Beitrag melden" onClick={requireLogin(() => setReportOpen(true))}>
            <Flag size={22} strokeWidth={2} />
          </Action>
        )}
        {mine && (
          <Action label="Beitrag bearbeiten" onClick={() => navigate(`/community/beitrag/${post.id}/bearbeiten`)}>
            <Pencil size={22} strokeWidth={2} />
          </Action>
        )}
        {mine && (
          <Action label={isText ? 'Beitrag löschen' : 'Video löschen'} onClick={() => void removePost(post, toast, onDeleted)}>
            <Trash2 size={24} strokeWidth={2} />
          </Action>
        )}
      </div>

      {/* Text links unten */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-4 pb-3 [&>*]:pointer-events-auto">
        <div className="pointer-events-none mr-[60px] [&>*]:pointer-events-auto">
        <button type="button" onClick={() => navigate(`/profil/${post.author.username}`)} className="block text-[16px] font-bold active:opacity-70">
          @{post.author.username}
        </button>
        {isText ? (
          post.description && <p className="mt-1 line-clamp-6 whitespace-pre-line text-[17px] leading-snug">{post.description}</p>
        ) : (
          <>
            <h2 className="mt-0.5 text-[20px] font-bold leading-tight">{post.title}</h2>
            {post.description && <p className="mt-1 line-clamp-2 text-[14px] leading-snug text-white/85">{post.description}</p>}
          </>
        )}
        {!isText && <button type="button" onClick={() => setRecipeOpen(true)}
          className="mt-2 flex max-w-full items-center gap-2 rounded-full bg-white/15 py-1.5 pl-3 pr-3 text-[13px] backdrop-blur-md active:bg-white/25">
          {post.time_min > 0 && <span className="flex shrink-0 items-center gap-1"><Clock size={14} />{post.time_min} Min.</span>}
          <span className="truncate">
            {ingredientNames.join(', ')}{moreIngredients > 0 && ` +${moreIngredients}`}
            {!ingredientNames.length && plural(post.ingredients.length, 'Zutat', 'Zutaten')}
          </span>
          <span className="shrink-0 font-semibold text-lime">Rezept</span>
        </button>}
        </div>
        {!isText && <button type="button" onClick={add} disabled={adding}
          className={`mt-2.5 flex h-[46px] w-full items-center justify-center gap-2 rounded-[14px] text-[16px] font-semibold active:opacity-80 disabled:opacity-60 ${saved ? 'bg-white/20 text-white backdrop-blur-md' : 'bg-lime text-lime-ink'}`}>
          {adding ? <Loader2 size={20} className="animate-spin" /> : saved ? <Check size={20} strokeWidth={2.6} /> : null}
          {saved ? 'In deinen Rezepten · öffnen' : '+ Zu meinen Rezepten hinzufügen'}
        </button>}
      </div>

      {/* Fortschritt */}
      <div className="absolute inset-x-0 bottom-0 z-20 h-[2px] bg-white/20">
        <div className="h-full bg-white/80" style={{ width: `${progress * 100}%` }} />
      </div>

      {active && (
        <button type="button" onClick={onToggleMute} aria-label={muted ? 'Ton einschalten' : 'Ton ausschalten'}
          className="absolute right-3 top-[calc(max(env(safe-area-inset-top),12px)_+_52px)] z-20 grid h-10 w-10 place-items-center rounded-full bg-black/35 backdrop-blur-md active:bg-black/50">
          {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
        </button>
      )}

      {/* Fenster außerhalb der weißen Schrift des Feeds */}
      <div className="text-ink">
      <CommentsSheet post={post} open={commentsOpen} onClose={() => setCommentsOpen(false)} signedIn={signedIn}
        myId={settings?.accountUserId} onLoginNeeded={onLoginNeeded} onCount={onCommentCount} />
      <ShareSheet post={post} open={shareOpen} onClose={() => setShareOpen(false)} />
      <ReportSheet post={post} open={reportOpen} onClose={() => setReportOpen(false)} />
      <RecipeSheet post={post} open={recipeOpen} onClose={() => setRecipeOpen(false)} saved={!!saved} adding={adding} onAdd={() => { setRecipeOpen(false); void add() }}
        mine={settings?.accountUserId === post.user_id} onDeleted={() => { setRecipeOpen(false); onDeleted() }} />
      </div>
    </section>
  )
}

function Action({ children, label, count, onClick }: { children: React.ReactNode; label: string; count?: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="flex flex-col items-center gap-0.5 active:scale-95">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-black/30 backdrop-blur-md">{children}</span>
      {count !== undefined && <span className="text-[13px] font-semibold tabular-nums drop-shadow">{shortCount(count)}</span>}
    </button>
  )
}

/** Eigenen Beitrag nach Rückfrage löschen (Video, Likes und Kommentare gehen mit). true = gelöscht */
export async function removePost(post: Post, toast: (m: string) => void, onDeleted: () => void): Promise<boolean> {
  if (!window.confirm(`${post.kind === 'text' ? 'Diesen Beitrag' : `Video „${post.title}“`} wirklich löschen? Likes und Kommentare sind dann auch weg.`)) return false
  try {
    await deletePost(post)
    toast(post.kind === 'text' ? 'Beitrag gelöscht' : 'Video gelöscht')
    onDeleted()
    return true
  } catch (e) {
    toast((e as Error).message)
    return false
  }
}

// ---------- Rezept ansehen ----------

function RecipeSheet({ post, open, onClose, saved, adding, onAdd, mine, onDeleted }: {
  post: Post; open: boolean; onClose: () => void; saved: boolean; adding: boolean; onAdd: () => void; mine: boolean; onDeleted: () => void
}) {
  const toast = useToast()
  const [deleting, setDeleting] = useState(false)
  const remove = async () => {
    setDeleting(true)
    if (!(await removePost(post, toast, onDeleted))) setDeleting(false)
  }
  return (
    <Sheet open={open} onClose={onClose} title={post.title}>
      <p className="px-1 text-[14px] text-muted">
        von @{post.author.username}
        {post.time_min > 0 && ` · ${post.time_min} Min.`}{post.servings ? ` · ${plural(post.servings, 'Portion', 'Portionen')}` : ''}
      </p>
      {post.description && <p className="mt-2 px-1 text-[16px] leading-relaxed">{post.description}</p>}
      {post.ingredients.length > 0 && (
        <>
          <h3 className="mb-1.5 mt-5 px-1 text-[17px] font-bold">Zutaten</h3>
          <Group>
            {post.ingredients.map((i, n) => (
              <Row key={n} title={i.name} trailing={<span className="shrink-0 text-[16px] text-muted">{i.amount}</span>} />
            ))}
          </Group>
        </>
      )}
      {post.steps.length > 0 && (
        <>
          <h3 className="mb-1.5 mt-5 px-1 text-[17px] font-bold">Zubereitung</h3>
          <Group>
            {post.steps.map((s, n) => (
              <div key={n} className="flex gap-3 border-b border-line px-4 py-3 last:border-b-0">
                <span className="w-5 shrink-0 text-[17px] font-bold tabular-nums text-brand">{n + 1}</span>
                <span className="text-[16px] leading-relaxed">{s}</span>
              </div>
            ))}
          </Group>
        </>
      )}
      <Button icon={saved ? Check : Plus} className="mt-5 w-full" onClick={onAdd} disabled={adding}>
        {saved ? 'In deinen Rezepten · öffnen' : 'Zu meinen Rezepten hinzufügen'}
      </Button>
      {mine && (
        <Button variant="destructive" icon={Trash2} className="mt-2 w-full" onClick={remove} disabled={deleting}>
          {deleting ? 'Wird gelöscht …' : 'Video löschen'}
        </Button>
      )}
    </Sheet>
  )
}

// ---------- Teilen ----------

export function ShareSheet({ post, open, onClose }: { post: Post; open: boolean; onClose: () => void }) {
  const toast = useToast()
  const url = postUrl(post.id)
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      // Ältere Browser / kein https: Text markieren und kopieren
      const t = document.createElement('textarea')
      t.value = url
      t.style.position = 'fixed'
      t.style.opacity = '0'
      document.body.appendChild(t)
      t.select()
      const ok = document.execCommand('copy')
      t.remove()
      if (!ok) return toast('Kopieren hat nicht geklappt. Markiere den Link und kopiere ihn von Hand.')
    }
    toast('Link kopiert')
    onClose()
  }
  const share = async () => {
    try {
      const what = post.title || post.description.slice(0, 60) || 'Beitrag'
      await navigator.share({ title: what, text: `${what} von @${post.author.username} auf FridgeIQ`, url })
      onClose()
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('Teilen hat nicht geklappt.')
    }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Beitrag teilen">
      <p className="mb-3 break-all rounded-[14px] bg-fill px-3.5 py-3 text-[14px] text-muted select-all">{url}</p>
      <Group>
        <Row onClick={copy} leading={<Copy size={22} className="text-brand" />} title="Link kopieren" />
        {canShare && <Row onClick={share} leading={<Share2 size={22} className="text-brand" />} title="Teilen über …" subtitle="Nachrichten, WhatsApp und andere Apps" />}
      </Group>
      <p className="mt-2 px-1 text-[13px] text-muted">Wer den Link öffnet, sieht den Beitrag auch ohne Konto. Liken und kommentieren geht nur mit Anmeldung.</p>
    </Sheet>
  )
}

// ---------- Melden ----------

function ReportSheet({ post, open, onClose }: { post: Post; open: boolean; onClose: () => void }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const send = async (reason: ReportReason) => {
    setBusy(true)
    try {
      await reportPost(post.id, reason)
      toast('Danke, wir schauen uns den Beitrag an.')
      onClose()
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Beitrag melden">
      <p className="mb-3 px-1 text-[14px] text-muted">Was ist das Problem? Deine Meldung ist anonym, der Ersteller erfährt nichts davon.</p>
      <Group>
        {REPORT_REASONS.map((r) => (
          <Row key={r.value} title={r.label} chevron onClick={busy ? undefined : () => void send(r.value)} />
        ))}
      </Group>
    </Sheet>
  )
}

// ---------- Kommentare ----------

function CommentsSheet({ post, open, onClose, signedIn, myId, onLoginNeeded, onCount }: {
  post: Post; open: boolean; onClose: () => void; signedIn: boolean; myId?: string
  onLoginNeeded: () => void; onCount: (delta: number) => void
}) {
  const navigate = useNavigate()
  const toast = useToast()
  const [comments, setComments] = useState<PostComment[]>()
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    setError('')
    fetchComments(post.id).then(setComments).catch((e: Error) => { setError(e.message); setComments([]) })
  }, [open, post.id])
  useEffect(() => { if (comments?.length) endRef.current?.scrollIntoView({ block: 'nearest' }) }, [comments?.length])

  const send = async () => {
    const body = text.trim()
    if (!body) return
    if (!signedIn) return onLoginNeeded()
    setSending(true)
    try {
      const c = await addComment(post.id, body)
      setComments((list) => [...(list ?? []), c])
      onCount(1)
      setText('')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setSending(false)
    }
  }
  const remove = async (c: PostComment) => {
    if (!window.confirm('Diesen Kommentar löschen?')) return
    try {
      await deleteComment(c.id)
      setComments((list) => list?.filter((x) => x.id !== c.id))
      onCount(-1)
    } catch (e) {
      toast((e as Error).message)
    }
  }
  const isOwner = !!myId && myId === post.user_id

  return (
    <Sheet open={open} onClose={onClose} title={`Kommentare${comments ? ` (${comments.length})` : ''}`}>
      <div className="min-h-[120px]">
        {!comments && <Loader2 className="mx-auto mt-8 animate-spin text-muted" />}
        {error && <p className="px-1 py-4 text-center text-[15px] text-red">{error}</p>}
        {comments?.length === 0 && !error && (
          <div className="px-6 py-8 text-center text-muted">
            <Users size={30} className="mx-auto mb-2 text-faint" />
            <p className="text-[15px]">Noch keine Kommentare. Schreib den ersten!</p>
          </div>
        )}
        {comments && comments.length > 0 && (
          <ul className="space-y-4 px-1 pb-2">
            {comments.map((c) => {
              const canDelete = !!myId && (c.user_id === myId || isOwner)
              return (
                <li key={c.id} className="flex gap-3">
                  <button type="button" onClick={() => navigate(`/profil/${c.author.username}`)} aria-label={`Profil von ${c.author.username}`}>
                    <Avatar avatar={c.author.avatar} path={c.author.avatar_path} size={36} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] text-muted">
                      <button type="button" onClick={() => navigate(`/profil/${c.author.username}`)} className="font-semibold text-ink">@{c.author.username}</button>
                      {' · '}{timeAgo(c.created_at)}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-[16px] leading-snug">{c.body}</p>
                  </div>
                  {canDelete && (
                    <button type="button" onClick={() => remove(c)} aria-label="Kommentar löschen"
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted active:bg-fill">
                      <Trash2 size={18} />
                    </button>
                  )}
                </li>
              )
            })}
            <div ref={endRef} />
          </ul>
        )}
      </div>
      {isOwner && comments && comments.length > 0 && (
        <p className="px-1 pb-1 text-[12px] text-muted">Als Ersteller kannst du unpassende Kommentare unter deinem Beitrag löschen.</p>
      )}
      {/* Eingabe */}
      <form onSubmit={(e) => { e.preventDefault(); void send() }} className="sticky bottom-0 -mx-4 flex items-center gap-2 border-t border-line bg-bg px-4 pb-1 pt-2">
        {signedIn ? (
          <>
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Kommentar schreiben …"
              className="min-h-[44px] min-w-0 flex-1 rounded-full bg-fill px-4 text-[16px] outline-none placeholder:text-muted" />
            <button type="submit" disabled={sending || !text.trim()} aria-label="Senden"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-white disabled:opacity-40">
              {sending ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
            </button>
          </>
        ) : (
          <Button className="w-full" onClick={onLoginNeeded}>Anmelden, um zu kommentieren</Button>
        )}
      </form>
    </Sheet>
  )
}

// ---------- Likes (gemeinsam für Feed und Einzelansicht) ----------

/** Schaltet Likes sofort um (Zustand liegt beim Aufrufer); bei einem Fehler wird zurückgenommen */
export function useLikes(liked: Set<string>, setLiked: React.Dispatch<React.SetStateAction<Set<string>>>, update: (id: string, delta: number) => void) {
  const toast = useToast()
  const busy = useRef(new Set<string>())
  const toggle = async (id: string) => {
    if (busy.current.has(id)) return // schnelles Doppeltippen
    busy.current.add(id)
    const now = !liked.has(id)
    const apply = (on: boolean) => setLiked((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n })
    apply(now)
    update(id, now ? 1 : -1)
    try {
      await setLike(id, now)
    } catch (e) {
      apply(!now)
      update(id, now ? -1 : 1)
      toast((e as Error).message)
    } finally {
      busy.current.delete(id)
    }
  }
  return toggle
}
