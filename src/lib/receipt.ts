import { db } from '../db/db'
import type { ReceiptRecord, ScannedReceipt } from '../types'
import { todayISO } from './date'
import { searchOnline } from './foodSearch'
import { addToExisting } from './items'
import { lineToItem, pickProduct, productSource, type ReviewLine } from './receiptParse'
import { receiptBoughtAt } from './stock'
import { insertItems } from './store'
import { supabase } from './supabase'

// „Rechnung scannen“ im Browser: Datei vorbereiten, an api/receipt.ts schicken,
// nach dem Bestätigen in den Vorrat übernehmen und im Verlauf merken.

const MAX_FILE = 3_000_000 // wie in api/receipt.ts
const MAX_SIDE = 2000 // Pixel an der langen Seite: Text bleibt lesbar, Upload klein

interface Payload { mediaType: string; data: string }

const toBase64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
  reader.onerror = () => reject(new Error('Die Datei konnte nicht gelesen werden.'))
  reader.readAsDataURL(blob)
})

/** Fotos verkleinern (JPEG), PDFs unverändert */
export async function fileToPayload(file: File): Promise<Payload> {
  if (file.type === 'application/pdf') {
    if (file.size > MAX_FILE) throw new Error('Das PDF ist zu groß (höchstens 3 MB).')
    return { mediaType: file.type, data: await toBase64(file) }
  }
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('Dieses Bild kann nicht geöffnet werden. Bitte ein Foto (JPEG/PNG) oder ein PDF wählen.')
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85))
  if (!blob) throw new Error('Das Bild konnte nicht verarbeitet werden.')
  if (blob.size > MAX_FILE) throw new Error('Das Bild ist zu groß.')
  return { mediaType: 'image/jpeg', data: await toBase64(blob) }
}

/** Schickt den Beleg zum Auslesen. Gibt nur zurück, was wirklich gelesen wurde (nichts wird gespeichert). */
export const scanReceipt = (file: File) => scanFile(file, '/api/receipt')

/** Foto vom Kühlschrank: gleiche Technik, andere Funktion (api/fridge.ts); Antwort hat dieselbe Form wie ein Beleg */
export const scanFridge = (file: File) => scanFile(file, '/api/fridge')

async function scanFile(file: File, endpoint: string): Promise<ScannedReceipt> {
  if (!supabase) throw new Error('Das braucht ein Konto. Es ist in dieser Version nicht eingerichtet.')
  const token = (await supabase.auth.getSession()).data.session?.access_token
  if (!token) throw new Error('Bitte melde dich an.')
  if (!navigator.onLine) throw new Error('Keine Internetverbindung. Zum Auslesen braucht es Internet.')

  const payload = await fileToPayload(file)
  let res: Response
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error('Keine Verbindung zum Server. Versuch es nochmal.')
  }
  const body = await res.json().catch(() => null) as { receipt?: ScannedReceipt; error?: string } | null
  if (!res.ok || !body?.receipt || !Array.isArray(body.receipt.items)) {
    throw new Error(body?.error ?? 'Die Datei konnte gerade nicht gelesen werden. Versuch es später nochmal.')
  }
  return body.receipt
}

/** Wurde dieser Beleg schon einmal eingelesen? */
export function findReceipt(hash: string): Promise<ReceiptRecord | undefined> {
  return db.receipts.where('hash').equals(hash).first()
}

/** Bestätigte Zeilen in den Vorrat übernehmen und den Beleg im Verlauf merken */
export async function saveReceipt(receipt: ScannedReceipt, hash: string, lines: ReviewLine[]): Promise<number> {
  const now = new Date().toISOString()
  const chosen = await saveLines(lines, receiptBoughtAt(receipt.date, todayISO()), now)
  await db.receipts.add({
    hash,
    store: receipt.store ?? undefined,
    date: receipt.date ?? undefined,
    total: receipt.total ?? undefined,
    itemCount: receipt.items.length,
    savedCount: chosen.length,
    createdAt: now,
  })
  return chosen.length
}

/** Kühlschrankfoto: bestätigte Zeilen in den Vorrat (kein Verlauf, kein Belegdatum). Gibt die Anzahl zurück. */
export async function saveFridgePhoto(lines: ReviewLine[]): Promise<number> {
  return (await saveLines(lines, todayISO(), new Date().toISOString())).length
}

/** Angehakte Zeilen speichern: zum vorhandenen Produkt dazuzählen oder als neue Zeile anlegen */
async function saveLines(lines: ReviewLine[], bought: string, now: string): Promise<ReviewLine[]> {
  const chosen = lines.filter((l) => l.include && l.name.trim() && l.quantity > 0)
  const fresh: ReviewLine[] = []
  for (const l of chosen) {
    if (l.merge && l.mergeId != null && await addToExisting(l.mergeId, { ...l, boughtAt: bought })) continue
    fresh.push(l)
  }
  if (fresh.length) await insertItems(fresh.map((l) => lineToItem(l, now, bought)))
  return chosen
}

/**
 * Nährwerte für Positionen ohne Werte in Open Food Facts suchen (wie beim Barcode, aber über den Namen).
 * Erst mit Marke, dann ohne. Ergebnis ist ein Vorschlag, den die Prüfliste mit Quelle zeigt.
 * Höchstens 3 Anfragen gleichzeitig, damit Open Food Facts nicht überlastet wird.
 */
export async function lookupNutrition(
  lines: ReviewLine[], onResult: (key: string, patch: Partial<ReviewLine>) => void, signal: AbortSignal,
) {
  const todo = lines.filter((l) => l.nutritionStatus === 'suchen')
  let next = 0
  const worker = async () => {
    while (next < todo.length && !signal.aborted) {
      const line = todo[next++]
      const queries = line.brand ? [`${line.brand} ${line.name}`, line.name] : [line.name]
      let found = false
      for (const q of queries) {
        const result = await searchOnline(q, signal).catch(() => null)
        if (signal.aborted) return
        if (result?.status !== 'ok') break // offline oder Fehler: nicht weiter versuchen
        const hit = pickProduct(line, result.foods)
        if (hit) {
          onResult(line.key, { nutrition: hit.per100, nutritionSource: productSource(hit), nutritionStatus: undefined })
          found = true
          break
        }
      }
      if (!found) onResult(line.key, { nutritionStatus: 'keine' })
    }
  }
  await Promise.all([worker(), worker(), worker()])
}
