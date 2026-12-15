import { categoryFromTags } from '../data/categories'
import { db } from '../db/db'
import type { CachedProduct } from '../types'

// Produktdaten über die kostenlose Open-Food-Facts-API laden.
// Ergebnisse landen im lokalen Cache, damit derselbe Barcode später auch offline klappt.

const FIELDS = [
  'product_name', 'product_name_de', 'brands', 'image_front_small_url', 'image_url',
  'quantity', 'categories_tags', 'nutriments',
].join(',')

export type LookupResult =
  | { status: 'found'; product: CachedProduct }
  | { status: 'not_found' }
  | { status: 'offline' }

export async function lookupBarcode(barcode: string): Promise<LookupResult> {
  const cached = await db.products.get(barcode)
  if (cached) return { status: 'found', product: cached }

  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`,
    )
    if (res.status === 404) return { status: 'not_found' }
    if (!res.ok) return { status: 'offline' }
    const data = await res.json()
    if (data.status !== 1 || !data.product) return { status: 'not_found' }

    const p = data.product
    const name: string = p.product_name_de || p.product_name || ''
    if (!name) return { status: 'not_found' }
    const n = p.nutriments ?? {}
    const num = (v: unknown) => (typeof v === 'number' ? Math.round(v * 10) / 10 : undefined)

    const product: CachedProduct = {
      barcode,
      name,
      brand: (p.brands ?? '').split(',')[0]?.trim() || undefined,
      imageUrl: p.image_front_small_url || p.image_url || undefined,
      quantity: p.quantity || undefined,
      category: categoryFromTags(p.categories_tags, name),
      nutrition: {
        kcal: num(n['energy-kcal_100g']),
        protein: num(n.proteins_100g),
        carbs: num(n.carbohydrates_100g),
        fat: num(n.fat_100g),
        sugar: num(n.sugars_100g),
      },
    }
    await db.products.put(product)
    return { status: 'found', product }
  } catch {
    return { status: 'offline' }
  }
}
