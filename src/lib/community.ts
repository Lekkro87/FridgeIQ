import { db, getSettings, saveSettings } from '../db/db'
import type { Recipe, RecipeIngredient } from '../types'
import { appBaseUrl } from './account'
import { newId } from './id'
import { guessEmoji, parseIngredient } from './recipeImport'
import { saveRecipe } from './store'
import { supabase } from './supabase'

// Benutzerprofile und Community (Kochvideos, Likes, Kommentare) mit Supabase.
// Einrichtung: supabase/community.sql. Alles hier läuft über die Zugriffsregeln der Datenbank:
// Jede Person kann nur eigene Beiträge, Likes und Kommentare anlegen bzw. löschen.

export const communityEnabled = !!supabase

// ---------- Benutzername ----------

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/
const RESERVED = ['admin', 'fridgeiq', 'support', 'moderator', 'team']

/** Benutzername ohne @ und Leerzeichen, klein geschrieben (so wird er gespeichert) */
export const cleanUsername = (raw: string) => raw.trim().replace(/^@+/, '').toLowerCase()

/** Fehlertext zum Format, oder null wenn es passt */
export function usernameProblem(name: string): string | null {
  if (!name) return 'Bitte einen Benutzernamen wählen.'
  if (name.length < 3) return 'Mindestens 3 Zeichen.'
  if (name.length > 20) return 'Höchstens 20 Zeichen.'
  if (!USERNAME_RE.test(name)) return 'Nur Buchstaben a–z (ohne Umlaute), Ziffern und _ sind erlaubt.'
  if (RESERVED.includes(name)) return 'Dieser Name ist reserviert.'
  return null
}

/** Ist der Name frei? true = frei. Wirft bei Verbindungsproblemen. */
export async function isUsernameFree(name: string): Promise<boolean> {
  if (!supabase) return true
  const { data, error } = await supabase.rpc('username_available', { p_name: name })
  if (error) throw new Error(error.code === 'PGRST202' || error.code === '42883'
    ? 'Die Community ist noch nicht eingerichtet (supabase/community.sql fehlt).' : 'Prüfung nicht möglich. Bist du online?')
  return data === true
}

// ---------- Profile und Bilder ----------

export interface PublicProfile {
  user_id: string
  username: string
  avatar: string // 'preset:1'…'preset:5' oder 'upload'
  avatar_path: string | null
  created_at?: string
}

const PROFILE_COLUMNS = 'user_id, username, avatar, avatar_path, created_at'

/** Öffentliche Adresse eines hochgeladenen Profilbilds */
export function avatarImageUrl(p: { avatar: string; avatar_path?: string | null }): string | undefined {
  if (p.avatar !== 'upload' || !p.avatar_path || !supabase) return undefined
  return supabase.storage.from('avatars').getPublicUrl(p.avatar_path).data.publicUrl
}

export function videoUrl(path: string): string {
  return supabase!.storage.from('community-videos').getPublicUrl(path).data.publicUrl
}

export function imageUrl(path: string): string {
  return supabase!.storage.from('community-images').getPublicUrl(path).data.publicUrl
}

/** Bild quadratisch zuschneiden und auf 512 px verkleinern (JPEG) */
export async function squareAvatar(file: File): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Bitte ein Bild als JPG, PNG oder WEBP wählen.')
  }
  if (file.size > 15 * 1024 * 1024) throw new Error('Das Bild ist zu groß (höchstens 15 MB).')
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('Das Bild konnte nicht gelesen werden.'))
      i.src = url
    })
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = Math.min(512, side)
    canvas.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side,
      0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Das Bild konnte nicht verarbeitet werden.'))), 'image/jpeg', 0.86))
  } finally {
    URL.revokeObjectURL(url)
  }
}

// Bild, das bei der Registrierung gewählt wurde, bevor es ein Konto mit Sitzung gab (E-Mail-Bestätigung)
const PENDING_KEY = 'fridgeiq-pending-avatar'
export async function rememberPendingAvatar(email: string, blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  try { localStorage.setItem(PENDING_KEY, JSON.stringify({ email, data: btoa(bin) })) } catch { /* Speicher voll: Bild später ändern */ }
}
function takePendingAvatar(email: string): Blob | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as { email: string; data: string }
    if (p.email !== email) return null
    const bin = atob(p.data)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return new Blob([bytes], { type: 'image/jpeg' })
  } catch { return null }
}

async function uploadAvatar(userId: string, blob: Blob): Promise<string> {
  const path = `${userId}/${Date.now()}.jpg`
  const { error } = await supabase!.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw new Error('Das Profilbild konnte nicht hochgeladen werden.')
  return path
}

async function removeOldAvatars(userId: string, keep?: string) {
  const { data } = await supabase!.storage.from('avatars').list(userId)
  const old = (data ?? []).map((f) => `${userId}/${f.name}`).filter((p) => p !== keep)
  if (old.length) await supabase!.storage.from('avatars').remove(old)
}

function profileError(e: { code?: string }): Error {
  if (e.code === '23505') return new Error('Dieser Benutzername ist schon vergeben.')
  if (e.code === '23514') return new Error('Dieser Benutzername ist nicht erlaubt.')
  if (e.code === '42P01' || e.code === 'PGRST205') return new Error('Die Community ist noch nicht eingerichtet (supabase/community.sql fehlt).')
  return new Error('Das hat nicht geklappt. Bist du online?')
}

export interface ProfileInput {
  username: string
  /** 'preset:1'…'preset:5' oder 'upload' (dann mit avatarBlob) */
  avatar: string
  avatarBlob?: Blob | null
}

async function currentUserId(): Promise<string> {
  const { data: { session } } = await supabase!.auth.getSession()
  if (!session) throw new Error('Bitte melde dich an.')
  return session.user.id
}

/** Profil nach der Registrierung (oder für ältere Konten) anlegen */
export async function createMyProfile(input: ProfileInput) {
  const userId = await currentUserId()
  let path: string | null = null
  const upload = input.avatar === 'upload' && input.avatarBlob
  if (upload) path = await uploadAvatar(userId, input.avatarBlob!)
  const { error } = await supabase!.from('community_profiles').insert({
    user_id: userId, username: input.username, avatar: upload ? 'upload' : presetOrDefault(input.avatar), avatar_path: path,
  })
  if (error) {
    if (path) await supabase!.storage.from('avatars').remove([path])
    throw profileError(error)
  }
  await saveSettings({ username: input.username, avatar: upload ? 'upload' : presetOrDefault(input.avatar), avatarPath: path ?? undefined, communityMissing: false })
}

const presetOrDefault = (a: string) => (/^preset:[1-5]$/.test(a) ? a : 'preset:1')

/** Benutzername und/oder Profilbild ändern */
export async function updateMyProfile(input: ProfileInput) {
  const userId = await currentUserId()
  const s = await getSettings()
  let path: string | null = s.avatarPath ?? null
  let avatar = input.avatar
  if (input.avatar === 'upload' && input.avatarBlob) path = await uploadAvatar(userId, input.avatarBlob)
  else if (input.avatar !== 'upload') { avatar = presetOrDefault(input.avatar); path = null }
  if (avatar === 'upload' && !path) avatar = 'preset:1'
  const { error } = await supabase!.from('community_profiles')
    .update({ username: input.username, avatar, avatar_path: path }).eq('user_id', userId)
  if (error) throw profileError(error)
  await saveSettings({ username: input.username, avatar, avatarPath: path ?? undefined })
  void removeOldAvatars(userId, path ?? undefined).catch(() => {})
}

/**
 * Nach dem Anmelden: eigenes Community-Profil laden und lokal merken.
 * Gibt es noch keins (ältere Konten), zeigt die App eine Auswahl. Ohne Verbindung bleibt alles wie es war.
 */
export async function syncCommunityProfile(userId: string, email: string) {
  if (!supabase) return
  const { data, error } = await supabase.from('community_profiles').select(PROFILE_COLUMNS).eq('user_id', userId).maybeSingle()
  if (error) {
    // Tabelle fehlt (SQL noch nicht ausgeführt): nicht blockieren
    if (error.code === '42P01' || error.code === 'PGRST205') await saveSettings({ communityMissing: false })
    return
  }
  if (!data) {
    await saveSettings({ username: undefined, avatar: undefined, avatarPath: undefined, communityMissing: true })
    return
  }
  let profile = data as PublicProfile
  // Eigenes Bild aus der Registrierung nachreichen (ging vor der Bestätigung der E-Mail noch nicht)
  const pending = takePendingAvatar(email)
  if (pending && profile.avatar !== 'upload') {
    try {
      const path = await uploadAvatar(userId, pending)
      const { error: e2 } = await supabase.from('community_profiles').update({ avatar: 'upload', avatar_path: path }).eq('user_id', userId)
      if (!e2) profile = { ...profile, avatar: 'upload', avatar_path: path }
    } catch { /* später in den Einstellungen ändern */ }
  }
  if (pending) localStorage.removeItem(PENDING_KEY)
  await saveSettings({ username: profile.username, avatar: profile.avatar, avatarPath: profile.avatar_path ?? undefined, communityMissing: false })
}

export async function fetchProfileByUsername(name: string): Promise<PublicProfile | null> {
  const { data, error } = await supabase!.from('community_profiles').select(PROFILE_COLUMNS).eq('username', cleanUsername(name)).maybeSingle()
  if (error) throw new Error('Das Profil konnte nicht geladen werden.')
  return data as PublicProfile | null
}

// ---------- Beiträge ----------

export interface Post {
  id: string
  /** 'video' = Kochvideo mit Rezept, 'text' = Text mit optionalem Foto (Text steht in description) */
  kind: 'video' | 'text'
  user_id: string
  title: string
  description: string
  ingredients: RecipeIngredient[]
  steps: string[]
  time_min: number
  servings: number | null
  video_path: string | null
  image_path: string | null
  /** Standbild eines Kochvideos (fehlt bei alten Videos) */
  thumb_path: string | null
  like_count: number
  comment_count: number
  created_at: string
  author: PublicProfile
}

const POST_COLUMNS = 'id, user_id, kind, title, description, ingredients, steps, time_min, servings, video_path, image_path, thumb_path, like_count, comment_count, created_at, author:community_profiles(user_id, username, avatar, avatar_path)'
export const FEED_PAGE = 8

export const postUrl = (id: string) => `${appBaseUrl()}/community/beitrag/${id}`

/** Ohne Standbild: gilt, solange supabase/community-melden.sql noch nicht ausgeführt ist */
const NO_THUMB_COLUMNS = POST_COLUMNS.replace(' thumb_path,', '')
/** Ohne die Foto-Felder: gilt, solange supabase/community-fotos.sql noch nicht ausgeführt ist */
const LEGACY_COLUMNS = NO_THUMB_COLUMNS.replace(' kind,', '').replace(' image_path,', '')

/** Beiträge laden; fehlen die neuen Spalten noch, mit den alten Spalten wiederholen (alles sind dann Videos) */
async function selectPosts(build: (columns: string) => PromiseLike<{ data: unknown; error: { code?: string } | null }>): Promise<Post[]> {
  let res = await build(POST_COLUMNS)
  let level = 0 // 0 = alles, 1 = ohne Standbild, 2 = auch ohne Foto-Felder
  if (res.error?.code === '42703') { res = await build(NO_THUMB_COLUMNS); level = 1 }
  if (res.error?.code === '42703') { res = await build(LEGACY_COLUMNS); level = 2 }
  if (res.error) throw feedError(res.error)
  const rows = (res.data ?? []) as unknown as Post[]
  return level === 0 ? rows : rows.map((p) => ({ ...p, thumb_path: null, ...(level === 2 ? { kind: 'video' as const, image_path: null } : {}) }))
}

/** Neueste Beiträge zuerst. Mit `before` (created_at des letzten) folgt die nächste Seite. */
export async function fetchFeed(before?: string): Promise<Post[]> {
  return selectPosts((cols) => {
    let q = supabase!.from('community_posts').select(cols).order('created_at', { ascending: false }).limit(FEED_PAGE)
    if (before) q = q.lt('created_at', before)
    return q
  })
}

export async function fetchPost(id: string): Promise<Post | null> {
  return (await selectPosts((cols) => supabase!.from('community_posts').select(cols).eq('id', id).limit(1)))[0] ?? null
}

export async function fetchUserPosts(userId: string): Promise<Post[]> {
  return selectPosts((cols) => supabase!.from('community_posts').select(cols)
    .eq('user_id', userId).order('created_at', { ascending: false }).limit(60))
}

function feedError(e: { code?: string }): Error {
  if (e.code === '42P01' || e.code === 'PGRST205') return new Error('Die Community ist noch nicht eingerichtet (supabase/community.sql fehlt).')
  return new Error('Die Beiträge konnten nicht geladen werden. Bist du online?')
}

export const MAX_VIDEO_MB = 50
export const MAX_VIDEO_SECONDS = 180

/** Video prüfen (Typ, Größe, Länge). Gibt die Länge in Sekunden zurück. */
export async function checkVideo(file: File): Promise<number> {
  if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) throw new Error('Bitte ein Video als MP4, MOV oder WEBM wählen.')
  if (file.size > MAX_VIDEO_MB * 1024 * 1024) throw new Error(`Das Video ist zu groß (höchstens ${MAX_VIDEO_MB} MB).`)
  const url = URL.createObjectURL(file)
  try {
    const seconds = await new Promise<number>((resolve) => {
      const v = document.createElement('video')
      v.preload = 'metadata'
      v.onloadedmetadata = () => resolve(v.duration)
      v.onerror = () => resolve(NaN) // z. B. Format, das dieser Browser nicht abspielt
      v.src = url
    })
    if (Number.isNaN(seconds)) throw new Error('Dieses Video kann der Browser nicht abspielen. Bitte MP4 (H.264) wählen.')
    if (seconds > MAX_VIDEO_SECONDS) throw new Error(`Das Video ist zu lang (höchstens ${MAX_VIDEO_SECONDS / 60} Minuten).`)
    return seconds
  } finally {
    URL.revokeObjectURL(url)
  }
}

export interface PostInput {
  title: string
  description: string
  ingredients: string[] // eine Zutat pro Zeile, z. B. „200 g Spaghetti“
  steps: string[]
  timeMin: number
  servings?: number
}

/** Ein Bild aus dem Video (Mitte, höchstens 720 px) als JPEG; null, wenn der Browser das Video nicht lesen kann */
export async function videoThumbnail(file: File): Promise<Blob | null> {
  const url = URL.createObjectURL(file)
  try {
    const v = document.createElement('video')
    v.muted = true
    v.playsInline = true
    v.preload = 'auto'
    const seeked = new Promise<boolean>((resolve) => {
      const done = (ok: boolean) => { clearTimeout(timer); resolve(ok) }
      const timer = setTimeout(() => done(false), 8000)
      v.onerror = () => done(false)
      v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 2) }
      v.onseeked = () => done(true)
    })
    v.src = url
    if (!(await seeked) || !v.videoWidth) return null
    const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(v.videoWidth * scale)
    canvas.height = Math.round(v.videoHeight * scale)
    canvas.getContext('2d')!.drawImage(v, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8))
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Video hochladen und Beitrag anlegen. Klappt das Anlegen nicht, wird das Video wieder entfernt. */
export async function publishPost(input: PostInput, video: File): Promise<Post> {
  const userId = await currentUserId()
  const ext = video.type === 'video/webm' ? 'webm' : video.type === 'video/quicktime' ? 'mov' : 'mp4'
  const path = `${userId}/${newId()}.${ext}`
  const up = await supabase!.storage.from('community-videos').upload(path, video, { contentType: video.type, cacheControl: '31536000' })
  if (up.error) throw new Error(/size|too large|exceed/i.test(up.error.message) ? `Das Video ist zu groß (höchstens ${MAX_VIDEO_MB} MB).` : 'Das Video konnte nicht hochgeladen werden. Bist du online?')
  // Standbild für Link-Vorschau und Raster: nur ein Bonus, ohne klappt alles andere trotzdem
  let thumb: string | null = null
  const frame = await videoThumbnail(video)
  if (frame) {
    const tp = `${userId}/${newId()}.jpg`
    const tu = await supabase!.storage.from('community-images').upload(tp, frame, { contentType: 'image/jpeg', cacheControl: '31536000' })
    if (!tu.error) thumb = tp
  }
  const ingredients = input.ingredients.map((l) => l.trim()).filter(Boolean).map(parseIngredient).filter((i) => i.name)
  const { data, error } = await supabase!.from('community_posts').insert({
    title: input.title.trim(), description: input.description.trim(), ingredients,
    steps: input.steps.map((s) => s.trim()).filter(Boolean),
    time_min: Math.max(0, Math.round(input.timeMin) || 0), servings: input.servings ?? null, video_path: path,
    ...(thumb ? { thumb_path: thumb } : {}),
  }).select(POST_COLUMNS).single()
  if (error) {
    await supabase!.storage.from('community-videos').remove([path])
    if (thumb) await supabase!.storage.from('community-images').remove([thumb])
    throw new Error(error.code === 'P0001' ? 'Du hast heute schon viele Beiträge veröffentlicht. Versuch es morgen wieder.'
      : error.code === '42P01' || error.code === 'PGRST205' ? 'Die Community ist noch nicht eingerichtet (supabase/community.sql fehlt).'
      : 'Der Beitrag konnte nicht veröffentlicht werden.')
  }
  return data as unknown as Post
}

// ---------- Text- und Foto-Beiträge ----------

export const MAX_POST_TEXT = 500

/** Foto auf höchstens 1600 px Kantenlänge verkleinern (JPEG), damit es schnell lädt */
export async function resizePhoto(file: File): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Bitte ein Foto als JPG, PNG oder WEBP wählen.')
  if (file.size > 25 * 1024 * 1024) throw new Error('Das Foto ist zu groß (höchstens 25 MB).')
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('Das Foto konnte nicht gelesen werden.'))
      i.src = url
    })
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Das Foto konnte nicht verarbeitet werden.'))), 'image/jpeg', 0.85))
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Text (und optional ein Foto) veröffentlichen. Klappt das Anlegen nicht, wird das Foto wieder entfernt. */
export async function publishTextPost(text: string, photo?: Blob | null): Promise<Post> {
  const userId = await currentUserId()
  const body = text.trim()
  if (!body && !photo) throw new Error('Bitte schreibe einen Text oder wähle ein Foto.')
  if (body.length > MAX_POST_TEXT) throw new Error(`Der Text ist zu lang (höchstens ${MAX_POST_TEXT} Zeichen).`)
  let path: string | null = null
  if (photo) {
    path = `${userId}/${newId()}.jpg`
    const up = await supabase!.storage.from('community-images').upload(path, photo, { contentType: 'image/jpeg', cacheControl: '31536000' })
    if (up.error) throw new Error(/not found|bucket/i.test(up.error.message) ? 'Foto-Beiträge sind noch nicht eingerichtet (supabase/community-fotos.sql fehlt).' : 'Das Foto konnte nicht hochgeladen werden. Bist du online?')
  }
  const { data, error } = await supabase!.from('community_posts').insert({
    kind: 'text', title: '', description: body, image_path: path, ingredients: [], steps: [], time_min: 0,
  }).select(POST_COLUMNS).single()
  if (error) {
    if (path) await supabase!.storage.from('community-images').remove([path])
    throw new Error(error.code === 'P0001' ? 'Du hast heute schon viele Beiträge veröffentlicht. Versuch es morgen wieder.'
      : error.code === '23514' || error.code === 'PGRST204' ? 'Foto-Beiträge sind noch nicht eingerichtet (supabase/community-fotos.sql fehlt).'
      : 'Der Beitrag konnte nicht veröffentlicht werden.')
  }
  return data as unknown as Post
}

// ---------- Bearbeiten ----------

/** Zutat zurück in eine Zeile für das Formular („200 g Spaghetti“) */
export const ingredientLine = (i: RecipeIngredient) => `${i.amount} ${i.name}`.trim()

function editError(e: { code?: string }): Error {
  // 42501 = keine Berechtigung: community-bearbeiten.sql noch nicht ausgeführt
  if (e.code === '42501') return new Error('Bearbeiten ist noch nicht eingerichtet (supabase/community-bearbeiten.sql fehlt).')
  if (e.code === 'PGRST116') return new Error('Dieser Beitrag wurde nicht gefunden oder gehört dir nicht.')
  return new Error('Die Änderungen konnten nicht gespeichert werden. Bist du online?')
}

/** Rezept-Angaben eines Kochvideos ändern. Video, Likes und Kommentare bleiben unverändert. */
export async function updatePost(id: string, input: PostInput): Promise<Post> {
  const ingredients = input.ingredients.map((l) => l.trim()).filter(Boolean).map(parseIngredient).filter((i) => i.name)
  const { data, error } = await supabase!.from('community_posts').update({
    title: input.title.trim(), description: input.description.trim(), ingredients,
    steps: input.steps.map((s) => s.trim()).filter(Boolean),
    time_min: Math.max(0, Math.round(input.timeMin) || 0), servings: input.servings ?? null,
  }).eq('id', id).select(POST_COLUMNS).single()
  if (error) throw editError(error)
  return data as unknown as Post
}

/** Text eines Foto-/Text-Beitrags ändern (das Foto bleibt). Ohne Foto muss Text da sein. */
export async function updateTextPost(post: Post, text: string): Promise<Post> {
  const body = text.trim()
  if (!body && !post.image_path) throw new Error('Bitte schreibe einen Text.')
  if (body.length > MAX_POST_TEXT) throw new Error(`Der Text ist zu lang (höchstens ${MAX_POST_TEXT} Zeichen).`)
  const { data, error } = await supabase!.from('community_posts').update({ description: body })
    .eq('id', post.id).select(POST_COLUMNS).single()
  if (error) throw editError(error)
  return data as unknown as Post
}

export async function deletePost(post: Post) {
  const { error } = await supabase!.from('community_posts').delete().eq('id', post.id)
  if (error) throw new Error('Der Beitrag konnte nicht gelöscht werden.')
  if (post.video_path) void supabase!.storage.from('community-videos').remove([post.video_path]).catch(() => {})
  const images = [post.image_path, post.thumb_path].filter((p): p is string => !!p)
  if (images.length) void supabase!.storage.from('community-images').remove(images).catch(() => {})
}

// ---------- Melden ----------

export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam oder Werbung' },
  { value: 'unangemessen', label: 'Unangemessener Inhalt' },
  { value: 'urheberrecht', label: 'Fremdes Video oder Foto (Urheberrecht)' },
  { value: 'sonstiges', label: 'Etwas anderes' },
] as const
export type ReportReason = (typeof REPORT_REASONS)[number]['value']

/** Beitrag melden. Du siehst die Meldungen im Supabase-Dashboard (Tabelle post_reports). */
export async function reportPost(postId: string, reason: ReportReason) {
  const userId = await currentUserId()
  const { error } = await supabase!.from('post_reports').insert({ post_id: postId, user_id: userId, reason })
  if (!error) return
  if (error.code === '23505') throw new Error('Du hast diesen Beitrag schon gemeldet.')
  if (error.code === 'P0001') throw new Error('Du hast gerade sehr viele Meldungen geschickt. Versuch es später nochmal.')
  if (error.code === '42501') throw new Error('Das ist dein eigener Beitrag, oder Melden ist noch nicht eingerichtet (supabase/community-melden.sql).')
  if (error.code === '42P01' || error.code === 'PGRST205') throw new Error('Melden ist noch nicht eingerichtet (supabase/community-melden.sql fehlt).')
  throw new Error('Die Meldung konnte nicht gesendet werden. Bist du online?')
}

// ---------- Likes ----------

/** Welche der Beiträge hat die angemeldete Person geliked? */
export async function fetchMyLikes(postIds: string[]): Promise<Set<string>> {
  if (!postIds.length) return new Set()
  const { data: { session } } = await supabase!.auth.getSession()
  if (!session) return new Set()
  const { data } = await supabase!.from('post_likes').select('post_id').in('post_id', postIds)
  return new Set((data ?? []).map((r) => r.post_id as string))
}

/** Like setzen oder entfernen. Doppelte Likes verhindert der Primärschlüssel der Tabelle. */
export async function setLike(postId: string, liked: boolean) {
  const userId = await currentUserId()
  if (liked) {
    const { error } = await supabase!.from('post_likes').insert({ post_id: postId, user_id: userId })
    if (error && error.code !== '23505') throw new Error('Der Like konnte nicht gespeichert werden.')
  } else {
    const { error } = await supabase!.from('post_likes').delete().eq('post_id', postId).eq('user_id', userId)
    if (error) throw new Error('Der Like konnte nicht entfernt werden.')
  }
}

// ---------- Kommentare ----------

export interface PostComment {
  id: string
  post_id: string
  user_id: string
  body: string
  created_at: string
  author: PublicProfile
}

const COMMENT_COLUMNS = 'id, post_id, user_id, body, created_at, author:community_profiles(user_id, username, avatar, avatar_path)'

/** Älteste zuerst (chronologisch) */
export async function fetchComments(postId: string): Promise<PostComment[]> {
  const { data, error } = await supabase!.from('post_comments').select(COMMENT_COLUMNS)
    .eq('post_id', postId).order('created_at', { ascending: true }).limit(300)
  if (error) throw new Error('Die Kommentare konnten nicht geladen werden.')
  return (data ?? []) as unknown as PostComment[]
}

export async function addComment(postId: string, body: string): Promise<PostComment> {
  const { data, error } = await supabase!.from('post_comments').insert({ post_id: postId, body: body.trim() }).select(COMMENT_COLUMNS).single()
  if (error) throw new Error(error.code === 'P0001' ? 'Zu viele Kommentare in kurzer Zeit. Bitte kurz warten.' : 'Der Kommentar konnte nicht gespeichert werden.')
  return data as unknown as PostComment
}

export async function deleteComment(id: string) {
  const { error } = await supabase!.from('post_comments').delete().eq('id', id)
  if (error) throw new Error('Der Kommentar konnte nicht gelöscht werden.')
}

// ---------- „Zu meinen Rezepten hinzufügen“ ----------

/** Rezept-ID eines übernommenen Beitrags: pro Beitrag genau eine, darum gibt es nie Doppelte */
export const savedRecipeId = (postId: string) => `eigen-${postId}`

const saving = new Set<string>()

/**
 * Das ganze Rezept (Name, Beschreibung, Zutaten, Schritte, Zeit, Portionen) in die eigenen Rezepte übernehmen.
 * Der Ersteller bleibt im Rezept gespeichert. 'exists' = war schon drin (nichts doppelt gespeichert).
 */
export async function addPostToRecipes(post: Post): Promise<'added' | 'exists'> {
  const id = savedRecipeId(post.id)
  if (saving.has(id)) return 'exists' // zweiter Klick, während der erste noch läuft
  saving.add(id)
  try {
    if (await db.recipes.get(id)) return 'exists'
    const recipe: Recipe = {
      id, title: post.title, emoji: guessEmoji(post.title), time: post.time_min, servings: post.servings ?? 2,
      kcal: 0, protein: 0, carbs: 0, fat: 0, tags: ['Community'],
      ingredients: post.ingredients, steps: post.steps, description: post.description || undefined,
      own: true, createdAt: new Date().toISOString(),
      community: { postId: post.id, authorId: post.user_id, authorName: post.author.username },
    }
    await saveRecipe(recipe)
    return 'added'
  } finally {
    saving.delete(id)
  }
}

// ---------- Hilfen für die Anzeige ----------

/** „gerade eben“, „vor 5 Min.“, „vor 3 Std.“, „vor 2 Tagen“, sonst Datum */
export function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'gerade eben'
  if (s < 3600) return `vor ${Math.floor(s / 60)} Min.`
  if (s < 86400) return `vor ${Math.floor(s / 3600)} Std.`
  if (s < 7 * 86400) { const d = Math.floor(s / 86400); return d === 1 ? 'vor 1 Tag' : `vor ${d} Tagen` }
  return new Date(iso).toLocaleDateString('de-DE')
}

/** Zahl kurz: 1.250 → „1,2 Tsd.“ */
export function shortCount(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace('.', ',').replace(/,0$/, '')} Tsd.` : String(n)
}
