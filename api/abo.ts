// Vercel-Funktion „Abo“ (Stripe, nur Testmodus): POST /api/abo
// Zwei Arten von Aufrufen:
// 1. Aus der App (mit Login): { action: 'checkout' | 'portal' | 'sync' | 'cancel' }
// 2. Von Stripe (Webhook, mit Kopfzeile stripe-signature): etwas am Abo hat sich geändert
// Der Stand wird immer frisch bei Stripe abgefragt und in die Tabelle subscriptions geschrieben
// (supabase/abo.sql). Doppelte oder verspätete Meldungen schaden deshalb nicht.
//
// Geheime Werte nur als Umgebungsvariablen bei Vercel: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET,
// SUPABASE_SECRET_KEY. Eingeschaltet wird alles mit VITE_STRIPE_ENABLED=1.
import Stripe from 'stripe'

/** Einstellungen der Stripe-Verwaltungsseite (in der Sandbox angelegt, nicht geheim) */
const PORTAL_CONFIG = 'bpc_1UpSnhI5UDDdG1QmMhPt3eDp'
const ACTIVE = ['active', 'trialing', 'past_due']
const EVENTS = [
  'checkout.session.completed', 'customer.subscription.created', 'customer.subscription.updated',
  'customer.subscription.deleted', 'invoice.paid', 'invoice.payment_failed',
]

class UserError extends Error {
  status: number
  constructor(message: string, status = 422) {
    super(message)
    this.status = status
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })

interface Row { user_id: string; customer_id: string }

export async function POST(request: Request): Promise<Response> {
  try {
    const env = process.env
    // Schulprojekt: ausschließlich Testschlüssel, damit nie echtes Geld fließen kann
    if (env.VITE_STRIPE_ENABLED !== '1' || !/^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY ?? '')
      || !env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_PUBLISHABLE_KEY || !env.SUPABASE_SECRET_KEY) {
      throw new UserError('Das Abo ist noch nicht eingerichtet.', 503)
    }
    const stripe = new Stripe(env.STRIPE_SECRET_KEY!, { httpClient: Stripe.createFetchHttpClient() })
    const signature = request.headers.get('stripe-signature')
    if (signature !== null) return await webhook(stripe, request, signature)
    return await appAction(stripe, request)
  } catch (e) {
    if (e instanceof UserError) return json({ error: e.message }, e.status)
    console.error('abo', e instanceof Error ? e.message : e)
    return json({ error: 'Das hat gerade nicht geklappt. Versuch es später nochmal.' }, 502)
  }
}

// ---------- Aufrufe aus der App ----------

async function appAction(stripe: Stripe, request: Request): Promise<Response> {
  const user = await signedInUser(request)
  const body = (await request.json().catch(() => null)) as { action?: unknown; plan?: unknown; period?: unknown } | null
  const origin = new URL(request.url).origin
  let row = await findRow('user_id', user.id)
  const portal = async (customer: string) => {
    const session = await stripe.billingPortal.sessions.create({
      customer, return_url: `${origin}/abo`, configuration: PORTAL_CONFIG,
    })
    return json({ url: session.url })
  }

  if (body?.action === 'sync') {
    if (row) await syncCustomer(stripe, row)
    return json({ ok: true })
  }
  if (body?.action === 'portal') {
    if (!row) throw new UserError('Du hast noch kein Abo.', 404)
    return portal(row.customer_id)
  }
  // Vor dem Löschen des Kontos: Kunde bei Stripe löschen, das beendet auch alle Abos
  if (body?.action === 'cancel') {
    if (row) {
      await stripe.customers.del(row.customer_id).catch((e) => {
        if (e?.code !== 'resource_missing') throw e
      })
      await db(`subscriptions?user_id=eq.${user.id}`, { method: 'DELETE' })
    }
    return json({ ok: true })
  }
  if (body?.action !== 'checkout') throw new UserError('Ungültige Anfrage.', 400)

  const plan = ['basis', 'premium'].find((p) => p === body.plan)
  const period = ['monat', 'jahr'].find((p) => p === body.period)
  if (!plan || !period) throw new UserError('Ungültige Anfrage.', 400)

  if (!row) {
    // Gleicher Schlüssel bei Wiederholung: Stripe legt den Kunden nur einmal an
    const customer = await stripe.customers.create(
      { email: user.email, metadata: { user_id: user.id } },
      { idempotencyKey: `fridgeiq-customer-${user.id}` },
    )
    row = { user_id: user.id, customer_id: customer.id }
    await db('subscriptions?on_conflict=user_id', {
      method: 'POST', body: JSON.stringify(row), headers: { prefer: 'resolution=merge-duplicates' },
    })
  }
  // Schon ein laufendes Abo: kein zweites anlegen, sondern zur Verwaltung
  if (await syncCustomer(stripe, row)) return portal(row.customer_id)

  // Alte, noch offene Bezahlseiten schließen, damit nicht zwei Abos entstehen können
  const open = await stripe.checkout.sessions.list({ customer: row.customer_id, status: 'open', limit: 10 })
  await Promise.all(open.data.map((s) => stripe.checkout.sessions.expire(s.id)))

  const prices = await stripe.prices.list({ lookup_keys: [`fridgeiq_${plan}_${period}`], active: true })
  if (!prices.data[0]) throw new UserError('Dieses Abo ist bei Stripe noch nicht angelegt.', 503)
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: row.customer_id,
    client_reference_id: user.id,
    line_items: [{ price: prices.data[0].id, quantity: 1 }],
    subscription_data: { metadata: { user_id: user.id } },
    success_url: `${origin}/abo?checkout=ok`,
    cancel_url: `${origin}/abo?checkout=abbruch`,
    locale: 'de',
  })
  return json({ url: session.url })
}

/** Wer ruft an? Nur echte Konten mit E-Mail. */
async function signedInUser(request: Request): Promise<{ id: string; email: string }> {
  const authorization = request.headers.get('authorization') ?? ''
  if (!/^Bearer .+$/.test(authorization)) throw new UserError('Bitte melde dich an.', 401)
  const res = await fetch(`${process.env.VITE_SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY!, authorization },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new UserError('Bitte melde dich neu an.', 401)
  const user = (await res.json()) as { id?: string; email?: string; is_anonymous?: boolean }
  if (!user.id || !user.email || user.is_anonymous) throw new UserError('Bitte erstelle zuerst ein Konto.', 403)
  return { id: user.id, email: user.email }
}

// ---------- Webhook ----------

async function webhook(stripe: Stripe, request: Request, signature: string): Promise<Response> {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret) throw new UserError('Webhook ist noch nicht eingerichtet.', 503)
  const body = await request.text() // Signatur gilt für den unveränderten Text
  let event: Stripe.Event
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, secret)
  } catch {
    throw new UserError('Ungültige Signatur.', 400)
  }
  if (EVENTS.includes(event.type)) {
    const { customer } = event.data.object as { customer?: string | { id: string } | null }
    const id = typeof customer === 'string' ? customer : customer?.id
    const row = id && /^cus_\w+$/.test(id) ? await findRow('customer_id', id) : null
    // Unbekannte Kunden gehören nicht zu uns. Fehler beim Abgleich → 502, Stripe versucht es nochmal.
    if (row) await syncCustomer(stripe, row)
  }
  return json({ received: true })
}

// ---------- Abgleich Stripe → Datenbank ----------

/** Aktuellen Stand bei Stripe holen und speichern. Ergebnis: läuft gerade ein Abo? */
async function syncCustomer(stripe: Stripe, row: Row): Promise<boolean> {
  const { data } = await stripe.subscriptions.list({ customer: row.customer_id, status: 'all', limit: 10 })
  const sub = data.find((s) => ACTIVE.includes(s.status)) ?? data[0]
  const item = sub?.items.data[0]
  const [, plan, period] = item?.price.lookup_key?.match(/^fridgeiq_(basis|premium)_(monat|jahr)$/) ?? []
  await db(`subscriptions?user_id=eq.${row.user_id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      subscription_id: sub?.id ?? null,
      plan: plan ?? null,
      period: period ?? null,
      status: sub?.status ?? null,
      current_period_end: item?.current_period_end ? new Date(item.current_period_end * 1000).toISOString() : null,
      cancel_at_period_end: !!(sub?.cancel_at_period_end || sub?.cancel_at),
      updated_at: new Date().toISOString(),
    }),
  })
  return !!sub && ACTIVE.includes(sub.status)
}

/** Datenbank mit dem geheimen Schlüssel (nur hier auf dem Server) */
async function db(path: string, init: RequestInit = {}): Promise<Response> {
  const key = process.env.SUPABASE_SECRET_KEY!
  const res = await fetch(`${process.env.VITE_SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key,
      // Alte Schlüssel (service_role, beginnen mit „eyJ“) brauchen zusätzlich Authorization
      ...(key.startsWith('eyJ') ? { authorization: `Bearer ${key}` } : {}),
      'content-type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    },
    signal: AbortSignal.timeout(8000),
  })
  if (res.status === 404) throw new UserError('Das Abo ist noch nicht eingerichtet (supabase/abo.sql).', 503)
  if (!res.ok) throw new Error(`Datenbank ${res.status}`)
  return res
}

async function findRow(column: 'user_id' | 'customer_id', value: string): Promise<Row | null> {
  const res = await db(`subscriptions?select=user_id,customer_id&${column}=eq.${encodeURIComponent(value)}`)
  return ((await res.json()) as Row[])[0] ?? null
}
