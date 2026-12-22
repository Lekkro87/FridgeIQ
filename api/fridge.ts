// Vercel-Funktion „Kühlschrankfoto“: POST /api/fridge
// Der Browser schickt ein Foto vom (offenen) Kühlschrank oder Vorratsschrank, Claude erkennt die
// sichtbaren Lebensmittel und gibt sie als JSON zurück. Gespeichert wird hier nichts: Die App zeigt
// erst eine Prüfliste. Aufbau wie api/receipt.ts (bewusst ohne gemeinsame Datei, damit Vercel
// jede Funktion einzeln bündelt).
//
// Schutz:
// - Der Claude-Schlüssel (ANTHROPIC_API_KEY) liegt nur als Umgebungsvariable bei Vercel.
// - Nur angemeldete Konten (Supabase), höchstens 10 Fotos pro Tag und Konto und 150 pro Tag
//   insgesamt (Funktion claim_fridge_scan, supabase/kuehlschrank-foto.sql). Fehlt das, geht nichts.
// - Nur JPEG/PNG/WebP bis ca. 3 MB, die Dateiart wird an den ersten Bytes geprüft.
import Anthropic from '@anthropic-ai/sdk'

// Ein Foto vom Kühlschrank ist schwerer zu lesen als ein Bon: Sonnet erkennt Packungen deutlich besser.
// Zu teuer? Auf 'claude-haiku-5-5' wechseln (schlechtere Erkennung).
const MODEL = 'claude-sonnet-5-5'
const MAX_BASE64 = 4_000_000 // ≈ 3 MB Datei, Vercel nimmt höchstens 4,5 MB an
const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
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
      throw new UserError('Das Kühlschrankfoto ist noch nicht eingerichtet.', 503)
    }
    const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
    if (!token) throw new UserError('Bitte melde dich an, um ein Kühlschrankfoto zu nutzen.', 401)

    const { mediaType, data } = await readBody(request)
    await requirePremium(supabaseUrl, supabaseKey, token)
    await claimScan(supabaseUrl, supabaseKey, token)
    const receipt = await readFridge(mediaType, data)
    return json({ receipt })
  } catch (e) {
    if (e instanceof UserError) return json({ error: e.message }, e.status)
    console.error('fridge', e instanceof Error ? e.message : e)
    return json({ error: 'Das Foto konnte gerade nicht gelesen werden. Versuch es später nochmal.' }, 502)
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
  if (!mediaType || !data) throw new UserError('Bitte ein Foto (JPEG, PNG, WebP) wählen.', 400)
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
  return head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP'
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

/** Meldet das Foto an und prüft das Limit. Läuft mit dem Login des Nutzers, ohne geheimen Schlüssel. */
async function claimScan(url: string, key: string, token: string) {
  const res = await fetch(`${url}/rest/v1/rpc/claim_fridge_scan`, {
    method: 'POST',
    headers: { apikey: key, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(8000),
  })
  if (res.status === 401 || res.status === 403) throw new UserError('Bitte melde dich neu an.', 401)
  if (res.status === 404) throw new UserError('Das Kühlschrankfoto ist noch nicht eingerichtet.', 503)
  if (!res.ok) throw new Error(`Limit-Prüfung fehlgeschlagen (${res.status})`)
  const result = (await res.json()) as { ok?: boolean; reason?: string }
  if (result.ok) return
  if (result.reason === 'anonymous') throw new UserError('Bitte erstelle zuerst ein Konto (Einstellungen).', 403)
  if (result.reason === 'user') throw new UserError('Du hast heute schon 10 Fotos ausgewertet. Morgen geht es weiter.', 429)
  throw new UserError('Heute werden gerade zu viele Fotos ausgewertet. Versuch es morgen nochmal.', 429)
}

// ---------- Claude ----------

const SYSTEM = `Du siehst ein Foto von einem Kühlschrank, Vorratsschrank oder Einkauf auf dem Tisch. Du erstellst für eine App, die den Lebensmittelvorrat verwaltet, eine Liste der sichtbaren Lebensmittel und Getränke.
Gib jedes Produkt genau einmal zurück (mehrere gleiche Packungen als quantity).
- name: verständlicher deutscher Produktname, z. B. „Vollmilch“, „Joghurt Natur“, „Tomaten“, „Hähnchenbrustfilet“. Ohne Marke.
- brand: Marke nur, wenn sie auf der Packung gut lesbar ist. Sonst null.
- quantity: Anzahl gleicher Packungen oder Stück, die du siehst (z. B. 6 Eier einzeln gelegt → 6 Stk, 2 Milchpackungen → 2).
- amount und unit: Inhalt einer Packung nur, wenn er auf der Packung lesbar ist (z. B. 1 und „l“). Sonst null.
- category: passende Kategorie.
Erfinde nichts. Nimm nur Dinge auf, die du sicher als Lebensmittel erkennst. Verdeckte, unscharfe oder nicht erkennbare Packungen weglassen. Keine Behälter ohne erkennbaren Inhalt, kein Geschirr, keine Reinigungsmittel, keine Medikamente.
Ist auf dem Foto kein Kühlschrank, Schrank oder Essen zu sehen, setze isFridge auf false und gib keine Produkte zurück.`

const nullable = (type: string) => ({ anyOf: [{ type }, { type: 'null' }] })

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['isFridge', 'items'],
  properties: {
    isFridge: { type: 'boolean' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'brand', 'quantity', 'amount', 'unit', 'category'],
        properties: {
          name: { type: 'string' },
          brand: nullable('string'),
          quantity: { type: 'number' },
          amount: nullable('number'),
          unit: { anyOf: [{ type: 'string', enum: [...UNITS] }, { type: 'null' }] },
          category: { type: 'string', enum: [...CATEGORY_KEYS] },
        },
      },
    },
  },
}

async function readFridge(mediaType: MediaType, data: string) {
  // maxRetries 1 und 90 s, damit die Funktion nicht länger als erlaubt läuft (vercel.json)
  const client = new Anthropic({ maxRetries: 1, timeout: 90_000 })
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 8000,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    system: SYSTEM,
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: mediaType, data } },
        { type: 'text', text: 'Welche Lebensmittel siehst du?' },
      ],
    }],
  })

  if (response.stop_reason === 'refusal') throw new UserError('Dieses Foto kann nicht gelesen werden.')
  if (response.stop_reason === 'max_tokens') throw new UserError('Auf dem Foto ist zu viel zu sehen. Fotografiere ein Fach nach dem anderen.')
  const text = response.content.find((b) => b.type === 'text')?.text
  if (!text) throw new Error('Keine Antwort')
  return clean(JSON.parse(text))
}

// ---------- Antwort säubern (nie blind übernehmen) ----------

const str = (v: unknown, max = 80) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const num = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? Math.round(v * 1000) / 1000 : null

/** Gleiche Form wie ein ausgelesener Beleg (ScannedReceipt), damit die App die Prüfliste wiederverwendet */
function clean(raw: Record<string, unknown>) {
  const items = Array.isArray(raw.items) ? raw.items.slice(0, 80) : []
  return {
    isReceipt: raw.isFridge === true,
    store: null,
    date: null,
    total: null,
    items: items.flatMap((i: Record<string, unknown>) => {
      const name = str(i.name)
      if (!name) return []
      return [{
        name,
        brand: str(i.brand, 40) || null,
        raw: '',
        quantity: num(i.quantity, 0.001, 1000) ?? 1,
        amount: num(i.amount, 0.001, 100_000),
        unit: UNITS.find((u) => u === i.unit) ?? null,
        price: null,
        category: CATEGORY_KEYS.find((c) => c === i.category) ?? 'sonstiges',
        food: true,
      }]
    }),
  }
}
