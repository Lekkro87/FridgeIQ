// Vercel-Funktion für den Rezept-Import: GET /api/import?url=…
// Der Browser darf fremde Seiten nicht direkt laden (CORS), deshalb holt dieser kleine Server sie.
// - Rezeptseiten: Fast alle betten das Rezept maschinenlesbar ein (JSON-LD „Recipe“). Das geben wir zurück.
// - TikTok: Die Videobeschreibung steht in den Seitendaten der Videoseite.
// Schutz: nur für angemeldete Konten (sonst wäre das ein offener Abholdienst für jeden im Internet),
// nur http/https, keine internen Adressen, höchstens 3 MB und 8 Sekunden.
import { lookup } from 'node:dns/promises'

const MAX_BYTES = 3_000_000
const TIMEOUT_MS = 8000
const UA = 'Mozilla/5.0 (compatible; FridgeIQ-Rezeptimport/1.0; +https://fridgeiq-inky.vercel.app)'

/** Fehler mit einer Meldung, die wir dem Nutzer zeigen können */
class UserError extends Error {}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })

export async function GET(request: Request): Promise<Response> {
  const denied = await checkLogin(request)
  if (denied) return denied
  const raw = new URL(request.url).searchParams.get('url')?.trim() ?? ''
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return json({ error: 'Das ist kein gültiger Link.' }, 400)
  }
  if (raw.length > 2000) return json({ error: 'Der Link ist zu lang.' }, 400)
  try {
    return json(isTikTok(url.hostname) ? await fromTikTok(url) : await fromWebsite(url))
  } catch (e) {
    const msg = e instanceof UserError ? e.message : 'Die Seite konnte nicht geladen werden. Versuch es später nochmal.'
    return json({ error: msg }, 422)
  }
}

// ---------- Anmeldung ----------

/** Nur angemeldete Konten dürfen importieren. Supabase prüft das Token, wir brauchen keinen geheimen Schlüssel. */
async function checkLogin(request: Request): Promise<Response | null> {
  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    // Ohne Konten läuft die App rein lokal (Entwicklung). Online (Vercel) bleibt der Import dann gesperrt.
    return process.env.VERCEL ? json({ error: 'Der Import ist noch nicht eingerichtet.' }, 503) : null
  }
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
  if (!token) return json({ error: 'Bitte melde dich an, um Rezepte zu importieren.' }, 401)
  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: key, authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
    })
    if (res.status === 401 || res.status === 403) return json({ error: 'Bitte melde dich neu an.' }, 401)
    if (!res.ok) throw new Error(String(res.status))
  } catch {
    return json({ error: 'Die Anmeldung konnte gerade nicht geprüft werden. Versuch es später nochmal.' }, 502)
  }
  return null
}

// ---------- Rezeptseiten ----------

async function fromWebsite(url: URL) {
  const { res, url: finalUrl } = await safeFetch(url)
  if (!res.ok) throw new UserError(`Die Seite hat den Zugriff abgelehnt (Fehler ${res.status}). Kopiere den Rezepttext und nutze „Text einfügen“.`)
  if (!(res.headers.get('content-type') ?? '').includes('html')) throw new UserError('Unter diesem Link ist keine Webseite.')
  const html = await readText(res)
  const recipe = findRecipe(html)
  if (!recipe) throw new UserError('Auf dieser Seite haben wir kein Rezept gefunden. Kopiere den Rezepttext und nutze „Text einfügen“.')
  const keep = ['name', 'recipeYield', 'totalTime', 'prepTime', 'cookTime', 'recipeIngredient', 'recipeInstructions', 'image', 'nutrition']
  return {
    kind: 'recipe',
    source: finalUrl.href,
    recipe: Object.fromEntries(keep.filter((k) => k in recipe).map((k) => [k, recipe[k]])),
  }
}

/** Sucht in allen <script type="application/ld+json"> nach einem Objekt vom Typ „Recipe“ */
function findRecipe(html: string): Record<string, unknown> | null {
  const re = /<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi
  for (const m of html.matchAll(re)) {
    const text = m[1].trim()
    let data: unknown
    try {
      data = JSON.parse(text)
    } catch {
      // Manche Seiten haben Zeilenumbrüche in Texten, das ist streng genommen kein gültiges JSON
      try { data = JSON.parse(text.replace(/[\u0000-\u001f]+/g, ' ')) } catch { continue }
    }
    const found = search(data, 0)
    if (found) return found
  }
  return null
}

function search(node: unknown, depth: number): Record<string, unknown> | null {
  if (!node || typeof node !== 'object' || depth > 6) return null
  if (Array.isArray(node)) {
    for (const n of node) {
      const f = search(n, depth + 1)
      if (f) return f
    }
    return null
  }
  const o = node as Record<string, unknown>
  const types = Array.isArray(o['@type']) ? o['@type'] : [o['@type']]
  if (types.includes('Recipe')) return o
  for (const k of ['@graph', 'mainEntity', 'itemListElement']) {
    const f = search(o[k], depth + 1)
    if (f) return f
  }
  return null
}

// ---------- TikTok ----------

const isTikTok = (host: string) => host === 'tiktok.com' || host.endsWith('.tiktok.com')

interface TikTokItem { desc?: string; author?: { nickname?: string }; video?: { cover?: string } }

/** Die Videobeschreibung steht in den Seitendaten der Videoseite (Kurzlinks werden dabei aufgelöst) */
async function fromTikTok(url: URL) {
  const { res, url: finalUrl } = await safeFetch(url)
  if (!res.ok) throw new UserError('TikTok hat den Zugriff abgelehnt. Kopiere die Beschreibung und nutze „Text einfügen“.')
  const html = await readText(res)
  const block = html.match(/<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/)?.[1]
  let detail: { statusCode?: number; itemInfo?: { itemStruct?: TikTokItem } } | undefined
  try {
    detail = block ? JSON.parse(block).__DEFAULT_SCOPE__?.['webapp.video-detail'] : undefined
  } catch {
    detail = undefined
  }
  const item = detail?.itemInfo?.itemStruct
  if (!item?.desc?.trim()) {
    throw new UserError(detail?.statusCode
      ? 'Dieses Video gibt es nicht mehr oder es ist privat.'
      : 'Zu diesem TikTok haben wir keine Beschreibung gefunden. Kopiere sie und nutze „Text einfügen“.')
  }
  return { kind: 'text', source: finalUrl.href, text: item.desc, author: item.author?.nickname, image: item.video?.cover }
}

// ---------- Sicheres Laden ----------

/** Interne Adressen (Heimnetz, Server-intern) sind tabu */
function isPrivate(ip: string): boolean {
  const v = ip.toLowerCase()
  if (v.includes(':')) {
    if (v.startsWith('::ffff:')) return isPrivate(v.slice(7))
    // ::1, ::ffff:… (hex), fc/fd (privat), fe80 (lokal), 64:ff9b/2002 (umgeleitetes IPv4)
    return v.startsWith('::') || /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || v.startsWith('64:ff9b') || v.startsWith('2002:')
  }
  const [a, b] = v.split('.').map(Number)
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127)
    || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19))
}

/** Lädt eine Adresse und folgt Weiterleitungen selbst, damit jede Station geprüft wird */
async function safeFetch(start: URL): Promise<{ res: Response; url: URL }> {
  let url = start
  for (let hop = 0; hop < 5; hop++) {
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new UserError('Nur Links mit http oder https gehen.')
    if ((url.port && url.port !== '80' && url.port !== '443') || url.username || url.password) {
      throw new UserError('Dieser Link wird nicht unterstützt.')
    }
    let addresses: { address: string }[]
    try {
      addresses = await lookup(url.hostname, { all: true })
    } catch {
      throw new UserError('Diese Seite gibt es nicht. Ist der Link richtig?')
    }
    if (!addresses.length || addresses.some((a) => isPrivate(a.address))) throw new UserError('Dieser Link wird nicht unterstützt.')

    const res = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        'user-agent': UA,
        accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'accept-language': 'de-DE,de;q=0.9,en;q=0.6',
      },
    })
    const location = res.headers.get('location')
    if (res.status >= 300 && res.status < 400 && location) {
      await res.body?.cancel()
      url = new URL(location, url)
      continue
    }
    return { res, url }
  }
  throw new UserError('Der Link leitet zu oft weiter.')
}

/** Liest höchstens MAX_BYTES, damit riesige Seiten den Server nicht lahmlegen */
async function readText(res: Response): Promise<string> {
  const reader = res.body?.getReader()
  if (!reader) return ''
  const chunks: BlobPart[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    chunks.push(value as BlobPart)
    if (size > MAX_BYTES) {
      await reader.cancel()
      break
    }
  }
  return new Blob(chunks).text()
}
