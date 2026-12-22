// Vercel-Funktion „Rechnung scannen“: POST /api/receipt
// Der Browser schickt ein Foto oder PDF einer Einkaufsrechnung, Claude liest die Positionen aus
// und gibt sie als JSON zurück. Gespeichert wird hier nichts: Die App zeigt erst eine Prüfliste.
//
// Schutz:
// - Der Claude-Schlüssel (ANTHROPIC_API_KEY) liegt nur als Umgebungsvariable bei Vercel.
// - Nur angemeldete Konten (Supabase), höchstens 20 Rechnungen pro Tag und Konto und
//   300 pro Tag insgesamt (Funktion claim_receipt_scan, supabase/rechnung.sql). Fehlt das, geht nichts.
// - Nur JPEG/PNG/WebP/PDF bis ca. 3 MB, die Dateiart wird an den ersten Bytes geprüft.
import Anthropic from '@anthropic-ai/sdk'

// Haiku: günstig (ca. 0,1–0,2 ct pro Bon) und für Kassenbons genau genug, die App zeigt ohnehin eine Prüfliste.
// Liest es zu schlecht, auf 'claude-sonnet-5-5' wechseln. Haiku hat keinen Server-Fallback bei Ablehnung.
const MODEL = 'claude-haiku-5-5'
const MAX_BASE64 = 4_000_000 // ≈ 3 MB Datei, Vercel nimmt höchstens 4,5 MB an
const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const
type MediaType = (typeof MEDIA_TYPES)[number]

const CATEGORY_KEYS = ['obst', 'gemuese', 'milch', 'kaese', 'fleisch', 'fisch', 'eier', 'brot', 'getraenke',
  'trocken', 'konserven', 'tiefkuehl', 'suesses', 'saucen', 'sonstiges'] as const
const UNITS = ['g', 'kg', 'ml', 'l', 'Stk'] as const

/** Fehler mit einer Meldung, die wir dem Nutzer zeigen können */
class UserError extends Error {
  constructor(message: string, readonly status = 422) { super(message) }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })

export async function POST(request: Request): Promise<Response> {
  try {
    const env = process.env
    const supabaseUrl = env.VITE_SUPABASE_URL
    const supabaseKey = env.VITE_SUPABASE_PUBLISHABLE_KEY
    if (!env.ANTHROPIC_API_KEY || !supabaseUrl || !supabaseKey) {
      throw new UserError('Rechnung scannen ist noch nicht eingerichtet.', 503)
    }
    const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
    if (!token) throw new UserError('Bitte melde dich an, um Rechnungen zu scannen.', 401)

    const { mediaType, data } = await readBody(request)
    await requirePremium(supabaseUrl, supabaseKey, token)
    await claimScan(supabaseUrl, supabaseKey, token)
    const receipt = await readReceipt(mediaType, data)
    return json({ receipt })
  } catch (e) {
    if (e instanceof UserError) return json({ error: e.message }, e.status)
    console.error('receipt', e instanceof Error ? e.message : e)
    return json({ error: 'Die Rechnung konnte gerade nicht gelesen werden. Versuch es später nochmal.' }, 502)
  }
}

// ---------- Eingabe prüfen ----------

async function readBody(request: Request): Promise<{ mediaType: MediaType; data: string }> {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BASE64 + 1000) throw tooBig()
  let body: { mediaType?: unknown; data?: unknown }
  try {
    body = await request.json()
  } catch {
    throw new UserError('Ungültige Anfrage.', 400)
  }
  const mediaType = MEDIA_TYPES.find((t) => t === body.mediaType)
  const data = typeof body.data === 'string' ? body.data : ''
  if (!mediaType || !data) throw new UserError('Bitte ein Foto (JPEG, PNG, WebP) oder ein PDF wählen.', 400)
  if (data.length > MAX_BASE64) throw tooBig()
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw new UserError('Die Datei ist beschädigt.', 400)
  if (!matchesType(mediaType, data)) throw new UserError('Die Datei passt nicht zu ihrem Dateityp.', 400)
  return { mediaType, data }
}

const tooBig = () => new UserError('Die Datei ist zu groß (höchstens ca. 3 MB).', 413)

/** Die ersten Bytes verraten die echte Dateiart */
function matchesType(type: MediaType, base64: string): boolean {
  const head = atob(base64.slice(0, 24))
  const bytes = Array.from(head, (c) => c.charCodeAt(0))
  const starts = (...b: number[]) => b.every((v, i) => bytes[i] === v)
  if (type === 'image/jpeg') return starts(0xff, 0xd8, 0xff)
  if (type === 'image/png') return starts(0x89, 0x50, 0x4e, 0x47)
  if (type === 'image/webp') return head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP'
  return head.startsWith('%PDF')
}

// ---------- Abo ----------

/** Ist das echte Abo eingeschaltet, brauchen die KI-Funktionen ein bezahltes Premium */
async function requirePremium(url: string, key: string, token: string) {
  if (process.env.VITE_STRIPE_ENABLED !== '1') return
  const res = await fetch(`${url}/rest/v1/subscriptions?select=plan,status`, {
    headers: { apikey: key, authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
  })
  if (res.status === 401) throw new UserError('Bitte melde dich neu an.', 401)
  if (!res.ok) throw new UserError('Das Abo ist noch nicht eingerichtet.', 503)
  const [row] = (await res.json()) as { plan?: string; status?: string }[]
  if (row?.plan !== 'premium' || !['active', 'trialing', 'past_due'].includes(row.status ?? '')) {
    throw new UserError('Diese Funktion gibt es mit FridgeIQ Premium.', 403)
  }
}

// ---------- Tageslimit (Supabase) ----------

/** Meldet den Scan an und prüft das Limit. Läuft mit dem Login des Nutzers, ohne geheimen Schlüssel. */
async function claimScan(url: string, key: string, token: string) {
  const res = await fetch(`${url}/rest/v1/rpc/claim_receipt_scan`, {
    method: 'POST',
    headers: { apikey: key, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(8000),
  })
  if (res.status === 401 || res.status === 403) throw new UserError('Bitte melde dich neu an.', 401)
  if (res.status === 404) throw new UserError('Rechnung scannen ist noch nicht eingerichtet.', 503)
  if (!res.ok) throw new Error(`Limit-Prüfung fehlgeschlagen (${res.status})`)
  const result = (await res.json()) as { ok?: boolean; reason?: string }
  if (result.ok) return
  if (result.reason === 'anonymous') throw new UserError('Bitte erstelle zuerst ein Konto (Einstellungen).', 403)
  if (result.reason === 'user') throw new UserError('Du hast heute schon 20 Rechnungen gescannt. Morgen geht es weiter.', 429)
  throw new UserError('Heute werden gerade zu viele Rechnungen gescannt. Versuch es morgen nochmal.', 429)
}

// ---------- Claude ----------

const SYSTEM = `Du liest Kassenbons und Online-Rechnungen von Supermärkten (meist Österreich oder Deutschland) für eine App, die den Lebensmittelvorrat verwaltet.
Gib jede gekaufte Position genau einmal zurück, in der Reihenfolge auf dem Beleg.
- name: verständlicher deutscher Produktname ohne Kürzel und ohne Marke, z. B. „HÄHNCH.BRUSTFIL.“ → „Hähnchenbrustfilet“, „BIO VOLLM.3,5%“ → „Vollmilch“, „SPAR EISTEE PFIRS.“ → „Eistee Pfirsich“.
- brand: Marke oder Eigenmarke, wenn sie auf dem Beleg steht, in normaler Schreibweise, z. B. „SPAR“ → „Spar“, „CLEVER“ → „Clever“, „JA!NAT.“ → „Ja! Natürlich“. Sonst null.
- raw: der Text genau so, wie er auf dem Beleg steht.
- quantity: Anzahl gekaufter Packungen oder Stück (z. B. „2 x 1,29“ → 2). Bei gewogener Ware 1.
- amount und unit: Inhalt einer Packung, wenn er auf dem Beleg steht oder eindeutig ist (z. B. 500 und „g“, 1 und „l“). Gewogene Ware: Gewicht in kg. Sonst null.
- price: bezahlter Gesamtbetrag der Position in Euro, Rabatte auf diese Position schon abgezogen. Unbekannt: null.
- category: passende Kategorie.
- food: true für Lebensmittel und Getränke. false für Pfand, Tragetaschen, Drogerie, Haushalt, Gutscheine, Rabatt- oder Summenzeilen.
Rabattzeilen nicht als eigene Position zurückgeben, sondern der Position abziehen, zu der sie gehören.
Erfinde nichts: Was nicht lesbar ist, bekommt null bzw. wird weggelassen. Ist das kein Einkaufsbeleg, setze isReceipt auf false und gib keine Positionen zurück.
date im Format JJJJ-MM-TT.`

const nullable = (type: string) => ({ anyOf: [{ type }, { type: 'null' }] })

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['isReceipt', 'store', 'date', 'total', 'items'],
  properties: {
    isReceipt: { type: 'boolean' },
    store: nullable('string'),
    date: nullable('string'),
    total: nullable('number'),
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'brand', 'raw', 'quantity', 'amount', 'unit', 'price', 'category', 'food'],
        properties: {
          name: { type: 'string' },
          brand: nullable('string'),
          raw: { type: 'string' },
          quantity: { type: 'number' },
          amount: nullable('number'),
          unit: { anyOf: [{ type: 'string', enum: [...UNITS] }, { type: 'null' }] },
          price: nullable('number'),
          category: { type: 'string', enum: [...CATEGORY_KEYS] },
          food: { type: 'boolean' },
        },
      },
    },
  },
}

async function readReceipt(mediaType: MediaType, data: string) {
  // maxRetries 1 und 90 s, damit die Funktion nicht länger als erlaubt läuft (vercel.json)
  const client = new Anthropic({ maxRetries: 1, timeout: 90_000 })
  const file = mediaType === 'application/pdf'
    ? { type: 'document' as const, source: { type: 'base64' as const, media_type: mediaType, data } }
    : { type: 'image' as const, source: { type: 'base64' as const, media_type: mediaType, data } }

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    system: SYSTEM,
    messages: [{ role: 'user', content: [file, { type: 'text', text: 'Lies diesen Beleg aus.' }] }],
  })

  if (response.stop_reason === 'refusal') throw new UserError('Diese Datei kann nicht gelesen werden.')
  if (response.stop_reason === 'max_tokens') throw new UserError('Die Rechnung ist zu lang. Fotografiere sie in Teilen.')
  const text = response.content.find((b) => b.type === 'text')?.text
  if (!text) throw new Error('Keine Antwort')
  return clean(JSON.parse(text))
}

// ---------- Antwort säubern (nie blind übernehmen) ----------

const str = (v: unknown, max = 80) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const num = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? Math.round(v * 1000) / 1000 : null

function clean(raw: Record<string, unknown>) {
  const items = Array.isArray(raw.items) ? raw.items.slice(0, 150) : []
  const date = str(raw.date, 10)
  return {
    isReceipt: raw.isReceipt === true,
    store: str(raw.store, 60) || null,
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    total: num(raw.total, 0, 100_000),
    items: items.flatMap((i: Record<string, unknown>) => {
      const name = str(i.name)
      if (!name) return []
      return [{
        name,
        brand: str(i.brand, 40) || null,
        raw: str(i.raw, 120),
        quantity: num(i.quantity, 0.001, 1000) ?? 1,
        amount: num(i.amount, 0.001, 100_000),
        unit: UNITS.find((u) => u === i.unit) ?? null,
        price: num(i.price, -1000, 100_000),
        category: CATEGORY_KEYS.find((c) => c === i.category) ?? 'sonstiges',
        food: i.food !== false,
      }]
    }),
  }
}
