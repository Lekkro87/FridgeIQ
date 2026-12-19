import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, Barcode, Carrot, CircleCheck, PencilLine, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { AddItemSheet, type ItemDraft } from '../components/AddItemSheet'
import { Scanner } from '../components/Scanner'
import { FoodIcon, Group, PageHeader, Row, SearchField, Segmented, useToast } from '../components/ui'
import { CATEGORIES } from '../data/categories'
import { FRESH_FOODS, FRESH_NUTRITION, findFreshFood, NUTRITION_SOURCE, type FreshFood } from '../data/freshFoods'
import { db } from '../db/db'
import { formatDate, plural } from '../lib/date'
import { lookupBarcode } from '../lib/openFoodFacts'
import type { CachedProduct } from '../types'

type Mode = 'barcode' | 'frisch' | 'suche'

function draftFromProduct(p: CachedProduct): ItemDraft {
  return {
    name: p.name, category: p.category, barcode: p.barcode, brand: p.brand, imageUrl: p.imageUrl,
    packageSize: p.quantity, nutrition: p.nutrition, nutritionSource: 'Open Food Facts',
    emoji: findFreshFood(p.name)?.emoji ?? CATEGORIES[p.category].emoji,
  }
}

function draftFromFresh(f: FreshFood): ItemDraft {
  // Nährwerte pro 100 g aus der USDA-Datenbank (fest in der App, geht auch offline)
  const nutrition = FRESH_NUTRITION[f.name]
  return {
    name: f.name, emoji: f.emoji, category: f.category, days: f.days, location: f.location, unit: f.unit, hint: f.hint,
    ...(nutrition && { nutrition, nutritionSource: NUTRITION_SOURCE }),
  }
}

export default function Scan() {
  const toast = useToast()
  const [params] = useSearchParams()
  // Start-Modus aus dem Link (z. B. /scan?modus=frisch aus dem „+“-Menü)
  const startMode = params.get('modus')
  const linkMode: Mode = startMode === 'frisch' || startMode === 'suche' ? startMode : 'barcode'
  const [mode, setMode] = useState<Mode>(linkMode)
  // Neuer Link, während der Scanner schon offen ist („+“-Menü): Modus wechseln
  useEffect(() => setMode(linkMode), [linkMode])
  const [draft, setDraft] = useState<ItemDraft | null>(null)
  const [loading, setLoading] = useState(false)
  const [manualCode, setManualCode] = useState('')
  const [query, setQuery] = useState('')
  const [lastAdded, setLastAdded] = useState<{ name: string; expiry: string }>()

  const handleBarcode = async (code: string) => {
    code = code.trim()
    if (!/^\d{6,14}$/.test(code)) return toast('Bitte einen gültigen Barcode (nur Ziffern) eingeben')
    setLoading(true)
    const res = await lookupBarcode(code)
    setLoading(false)
    if (res.status === 'found') setDraft(draftFromProduct(res.product))
    else {
      if (res.status === 'offline') toast('Keine Verbindung, bitte Produkt selbst benennen')
      setDraft({ name: '', emoji: '🛒', category: 'sonstiges', barcode: code, notFound: true })
    }
  }

  // Suche: frische Lebensmittel + schon mal gescannte Produkte
  const cached = useLiveQuery(() => db.products.toArray(), []) ?? []
  const q = query.trim().toLowerCase()
  const freshResults = q ? FRESH_FOODS.filter((f) => f.name.toLowerCase().includes(q)) : []
  const cachedResults = q ? cached.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 8) : []

  return (
    <div>
      <PageHeader title="Hinzufügen" />
      <div className="px-4 pb-4">
        <Segmented<Mode> value={mode} onChange={setMode} options={[
          { value: 'barcode', label: 'Barcode', icon: Barcode },
          { value: 'frisch', label: 'Frisch', icon: Carrot },
          { value: 'suche', label: 'Suchen', icon: Search },
        ]} />
      </div>

      {mode === 'barcode' && (
        <div className="px-4">
          <Scanner active={!draft && !loading} onDetected={handleBarcode}
            hint={loading ? 'Produkt wird gesucht …' : 'Barcode in den Rahmen halten'} />

          <form className="mt-3 flex items-center gap-2 rounded-2xl bg-card py-1.5 pl-4 pr-1.5"
            onSubmit={(e) => { e.preventDefault(); handleBarcode(manualCode) }}>
            <Barcode size={20} className="shrink-0 text-muted" />
            <input inputMode="numeric" placeholder="Barcode eintippen" value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              className="min-w-0 flex-1 bg-transparent py-2 text-[17px] outline-none placeholder:text-faint" />
            <button type="submit" disabled={loading || !manualCode.trim()} aria-label="Suchen"
              className="grid h-10 w-10 place-items-center rounded-full bg-brand text-white disabled:bg-fill disabled:text-faint">
              <ArrowRight size={20} strokeWidth={2.5} />
            </button>
          </form>

          {lastAdded && (
            <Group className="animate-rise mt-3">
              <Row
                leading={<CircleCheck size={26} className="text-brand" strokeWidth={2.2} />}
                title={<span className="font-semibold">{lastAdded.name} gespeichert</span>}
                subtitle={`Haltbar bis ${formatDate(lastAdded.expiry)}`}
              />
            </Group>
          )}
        </div>
      )}

      {mode === 'frisch' && (
        <div className="px-4">
          <p className="mb-3 px-1 text-[15px] text-muted">Obst, Gemüse, Fleisch vom Markt: antippen genügt, die Haltbarkeit schätzen wir.</p>
          <Group className="grid grid-cols-4">
            {FRESH_FOODS.map((f) => (
              <button key={f.name} onClick={() => setDraft(draftFromFresh(f))}
                className="flex flex-col items-center border-b border-r border-line px-1 pb-2.5 pt-3 active:bg-fill/60 [&:nth-child(4n)]:border-r-0">
                <span className="text-[34px] leading-none">{f.emoji}</span>
                <span className="mt-1.5 w-full hyphens-auto break-words text-center text-[12px] font-medium leading-tight tracking-tight">{f.name}</span>
                <span className="text-[12px] text-muted">~{plural(f.days, 'Tag', 'Tage')}</span>
              </button>
            ))}
          </Group>
        </div>
      )}

      {mode === 'suche' && (
        <div className="px-4">
          <SearchField autoFocus value={query} onChange={setQuery} placeholder="z. B. Joghurt, Lachs, Brot" />
          {q ? (
            <Group className="mt-3">
              {[...freshResults.map((f) => ({ key: 'f' + f.name, label: f.name, sub: `Frisch · ca. ${plural(f.days, 'Tag', 'Tage')} haltbar`, draft: draftFromFresh(f) })),
                ...cachedResults.map((p) => ({ key: 'p' + p.barcode, label: p.name, sub: p.brand ?? 'schon mal gescannt', draft: draftFromProduct(p) })),
              ].map((r) => (
                <Row key={r.key} onClick={() => setDraft(r.draft)}
                  leading={<FoodIcon emoji={r.draft.emoji} imageUrl={r.draft.imageUrl} size={36} />}
                  title={r.label} subtitle={r.sub} chevron />
              ))}
              <Row onClick={() => setDraft({ name: query.trim(), emoji: CATEGORIES.sonstiges.emoji, category: 'sonstiges' })}
                leading={<span className="grid w-9 place-items-center text-brand"><PencilLine size={20} /></span>}
                title={<span className="text-brand">„{query.trim()}“ selbst anlegen</span>} />
            </Group>
          ) : (
            <p className="px-1 pt-4 text-center text-[15px] text-muted">Wir suchen in frischen Lebensmitteln und in Produkten, die du schon gescannt hast.</p>
          )}
        </div>
      )}

      <AddItemSheet
        draft={draft}
        onClose={() => setDraft(null)}
        onSaved={(item) => {
          setDraft(null)
          setManualCode('')
          setLastAdded({ name: item.name, expiry: item.expiryDate })
          // Im Barcode-Modus zeigt die Karte unter der Kamera die Bestätigung schon an
          if (mode !== 'barcode') toast(`${item.name} gespeichert`)
        }}
      />
    </div>
  )
}
