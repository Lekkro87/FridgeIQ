// Vercel-Funktion „Link-Vorschau“: GET /api/post?id=<Beitrags-ID>
// WhatsApp, iMessage & Co. lesen nur das HTML vom Server und führen keine App aus. Darum liefert
// vercel.json für /community/beitrag/<id> diese Funktion: Sie nimmt das normale index.html der App
// und setzt Titel, Beschreibung und Bild des Beitrags in den <head>. Danach läuft die App wie immer.
//
// Schutz:
// - Liest nur öffentliche Daten (Beiträge sind für alle lesbar), nur mit dem Publishable Key.
// - Die ID muss eine UUID sein, alles aus der Datenbank wird für HTML maskiert.
// - Bild nur von der eigenen Supabase-Adresse: Foto bzw. Standbild des Videos (das macht die App beim
//   Hochladen), sonst das App-Logo (alte Videos).
// - Geht etwas schief, kommt trotzdem die normale App (ohne Vorschau), nie eine Fehlerseite.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SITE_NAME = 'FridgeIQ'
const FALLBACK_DESCRIPTION = 'SCAN. PLAN. ENJOY. – Weniger Lebensmittelverschwendung, mehr Geld sparen.'

const html = (body: string, cache: string) =>
  new Response(body, {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': cache },
  })

// Für Text in HTML und in Attributen
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

const clip = (s: string, max: number) => {
  const t = s.replace(/\s+/g, ' ').trim()
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t
}

interface Row {
  kind?: string
  title: string
  description: string
  image_path?: string | null
  thumb_path?: string | null
  author: { username: string } | { username: string }[] | null
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const id = url.searchParams.get('id') ?? ''
  const origin = originOf(request)
  if (!origin) return new Response('Bad request', { status: 400 })

  // Die App selbst (ohne Vorschau-Angaben): die statische index.html derselben Adresse
  let shell: string
  try {
    const res = await fetch(`${origin}/index.html`, { headers: { accept: 'text/html' } })
    if (!res.ok) throw new Error(String(res.status))
    shell = await res.text()
  } catch {
    return new Response('Die App ist gerade nicht erreichbar.', { status: 502 })
  }

  try {
    if (!UUID.test(id)) return html(shell, 'public, max-age=60')
    const post = await loadPost(id)
    if (!post) return html(shell, 'public, max-age=60')
    return html(inject(shell, buildTags(post, origin, `${origin}/community/beitrag/${id}`)),
      // Kurz zwischenspeichern: Chat-Apps fragen oft, und ein gelöschter Beitrag soll bald verschwinden
      'public, s-maxage=300, stale-while-revalidate=600')
  } catch {
    return html(shell, 'public, max-age=60')
  }
}

// Eigene Adresse aus den Kopfzeilen (Vercel setzt x-forwarded-host); nur harmlose Zeichen zulassen,
// damit niemand die Funktion auf eine fremde Seite zeigen lassen kann.
function originOf(request: Request): string | null {
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? new URL(request.url).host
  if (!/^[a-z0-9.-]+(:\d{1,5})?$/i.test(host)) return null
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host)
  const proto = local ? 'http' : 'https'
  return `${proto}://${host}`
}

async function loadPost(id: string): Promise<Row | null> {
  const base = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!base || !key) return null
  const get = async (cols: string) => {
    const res = await fetch(`${base}/rest/v1/community_posts?id=eq.${id}&select=${cols}&limit=1`, {
      headers: { apikey: key, accept: 'application/json' },
      signal: AbortSignal.timeout(4000),
    })
    return res.ok ? ((await res.json()) as Row[])[0] ?? null : undefined
  }
  const author = 'author:community_profiles(username)'
  const full = await get(`kind,title,description,image_path,thumb_path,${author}`)
  if (full !== undefined) return full
  // Spalten fehlen noch (community-melden.sql bzw. community-fotos.sql nicht ausgeführt): ältere Formen
  const noThumb = await get(`kind,title,description,image_path,${author}`)
  if (noThumb !== undefined) return noThumb
  return (await get(`title,description,${author}`)) ?? null
}

function buildTags(post: Row, origin: string, pageUrl: string): { title: string; meta: string } {
  const name = (Array.isArray(post.author) ? post.author[0] : post.author)?.username
  const byline = name ? `@${name}` : 'der Community'
  const isText = post.kind === 'text'
  const title = isText ? `Beitrag von ${byline}` : post.title || `Rezept von ${byline}`
  const body = clip(post.description || '', 180)
  const description = isText
    ? body || FALLBACK_DESCRIPTION
    : body ? `Kochvideo von ${byline} – ${body}` : `Kochvideo mit Rezept von ${byline}`

  const base = (process.env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '')
  // Foto-Beitrag: das Foto, Kochvideo: das Standbild (alte Videos haben keins)
  const file = isText ? post.image_path : post.thumb_path
  const photo = file && base
    ? `${base}/storage/v1/object/public/community-images/${file.split('/').map(encodeURIComponent).join('/')}`
    : ''
  const image = photo || `${origin}/icons/icon-512-v2.png`

  const t = (n: string, v: string) => `<meta ${n.startsWith('og:') ? 'property' : 'name'}="${n}" content="${esc(v)}" />`
  const meta = [
    t('description', description),
    t('og:type', 'article'),
    t('og:site_name', SITE_NAME),
    t('og:title', title),
    t('og:description', description),
    t('og:url', pageUrl),
    t('og:image', image),
    t('twitter:card', isText && photo ? 'summary_large_image' : 'summary'),
    t('twitter:title', title),
    t('twitter:description', description),
    t('twitter:image', image),
  ].join('\n    ')
  return { title: `${title} · ${SITE_NAME}`, meta }
}

// Titel ersetzen, die allgemeine Beschreibung austauschen, Vorschau-Tags vor </head> setzen
function inject(shell: string, { title, meta }: { title: string; meta: string }): string {
  // Funktionen als Ersatz, damit „$“ im Text nicht als Sonderzeichen gilt
  return shell
    .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${esc(title)}</title>`)
    .replace(/<meta\s+name="description"[^>]*>\s*/i, '')
    .replace('</head>', () => `    ${meta}\n  </head>`)
}
