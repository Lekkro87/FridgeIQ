// Test der Abo-Funktion (api/abo.ts) mit nachgestelltem Stripe und Supabase: node scripts/test-abo.ts
import assert from 'node:assert/strict'
import Stripe from 'stripe'
import { POST } from '../api/abo.ts'
import { POST as recipePost } from '../api/recipe.ts'

Object.assign(process.env, {
  VITE_STRIPE_ENABLED: '1', STRIPE_SECRET_KEY: 'sk_test_nur_fuer_tests', STRIPE_WEBHOOK_SECRET: 'whsec_test',
  VITE_SUPABASE_URL: 'https://db.test', VITE_SUPABASE_PUBLISHABLE_KEY: 'public', SUPABASE_SECRET_KEY: 'sb_secret_test',
  ANTHROPIC_API_KEY: 'test',
})

// ---------- Nachgestellte Dienste ----------

let rows: Record<string, unknown>[] = []
let subs: unknown[] = []
let calls: string[] = []
const sub = (lookup: string, status: string) => ({
  id: 'sub_1', status, cancel_at_period_end: false,
  items: { data: [{ current_period_end: 1800000000, price: { lookup_key: lookup } }] },
})
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

globalThis.fetch = (async (input: string | URL, init: RequestInit = {}) => {
  const url = new URL(String(input))
  const method = init.method ?? 'GET'
  const headers = new Headers(init.headers)
  calls.push(`${method} ${url.host}${url.pathname}`)
  if (url.host === 'db.test') {
    if (url.pathname === '/auth/v1/user') {
      return headers.get('authorization') === 'Bearer gut' ? reply({ id: 'u1', email: 'a@b.test' }) : reply({}, 401)
    }
    // Lesen mit dem Login des Nutzers (Premium-Prüfung der KI-Funktionen)
    if (headers.get('apikey') === 'public') return reply(rows)
    assert.equal(headers.get('apikey'), 'sb_secret_test')
    const match = (r: Record<string, unknown>) =>
      [...url.searchParams].every(([k, v]) => !v.startsWith('eq.') || r[k] === v.slice(3))
    if (method === 'GET') return reply(rows.filter(match))
    if (method === 'POST') rows.push(JSON.parse(String(init.body)))
    if (method === 'PATCH') rows.filter(match).forEach((r) => Object.assign(r, JSON.parse(String(init.body))))
    if (method === 'DELETE') rows = rows.filter((r) => !match(r))
    return reply([])
  }
  const path = url.pathname
  if (path === '/v1/customers' && method === 'POST') return reply({ id: 'cus_1' })
  if (path === '/v1/customers/cus_1') return reply({ id: 'cus_1', deleted: true })
  if (path === '/v1/subscriptions') return reply({ data: subs })
  if (path === '/v1/checkout/sessions') return method === 'GET' ? reply({ data: [] }) : reply({ url: 'https://checkout.test' })
  if (path === '/v1/prices') return reply({ data: [{ id: 'price_1' }] })
  if (path === '/v1/billing_portal/sessions') return reply({ url: 'https://portal.test' })
  throw new Error(`Unerwarteter Aufruf ${method} ${url}`)
}) as typeof fetch

const app = async (body: object, token = 'gut') => {
  const res = await POST(new Request('https://app.test/api/abo', {
    method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body),
  }))
  return { status: res.status, data: (await res.json()) as { url?: string; error?: string } }
}

const stripe = new Stripe('sk_test_nur_fuer_tests')
const hook = async (type: string, customer = 'cus_1', secret = 'whsec_test') => {
  const payload = JSON.stringify({ id: 'evt_1', type, data: { object: { customer } } })
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret })
  return (await POST(new Request('https://app.test/api/abo', {
    method: 'POST', headers: { 'stripe-signature': signature }, body: payload,
  }))).status
}

// ---------- Tests ----------

assert.equal((await app({ action: 'checkout', plan: 'premium', period: 'monat' }, 'falsch')).status, 401)
assert.equal((await app({ action: 'checkout', plan: 'gratis', period: 'monat' })).status, 400)

assert.deepEqual(await app({ action: 'checkout', plan: 'premium', period: 'monat' }), { status: 200, data: { url: 'https://checkout.test' } })
assert.equal(rows.length, 1)
assert.equal(rows[0].customer_id, 'cus_1')

// Falsche Signatur ändert nichts
subs = [sub('fridgeiq_premium_monat', 'active')]
assert.equal(await hook('customer.subscription.created', 'cus_1', 'whsec_falsch'), 400)
assert.equal(rows[0].plan, null)

// Zahlung bestätigt, doppelte Meldung schadet nicht
assert.equal(await hook('checkout.session.completed'), 200)
assert.equal(await hook('checkout.session.completed'), 200)
assert.equal(rows.length, 1)
assert.equal(rows[0].plan, 'premium')
assert.equal(rows[0].period, 'monat')
assert.equal(rows[0].status, 'active')

// Läuft schon ein Abo: kein zweites, sondern Verwaltung
calls = []
assert.equal((await app({ action: 'checkout', plan: 'basis', period: 'jahr' })).data.url, 'https://portal.test')
assert.ok(!calls.includes('POST api.stripe.com/v1/checkout/sessions'))

// Verspätete alte Meldung nach der Kündigung: es zählt der Stand bei Stripe
subs = [sub('fridgeiq_premium_monat', 'canceled')]
assert.equal(await hook('customer.subscription.deleted'), 200)
assert.equal(await hook('customer.subscription.created'), 200)
assert.equal(rows[0].status, 'canceled')

// Unbekannter Preis schaltet nichts frei, fremde Kunden werden ignoriert
subs = [sub('anderes', 'active')]
assert.equal((await app({ action: 'sync' })).status, 200)
assert.equal(rows[0].plan, null)
assert.equal(await hook('invoice.paid', 'cus_fremd'), 200)

// KI-Funktion ohne Premium gesperrt
rows[0].plan = 'basis'
rows[0].status = 'active'
const ki = await recipePost(new Request('https://app.test/api/recipe', {
  method: 'POST', headers: { authorization: 'Bearer gut' }, body: JSON.stringify({ items: [] }),
}))
assert.equal(ki.status, 403)

// Konto löschen beendet das Abo
assert.equal((await app({ action: 'cancel' })).status, 200)
assert.equal(rows.length, 0)

// Echte (Live-)Schlüssel werden abgelehnt
process.env.STRIPE_SECRET_KEY = 'sk_live_x'
assert.equal((await app({ action: 'sync' })).status, 503)

console.log('Abo: alle Tests bestanden')
