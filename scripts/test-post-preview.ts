// Test der Link-Vorschau (api/post.ts): node scripts/test-post-preview.ts
import assert from 'node:assert/strict'
import { GET } from '../api/post.ts'

const ID = '123e4567-e89b-42d3-a456-426614174000'
const SHELL = `<!doctype html><html><head><meta name="description" content="alt" /><title>FridgeIQ</title></head><body></body></html>`
process.env.VITE_SUPABASE_URL = 'https://x.supabase.co'
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'pk'

let row: unknown = null
let postFails = false
globalThis.fetch = (async (input: string | URL | Request) => {
  const u = String(input)
  if (u.endsWith('/index.html')) return new Response(SHELL)
  if (u.includes('/rest/v1/community_posts')) {
    if (postFails || (u.includes('kind') && postFails)) return new Response('', { status: 400 })
    return new Response(JSON.stringify(row ? [row] : []))
  }
  return new Response('', { status: 404 })
}) as typeof fetch

const call = (id: string) => GET(new Request(`https://app.test/api/post?id=${id}`, { headers: { host: 'app.test' } }))

// Video-Beitrag: Titel, Beschreibung, Logo als Bild
row = { kind: 'video', title: 'Pasta "Pomodoro" <b>', description: 'Schnell & lecker', image_path: null, author: { username: 'justus' } }
let t = await (await call(ID)).text()
assert.match(t, /<title>Pasta &quot;Pomodoro&quot; &lt;b&gt; · FridgeIQ<\/title>/)
assert.match(t, /og:description" content="Kochvideo von @justus – Schnell &amp; lecker"/)
assert.match(t, /og:image" content="https:\/\/app\.test\/icons\/icon-512-v2\.png"/)
assert.match(t, /og:url" content="https:\/\/app\.test\/community\/beitrag\//)
assert.equal(t.includes('content="alt"'), false)
assert.equal(t.includes('<b>'), false) // nichts Ungemaskiertes

// Video mit Standbild: das Standbild als Bild
row = { kind: 'video', title: 'Suppe', description: '', image_path: null, thumb_path: 'u1/t.jpg', author: { username: 'a' } }
t = await (await call(ID)).text()
assert.match(t, /og:image" content="https:\/\/x\.supabase\.co\/storage\/v1\/object\/public\/community-images\/u1\/t\.jpg"/)
assert.match(t, /twitter:card" content="summary"/)

// Foto-Beitrag: Foto als Bild, große Karte
row = { kind: 'text', title: '', description: 'Mein Wochenvorrat', image_path: 'u1/a b.jpg', author: [{ username: 'marlene' }] }
t = await (await call(ID)).text()
assert.match(t, /<title>Beitrag von @marlene · FridgeIQ<\/title>/)
assert.match(t, /og:image" content="https:\/\/x\.supabase\.co\/storage\/v1\/object\/public\/community-images\/u1\/a%20b\.jpg"/)
assert.match(t, /summary_large_image/)

// Text-Beitrag ohne Foto: Logo, kleine Karte
row = { kind: 'text', title: '', description: 'Hallo', image_path: null, author: null }
t = await (await call(ID)).text()
assert.match(t, /Beitrag von @der Community|Beitrag von der Community/)
assert.match(t, /twitter:card" content="summary"/)

// „$&“ im Titel darf nichts kaputt machen
row = { kind: 'video', title: 'Kosten $& $1', description: '', image_path: null, author: { username: 'a' } }
t = await (await call(ID)).text()
assert.match(t, /<title>Kosten \$&amp; \$1 · FridgeIQ<\/title>/)

// Unbekannter Beitrag, ungültige ID, Datenbankfehler: normale App ohne Vorschau
row = null
for (const id of [ID, 'nicht-gueltig', "1' or 1=1"]) {
  t = await (await call(id)).text()
  assert.equal(t, SHELL)
}
row = { title: 'x', description: '', author: null }
postFails = true
assert.equal(await (await call(ID)).text(), SHELL)

// Fremde Host-Kopfzeile wird abgelehnt
const bad = await GET(new Request(`https://app.test/api/post?id=${ID}`, { headers: { 'x-forwarded-host': 'evil.com/x' } }))
assert.equal(bad.status, 400)

console.log('Link-Vorschau: alle Tests ok')
