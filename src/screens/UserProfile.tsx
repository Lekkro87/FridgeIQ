import { ChevronLeft, Clapperboard, Heart, Loader2, MessageCircle, Pencil, Settings as SettingsIcon, SquarePlus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Avatar } from '../components/Avatar'
import { EditProfileSheet } from '../components/EditProfileSheet'
import { removePost } from '../components/PostSlide'
import { Button, EmptyState, FoodIcon, Group, Row, Segmented, StatStrip, useToast } from '../components/ui'
import { fetchProfileByUsername, fetchUserPosts, imageUrl, shortCount, videoUrl, type Post, type PublicProfile } from '../lib/community'
import { plural } from '../lib/date'
import { useOwnRecipes, useSettings } from '../lib/hooks'

// Profilseite: Bild, Benutzername, Zahlen, geteilte Kochvideos und Rezepte.
// /profil = das eigene Profil, /profil/<name> = das einer anderen Person.

type Tab = 'videos' | 'rezepte'

export default function UserProfile() {
  const { username } = useParams()
  const navigate = useNavigate()
  const settings = useSettings()
  const ownRecipes = useOwnRecipes()
  const [profile, setProfile] = useState<PublicProfile | null>()
  const [posts, setPosts] = useState<Post[]>()
  const [error, setError] = useState('')
  const [tab, setTab] = useState<Tab>('videos')
  const [editOpen, setEditOpen] = useState(false)
  const name = username ?? settings?.username
  const mine = !!settings?.username && name === settings.username

  useEffect(() => {
    if (!name) return
    setProfile(undefined)
    setPosts(undefined)
    setError('')
    fetchProfileByUsername(name).then(async (p) => {
      setProfile(p)
      if (p) setPosts(await fetchUserPosts(p.user_id))
    }).catch((e: Error) => { setError(e.message); setProfile(null) })
  }, [name])

  // Eigenes Bild/Name nach dem Bearbeiten sofort zeigen
  const shown: PublicProfile | null | undefined = profile && mine && settings
    ? { ...profile, username: settings.username ?? profile.username, avatar: settings.avatar ?? profile.avatar, avatar_path: settings.avatarPath ?? null }
    : profile

  const likes = (posts ?? []).reduce((sum, p) => sum + p.like_count, 0)
  const since = shown?.created_at ? new Date(shown.created_at).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }) : ''

  return (
    <div>
      <div className="pt-safe sticky top-0 z-30 flex items-center justify-between bg-bg/85 backdrop-blur-xl">
        <button onClick={() => navigate(-1)} className="flex h-11 items-center gap-0.5 pl-2 pr-4 text-[17px] text-brand active:opacity-60">
          <ChevronLeft size={28} strokeWidth={2.2} /> Zurück
        </button>
        {mine && (
          <button onClick={() => navigate('/einstellungen')} aria-label="Einstellungen" className="grid h-11 w-11 place-items-center text-brand active:opacity-60">
            <SettingsIcon size={22} />
          </button>
        )}
      </div>

      {shown === undefined && name && <Loader2 className="mx-auto mt-24 animate-spin text-muted" />}
      {shown === null && (
        <div className="px-6 pt-20 text-center">
          <p className="text-[19px] font-bold">{error ? 'Profil nicht geladen' : 'Profil nicht gefunden'}</p>
          <p className="mt-1 text-[15px] text-muted">{error || `Es gibt niemanden mit dem Namen @${name}.`}</p>
        </div>
      )}
      {!name && <p className="px-6 pt-20 text-center text-[15px] text-muted">Du hast noch keinen Benutzernamen.</p>}

      {shown && (
        <div className="space-y-5 px-4 pb-6">
          <div className="flex flex-col items-center pt-2 text-center">
            <Avatar avatar={shown.avatar} path={shown.avatar_path} size={96} />
            <h1 className="mt-3 text-[26px] font-bold tracking-tight">@{shown.username}</h1>
            {since && <p className="text-[14px] text-muted">Mitglied seit {since}</p>}
          </div>

          <StatStrip stats={[
            { value: posts ? posts.length : '–', label: posts?.length === 1 ? 'Beitrag' : 'Beiträge' },
            { value: posts ? shortCount(likes) : '–', label: likes === 1 ? 'Like erhalten' : 'Likes erhalten' },
          ]} />

          {mine && (
            <div className="flex gap-2.5">
              <Button variant="secondary" icon={Pencil} className="flex-1" onClick={() => setEditOpen(true)}>Profil bearbeiten</Button>
              <Button icon={SquarePlus} className="flex-1" onClick={() => navigate('/community/neu')}>Beitrag</Button>
            </div>
          )}

          <Segmented<Tab> value={tab} onChange={setTab}
            options={[{ value: 'videos', label: 'Beiträge' }, { value: 'rezepte', label: 'Rezepte' }]} />

          {tab === 'videos' && (
            !posts ? <Loader2 className="mx-auto animate-spin text-muted" /> :
            posts.length === 0 ? (
              <EmptyState emoji="🎬" title={mine ? 'Noch nichts geteilt' : 'Noch keine Beiträge'}
                text={mine ? 'Zeig der Community, was du kochst.' : undefined}>
                {mine && <Button onClick={() => navigate('/community/neu')}>Beitrag veröffentlichen</Button>}
              </EmptyState>
            ) : (
              <div className="grid grid-cols-3 gap-1">
                {posts.map((p) => <PostTile key={p.id} post={p} onOpen={() => navigate(`/community/beitrag/${p.id}`)}
                  onDelete={mine ? () => setPosts((list) => list?.filter((x) => x.id !== p.id)) : undefined} />)}
              </div>
            )
          )}

          {tab === 'rezepte' && (mine ? (
            ownRecipes.length === 0 ? (
              <EmptyState emoji="📖" title="Noch keine eigenen Rezepte" text="Importiere Rezepte oder übernimm welche aus der Community." />
            ) : (
              <Group>
                {ownRecipes.map((r) => (
                  <Row key={r.id} onClick={() => navigate(`/rezepte/${r.id}`)}
                    leading={<FoodIcon emoji={r.emoji} imageUrl={r.imageUrl} size={40} />}
                    title={r.title}
                    subtitle={[r.community ? `von @${r.community.authorName}` : 'Eigenes Rezept', r.time > 0 && `${r.time} Min.`].filter(Boolean).join(' · ')}
                    chevron />
                ))}
              </Group>
            )
          ) : !posts ? <Loader2 className="mx-auto animate-spin text-muted" /> : posts.filter((p) => p.kind === 'video').length === 0 ? (
            <EmptyState emoji="📖" title="Noch keine Rezepte" />
          ) : (
            <Group>
              {posts.filter((p) => p.kind === 'video').map((p) => (
                <Row key={p.id} onClick={() => navigate(`/community/beitrag/${p.id}`)}
                  leading={<span className="grid h-10 w-10 place-items-center rounded-[10px] bg-brand-soft text-brand"><Clapperboard size={20} /></span>}
                  title={p.title}
                  subtitle={[plural(p.ingredients.length, 'Zutat', 'Zutaten'), p.time_min > 0 && `${p.time_min} Min.`].filter(Boolean).join(' · ')}
                  chevron />
              ))}
            </Group>
          ))}
        </div>
      )}

      {mine && <EditProfileSheet open={editOpen} onClose={() => setEditOpen(false)} />}
    </div>
  )
}

/** Kachel im Raster: Videobild erst laden, wenn sie im Bild ist (spart Datenvolumen) */
function PostTile({ post, onOpen, onDelete }: { post: Post; onOpen: () => void; onDelete?: () => void }) {
  const toast = useToast()
  const navigate = useNavigate()
  const ref = useRef<HTMLButtonElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); io.disconnect() } }, { rootMargin: '200px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <div className="relative">
    <button ref={ref} type="button" onClick={onOpen} aria-label={post.title || post.description.slice(0, 40) || 'Beitrag'}
      className="relative block aspect-[9/16] w-full overflow-hidden rounded-[10px] bg-gradient-to-b from-brand to-brand-dark text-left text-white active:opacity-80">
      {visible && post.video_path && post.thumb_path && <img src={imageUrl(post.thumb_path)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
      {visible && post.video_path && !post.thumb_path && <video src={`${videoUrl(post.video_path)}#t=0.1`} preload="metadata" muted playsInline className="absolute inset-0 h-full w-full object-cover" />}
      {visible && post.image_path && <img src={imageUrl(post.image_path)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
      {post.kind === 'text' && !post.image_path && <p className="absolute inset-x-0 top-0 line-clamp-6 p-2 text-[12px] leading-snug">{post.description}</p>}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-1.5 pb-1.5 pt-6">
        {post.kind === 'video' && <p className="line-clamp-2 text-[12px] font-semibold leading-tight">{post.title}</p>}
        {post.kind === 'text' && post.image_path && post.description && <p className="line-clamp-2 text-[12px] leading-tight">{post.description}</p>}
        <p className="mt-0.5 flex items-center gap-2 text-[11px] text-white/85">
          <span className="flex items-center gap-0.5"><Heart size={11} />{shortCount(post.like_count)}</span>
          <span className="flex items-center gap-0.5"><MessageCircle size={11} />{shortCount(post.comment_count)}</span>
        </p>
      </div>
    </button>
    {onDelete && (
      <button type="button" aria-label="Beitrag bearbeiten" onClick={() => navigate(`/community/beitrag/${post.id}/bearbeiten`)}
        className="absolute left-1 top-1 grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white backdrop-blur-sm active:bg-black/70">
        <Pencil size={17} />
      </button>
    )}
    {onDelete && (
      <button type="button" aria-label={post.kind === 'video' ? `Video „${post.title}“ löschen` : 'Beitrag löschen'} onClick={() => void removePost(post, toast, onDelete)}
        className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white backdrop-blur-sm active:bg-black/70">
        <Trash2 size={17} />
      </button>
    )}
    </div>
  )
}
