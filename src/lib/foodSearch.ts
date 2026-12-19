import { FRESH_FOODS, FRESH_LIQUIDS, FRESH_NUTRITION, FRESH_PIECES } from '../data/freshFoods'
import { CATEGORIES } from '../data/categories'
import { db } from '../db/db'
import { foodFromEntry, parseQuantity } from './diary'
import { foodFromItem } from './pantryDiary'
import type { CachedProduct, Food, Item } from '../types'

// Lebensmittel fürs Kalorien-Tagebuch finden. Quellen:
// 0. Produkte aus dem Vorrat (dann kann die Menge dort abgezogen werden), 1. zuletzt gegessen (eigene Einträge), 2. frische Lebensmittel (USDA-Werte, fest in der App),
// 3. schon gescannte Produkte (Open Food Facts, lokal gespeichert), 4. Online-Suche bei Open Food Facts.
// Nur Lebensmittel mit Kalorienangabe kommen in Frage, sonst kann nichts berechnet werden.

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Frische Lebensmittel als Food */
export function freshFoods(): Food[] {
  return FRESH_FOODS.flatMap((f) => {
    const n = FRESH_NUTRITION[f.name]
    if (n?.kcal == null) return []
    return [{
      key: `frisch-${f.name}`, name: f.name, emoji: f.emoji, source: 'frisch' as const,
      base: FRESH_LIQUIDS.has(f.name) ? 'ml' as const : 'g' as const,
      per100: { kcal: n.kcal as number, protein: n.protein, carbs: n.carbs, fat: n.fat, sugar: n.sugar, fiber: n.fiber },
      piece: FRESH_PIECES[f.name],
    }]
  })
}

/** Gescanntes Produkt als Food (nur mit kcal-Angabe) */
export function foodFromProduct(p: CachedProduct): Food | undefined {
  const n = p.nutrition
  if (n?.kcal == null) return undefined
  const q = parseQuantity(p.quantity)
  return {
    key: `produkt-${p.barcode}`, name: p.name, brand: p.brand, imageUrl: p.imageUrl,
    emoji: CATEGORIES[p.category]?.emoji ?? '🛒', source: 'produkt', barcode: p.barcode,
    per100: { ...n, kcal: n.kcal }, base: q?.base ?? 'g',
    piece: q ? { label: 'Packung', grams: q.grams } : undefined,
  }
}

/** Produkt aus dem Vorrat; `food` fehlt, wenn es keine Nährwerte hat (dann von Hand eintragen) */
export interface StockChoice { item: Item; food?: Food }

async function toChoice(item: Item): Promise<StockChoice> {
  const pkg = item.barcode ? (await db.products.get(item.barcode))?.quantity : undefined
  return { item, food: foodFromItem(item, pkg) }
}

/** Aktive Produkte aus dem Vorrat, die noch etwas haben, was zuerst abläuft zuerst */
export async function searchStock(query: string): Promise<StockChoice[]> {
  const q = norm(query.trim())
  const items = (await db.items.where('status').equals('aktiv').sortBy('expiryDate'))
    .filter((i) => i.uid && i.quantity > 0 && (!q || norm(`${i.name} ${i.brand ?? ''}`).includes(q)))
  return Promise.all(items.map(toChoice))
}

/** Ein bestimmtes Produkt aus dem Vorrat (für „Essen eintragen“ in der Produktansicht) */
export async function stockChoice(uid: string): Promise<StockChoice | undefined> {
  const item = await db.items.where('uid').equals(uid).first()
  return item?.status === 'aktiv' ? toChoice(item) : undefined
}

/** Zuletzt gegessene Lebensmittel (ohne Doppelte), neueste zuerst */
export async function recentFoods(limit = 30): Promise<Food[]> {
  const entries = await db.diary.orderBy('id').reverse().limit(200).toArray()
  const seen = new Set<string>()
  const foods: Food[] = []
  for (const e of entries) {
    const f = foodFromEntry(e)
    if (seen.has(f.key)) continue
    seen.add(f.key)
    foods.push(f)
    if (foods.length >= limit) break
  }
  return foods
}

/** Suche ohne Internet: zuletzt gegessen, frische Lebensmittel, gescannte Produkte */
export async function searchLocal(query: string): Promise<Food[]> {
  const q = norm(query.trim())
  const match = (f: Food) => !q || norm(`${f.name} ${f.brand ?? ''}`).includes(q)
  const products = (await db.products.toArray()).map(foodFromProduct).filter((f): f is Food => !!f)
  const all = [...(await recentFoods()), ...freshFoods(), ...products]
  // Doppelte (gleicher Name und Marke) nur einmal
  const seen = new Set<string>()
  return all.filter((f) => {
    const id = `${norm(f.name)}|${norm(f.brand ?? '')}`
    if (!match(f) || seen.has(id)) return false
    seen.add(id)
    return true
  })
}

export type OnlineResult = { status: 'ok'; foods: Food[] } | { status: 'offline' } | { status: 'error' }

/**
 * Online-Suche in Open Food Facts (search.openfoodfacts.org, ohne Schlüssel, erlaubt Aufrufe aus dem Browser).
 * Nur Treffer mit Kalorienangabe pro 100 g/ml.
 */
export async function searchOnline(query: string, signal?: AbortSignal): Promise<OnlineResult> {
  const q = query.trim()
  if (q.length < 2) return { status: 'ok', foods: [] }
  if (!navigator.onLine) return { status: 'offline' }
  const fields = 'code,product_name,product_name_de,brands,nutriments,quantity,image_front_small_url,categories_tags'
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=40&langs=de&fields=${fields}`
  try {
    const res = await fetch(url, { signal })
    if (!res.ok) return { status: 'error' }
    const data = await res.json()
    const foods: Food[] = []
    for (const h of data.hits ?? []) {
      const n = h.nutriments ?? {}
      const kcal = n['energy-kcal_100g']
      const name: string = (h.product_name_de || h.product_name || '').trim()
      // nur Treffer mit kcal und lateinischer Schrift (keine kyrillischen/asiatischen Produktnamen)
      if (typeof kcal !== 'number' || !name || !h.code || /[^\u0000-\u024F\u1E00-\u1EFF\u2000-\u206F\u20AC\s]/.test(name)) continue
      const num = (v: unknown) => (typeof v === 'number' ? Math.round(v * 10) / 10 : undefined)
      const brand = Array.isArray(h.brands) ? h.brands[0] : typeof h.brands === 'string' ? h.brands.split(',')[0] : undefined
      const q2 = parseQuantity(h.quantity)
      foods.push({
        key: `online-${h.code}`, name, source: 'online', barcode: String(h.code),
        brand: brand?.replace(/^[a-z]{2}:/, '').trim() || undefined,
        imageUrl: h.image_front_small_url || undefined, emoji: '🛒',
        per100: { kcal: Math.round(kcal), protein: num(n.proteins_100g), carbs: num(n.carbohydrates_100g), fat: num(n.fat_100g), sugar: num(n.sugars_100g) },
        base: q2?.base ?? 'g', piece: q2 ? { label: 'Packung', grams: q2.grams } : undefined,
      })
    }
    return { status: 'ok', foods }
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    return { status: navigator.onLine ? 'error' : 'offline' }
  }
}
