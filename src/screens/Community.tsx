import { ChevronLeft, Clapperboard, Loader2, SquarePlus } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Avatar } from '../components/Avatar'
import { PostSlide, useLikes } from '../components/PostSlide'
import { Button } from '../components/ui'
import { communityEnabled, fetchFeed, fetchMyLikes, fetchPost, FEED_PAGE, type Post } from '../lib/community'
import { useSettings } from '../lib/hooks'

// Community: vertikaler Video-Feed im 9:16-Format (wischen, automatisch abspielen, Ton an/aus)

/** Ton an/aus merken: Handys erlauben Ton erst nach einem Tipp, darum startet jedes Video stumm */
let mutedPref = true
function useMuted() {
  const [muted, setMutedState] = useState(mutedPref)
  const setMuted = useCallback((m: boolean) => { mutedPref = m; setMutedState(m) }, [])
  return [muted, setMuted] as const
}

/** Vollbild-Rahmen über der Tableiste (die Höhe der Tableiste setzt BottomNav als --nav-h) */
function FeedFrame({ top, children }: { top: ReactNode; children: ReactNode }) {
  // Hinter dem Feed soll die Seite nicht mitscrollen
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])
  return (
    <div className="fixed inset-x-0 top-0 z-30 bg-black" style={{ bottom: 'var(--nav-h, 0px)' }}>
      <div className="relative mx-auto h-full max-w-[460px]">
        {children}
        <div className="pt-safe pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 pb-2 text-white">
          {top}
        </div>
      </div>
    </div>
  )
}

/** Umschalter Rezepte | Community (die Community liegt unter „Rezepte“) */
function FeedSwitch() {
  const navigate = useNavigate()
  return (
    <div className="pointer-events-auto flex rounded-full bg-black/35 p-[3px] backdrop-blur-md">
      <button type="button" onClick={() => navigate('/rezepte')} className="min-h-[34px] rounded-full px-4 text-[15px] font-medium text-white/80 active:opacity-70">Rezepte</button>
      <button type="button" aria-current="page" className="min-h-[34px] rounded-full bg-white px-4 text-[15px] font-semibold text-black">Community</button>
    </div>
  )
}

const circle = 'pointer-events-auto grid h-10 w-10 place-items-center rounded-full bg-black/35 backdrop-blur-md active:bg-black/50'

export default function Community() {
  const navigate = useNavigate()
  const settings = useSettings()
  const [posts, setPosts] = useState<Post[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [active, setActive] = useState(0)
  const [liked, setLiked] = useState<Set<string>>(new Set())
  const [muted, setMuted] = useMuted()
  const scroller = useRef<HTMLDivElement>(null)
  const loadingMore = useRef(false)

  const load = useCallback(async (before?: string) => {
    const page = await fetchFeed(before)
    const mine = await fetchMyLikes(page.map((p) => p.id)).catch(() => new Set<string>())
    setLiked((s) => new Set([...s, ...mine]))
    setPosts((list) => (before ? [...list, ...page.filter((p) => !list.some((x) => x.id === p.id))] : page))
    if (page.length < FEED_PAGE) setDone(true)
  }, [])

  const reload = useCallback(() => {
    setStatus('loading')
    setDone(false)
    load().then(() => setStatus('ready')).catch((e: Error) => { setError(e.message); setStatus('error') })
  }, [load])
  useEffect(reload, [reload])

  // Nächste Seite nachladen, wenn man sich dem Ende nähert
  useEffect(() => {
    if (done || status !== 'ready' || loadingMore.current || active < posts.length - 3) return
    loadingMore.current = true
    load(posts[posts.length - 1]?.created_at).catch(() => {}).finally(() => { loadingMore.current = false })
  }, [active, posts, done, status, load])

  // Welcher Beitrag ist gerade im Bild?
  useEffect(() => {
    const root = scroller.current
    if (!root) return
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index))
    }, { root, threshold: 0.6 })
    root.querySelectorAll<HTMLElement>('[data-index]').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [posts.length, status])

  const patch = (id: string, fn: (p: Post) => Post) => setPosts((list) => list.map((p) => (p.id === id ? fn(p) : p)))
  const toggleLike = useLikes(liked, setLiked, (id, d) => patch(id, (p) => ({ ...p, like_count: Math.max(0, p.like_count + d) })))

  const top = (
    <>
      <FeedSwitch />
      <div className="flex items-center gap-2.5">
        <button type="button" className={circle} onClick={() => navigate('/community/neu')} aria-label="Beitrag veröffentlichen"><SquarePlus size={22} /></button>
        <button type="button" className="pointer-events-auto rounded-full ring-2 ring-white" onClick={() => navigate('/profil')} aria-label="Mein Profil">
          <Avatar avatar={settings?.avatar} path={settings?.avatarPath} size={40} />
        </button>
      </div>
    </>
  )

  if (!communityEnabled) {
    return (
      <div className="px-6 pt-24 text-center">
        <Clapperboard size={40} className="mx-auto text-faint" />
        <p className="mt-3 text-[17px] font-semibold">Die Community braucht ein Konto.</p>
        <p className="mt-1 text-[15px] text-muted">Diese Version läuft ohne Anmeldung nur auf deinem Gerät.</p>
      </div>
    )
  }

  return (
    <FeedFrame top={top}>
      {status === 'loading' && <div className="grid h-full place-items-center text-white"><Loader2 className="animate-spin" /></div>}
      {status === 'error' && (
        <div className="grid h-full place-items-center px-8 text-center text-white">
          <div>
            <p className="text-[16px]">{error}</p>
            <Button className="mt-4" onClick={reload}>Nochmal versuchen</Button>
          </div>
        </div>
      )}
      {status === 'ready' && posts.length === 0 && (
        <div className="grid h-full place-items-center px-8 text-center text-white">
          <div>
            <Clapperboard size={44} className="mx-auto text-white/60" />
            <p className="mt-3 text-[20px] font-bold">Noch keine Beiträge</p>
            <p className="mt-1 text-[15px] text-white/70">Zeig der Community, was du kochst: Video aufnehmen, Rezept dazu, fertig.</p>
            <Button className="mt-5" onClick={() => navigate('/community/neu')}>Ersten Beitrag veröffentlichen</Button>
          </div>
        </div>
      )}
      {status === 'ready' && posts.length > 0 && (
        <div ref={scroller} className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain">
          {posts.map((p, i) => (
            <div key={p.id} data-index={i} className="h-full w-full snap-start snap-always">
              <PostSlide post={p} active={i === active} near={Math.abs(i - active) <= 1} liked={liked.has(p.id)}
                muted={muted} signedIn onToggleMute={() => setMuted(!muted)} onForceMute={() => setMuted(true)}
                onLike={() => void toggleLike(p.id)}
                onCommentCount={(d) => patch(p.id, (x) => ({ ...x, comment_count: Math.max(0, x.comment_count + d) }))}
                onDeleted={() => setPosts((list) => list.filter((x) => x.id !== p.id))}
                onLoginNeeded={() => {}} />
            </div>
          ))}
          {done && (
            <div className="grid h-full snap-start place-items-center px-8 text-center text-white/70">
              <p className="text-[15px]">Du bist auf dem neuesten Stand.<br />Bis bald mit neuen Rezepten!</p>
            </div>
          )}
        </div>
      )}
    </FeedFrame>
  )
}

/**
 * Ein einzelner Beitrag unter seiner eigenen Adresse (/community/beitrag/<id>).
 * Ohne Anmeldung ansehbar; Liken, Kommentieren und Speichern führen zur Anmeldung.
 */
export function PostPage({ signedIn = true, onLoginNeeded = () => {} }: { signedIn?: boolean; onLoginNeeded?: () => void }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [post, setPost] = useState<Post | null>()
  const [error, setError] = useState('')
  const [liked, setLiked] = useState<Set<string>>(new Set())
  const [muted, setMuted] = useMuted()

  useEffect(() => {
    if (!id || !communityEnabled) return
    setPost(undefined)
    fetchPost(id).then(async (p) => {
      setPost(p)
      if (p && signedIn) setLiked(await fetchMyLikes([p.id]).catch(() => new Set<string>()))
    }).catch((e: Error) => { setError(e.message); setPost(null) })
  }, [id, signedIn])

  const patch = (fn: (p: Post) => Post) => setPost((p) => (p ? fn(p) : p))
  const toggleLike = useLikes(liked, setLiked, (_id, d) => patch((p) => ({ ...p, like_count: Math.max(0, p.like_count + d) })))
  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate('/community'))

  const top = (
    <>
      {signedIn
        ? <button type="button" className={circle} onClick={goBack} aria-label="Zurück"><ChevronLeft size={24} /></button>
        : <span className="text-[20px] font-bold drop-shadow">FridgeIQ</span>}
      {!signedIn && <button type="button" onClick={onLoginNeeded} className="pointer-events-auto rounded-full bg-lime px-4 py-2 text-[14px] font-semibold text-lime-ink active:opacity-80">Anmelden</button>}
    </>
  )

  return (
    <FeedFrame top={top}>
      {post === undefined && <div className="grid h-full place-items-center text-white"><Loader2 className="animate-spin" /></div>}
      {post === null && (
        <div className="grid h-full place-items-center px-8 text-center text-white">
          <div>
            <p className="text-[18px] font-bold">{error ? 'Beitrag nicht geladen' : 'Beitrag nicht gefunden'}</p>
            <p className="mt-1 text-[15px] text-white/70">{error || 'Er wurde vielleicht gelöscht.'}</p>
            <Button className="mt-5" onClick={() => (signedIn ? navigate('/community') : onLoginNeeded())}>{signedIn ? 'Zur Community' : 'Anmelden'}</Button>
          </div>
        </div>
      )}
      {post && (
        <PostSlide post={post} active near liked={liked.has(post.id)} muted={muted} signedIn={signedIn}
          onToggleMute={() => setMuted(!muted)} onForceMute={() => setMuted(true)} onLike={() => void toggleLike(post.id)}
          onCommentCount={(d) => patch((p) => ({ ...p, comment_count: Math.max(0, p.comment_count + d) }))}
          onDeleted={() => navigate('/community', { replace: true })} onLoginNeeded={onLoginNeeded} />
      )}
    </FeedFrame>
  )
}
