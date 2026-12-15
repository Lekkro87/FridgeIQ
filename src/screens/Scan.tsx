import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, Barcode, Carrot, CircleCheck, PencilLine, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { AddItemSheet, type ItemDraft } from '../components/AddItemSheet'
import { Scanner } from '../components/Scanner'
import { FoodTile, PageHeader, Segmented, useToast } from '../components/ui'
import { CATEGORIES } from '../data/categories'
import { FRESH_FOODS, findFreshFood, type FreshFood } from '../data/freshFoods'
import { db } from '../db/db'
import { formatDate } from '../lib/date'
import { lookupBarcode } from '../lib/openFoodFacts'
import type { CachedProduct } from '../types'

type Mode = 'barcode' | 'frisch' | 'suche'

function draftFromProduct(p: CachedProduct): ItemDraft {
  return {
    name: p.name, category: p.category, barcode: p.barcode, brand: p.brand, imageUrl: p.imageUrl,
    packageSize: p.quantity, nutrition: p.nutrition,
    emoji: findFreshFood(p.name)?.emoji ?? CATEGORIES[p.category].emoji,
  }
}

function draftFromFresh(f: FreshFood): ItemDraft {
  return { name: f.name, emoji: f.emoji, category: f.category, days: f.days, location: f.location, unit: f.unit, hint: f.hint }
}

export default function Scan() {
  const toast = useToast()
  const [params] = useSearchParams()
  const [mode, setMode] = useState<Mode>(params.get('modus') === 'frisch' ? 'frisch' : 'barcode')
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
    <div className="animate-fade">
      <PageHeader overline="Scan. Plan. Enjoy." title="Hinzufügen" />
      <div className="px-5 pb-4">
        <Segmented<Mode> value={mode} onChange={setMode} options={[
          { value: 'barcode', label: 'Barcode', icon: Barcode },
          { value: 'frisch', label: 'Frisch', icon: Carrot },
          { value: 'suche', label: 'Suchen', icon: Search },
        ]} />
      </div>

      {mode === 'barcode' && (
        <div className="px-5">
          <Scanner active={!draft && !loading} onDetected={handleBarcode}
            hint={loading ? 'Produkt wird gesucht …' : 'Barcode in den Rahmen halten'} />

          <form className="mt-4 flex items-center gap-2 rounded-2xl bg-white p-1.5 pl-4 shadow-card"
            onSubmit={(e) => { e.preventDefault(); handleBarcode(manualCode) }}>
            <Barcode size={20} className="shrink-0 text-braun-hell" />
            <input inputMode="numeric" placeholder="Barcode eintippen" value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              className="min-w-0 flex-1 bg-transparent py-2.5 outline-none placeholder:text-braun-hell" />
            <button type="submit" disabled={loading || !manualCode.trim()} aria-label="Suchen"
              className="grid h-11 w-11 place-items-center rounded-xl bg-wald text-white disabled:opacity-30">
              <ArrowRight size={20} strokeWidth={2.5} />
            </button>
          </form>

          {lastAdded && (
            <div className="animate-rise mt-4 flex items-center gap-3 rounded-[1.5rem] bg-gruen-hell p-4">
              <CircleCheck size={26} className="shrink-0 text-gruen" strokeWidth={2.3} />
              <div className="min-w-0">
                <p className="truncate font-bold text-wald">{lastAdded.name} gespeichert</p>
                <p className="text-xs font-extrabold tracking-[0.12em] text-wald/70">HALTBAR BIS: {formatDate(lastAdded.expiry)}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'frisch' && (
        <div className="px-5">
          <p className="mb-4 text-[15px] text-braun">Obst, Gemüse, Fleisch vom Markt: ein Tipp genügt, die Haltbarkeit schätzen wir für dich.</p>
          <div className="grid grid-cols-4 gap-2.5">
            {FRESH_FOODS.map((f) => (
              <button key={f.name} onClick={() => setDraft(draftFromFresh(f))}
                className="flex flex-col items-center rounded-[1.25rem] bg-white px-1 pb-2.5 pt-3 shadow-card active:scale-95">
                <FoodTile emoji={f.emoji} category={f.category} size={48} />
                <span className="mt-2 w-full hyphens-auto break-words text-center text-[12px] font-bold leading-tight">{f.name}</span>
                <span className="text-[11px] font-medium text-braun-hell">~{f.days} T.</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === 'suche' && (
        <div className="px-5">
          <label className="flex items-center gap-2.5 rounded-2xl bg-white px-4 shadow-card">
            <Search size={19} className="text-braun-hell" />
            <input autoFocus placeholder="z. B. Joghurt, Lachs, Brot …" value={query} onChange={(e) => setQuery(e.target.value)}
              className="min-w-0 flex-1 bg-transparent py-3.5 outline-none placeholder:text-braun-hell" />
          </label>
          <div className="mt-4 space-y-2.5">
            {[...freshResults.map((f) => ({ key: 'f' + f.name, label: f.name, sub: `Frisch · ca. ${f.days} Tage haltbar`, draft: draftFromFresh(f) })),
              ...cachedResults.map((p) => ({ key: 'p' + p.barcode, label: p.name, sub: p.brand ?? 'schon mal gescannt', draft: draftFromProduct(p) })),
            ].map((r) => (
              <button key={r.key} onClick={() => setDraft(r.draft)}
                className="flex w-full items-center gap-3 rounded-[1.25rem] bg-white p-3 text-left shadow-card active:scale-[0.99]">
                <FoodTile emoji={r.draft.emoji} imageUrl={r.draft.imageUrl} category={r.draft.category} size={46} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{r.label}</span>
                  <span className="text-sm text-braun">{r.sub}</span>
                </span>
                <span className="grid h-9 w-9 place-items-center rounded-full bg-gruen-hell text-wald"><Plus size={18} strokeWidth={2.6} /></span>
              </button>
            ))}
            {q && (
              <button onClick={() => setDraft({ name: query.trim(), emoji: CATEGORIES.sonstiges.emoji, category: 'sonstiges' })}
                className="flex w-full items-center gap-3 rounded-[1.25rem] border-2 border-dashed border-linie p-3 text-left">
                <span className="grid h-[46px] w-[46px] place-items-center rounded-2xl bg-sand text-braun"><PencilLine size={20} /></span>
                <span className="font-bold">„{query.trim()}“ selbst anlegen</span>
              </button>
            )}
            {!q && <p className="px-1 pt-2 text-center text-sm text-braun-hell">Tippe los, wir suchen in frischen Lebensmitteln und schon gescannten Produkten.</p>}
          </div>
        </div>
      )}

      <AddItemSheet
        draft={draft}
        onClose={() => setDraft(null)}
        onSaved={(item) => {
          setDraft(null)
          setManualCode('')
          setLastAdded({ name: item.name, expiry: item.expiryDate })
          // Im Barcode-Modus zeigt die grüne Karte die Bestätigung schon an
          if (mode !== 'barcode') toast(`${item.name} gespeichert`)
        }}
      />
    </div>
  )
}
