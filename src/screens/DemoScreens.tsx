import { ChevronLeft, Clock, Info, Truck } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Button, Group, Row, useToast } from '../components/ui'
import { CATEGORIES } from '../data/categories'
import { formatEuro } from '../lib/date'
import { useShopping } from '../lib/hooks'

// Demo-Screens (Phase 3): Bestellen, Rabatte.
// Reine Vorschau: erfundene Händler und Preise, es wird nichts bestellt oder bezahlt.

/** Kopf mit Zurück-Knopf, Titel und Demo-Hinweis */
function DemoPage({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const navigate = useNavigate()
  return (
    <div>
      <div className="pt-safe">
        <button onClick={() => navigate(-1)} className="flex h-11 items-center gap-0.5 pl-2 pr-4 text-[17px] text-brand active:opacity-60">
          <ChevronLeft size={28} strokeWidth={2.2} /> Zurück
        </button>
        <h1 className="px-4 text-[34px] font-bold leading-tight tracking-tight">{title}</h1>
        <p className="px-4 pb-4 text-[15px] text-muted">{subtitle}</p>
      </div>
      <div className="space-y-4 px-4 pb-4">
        <p className="flex gap-2.5 rounded-[20px] bg-amber-soft p-3.5 text-[15px]">
          <Info size={18} className="mt-0.5 shrink-0 text-amber" />
          Demo zur Vorschau: Händler und Preise sind erfunden. Es wird nichts bestellt oder bezahlt.
        </p>
        {children}
      </div>
    </div>
  )
}

// ---------- Bestellen ----------

/** Erfundene Händler: Name, Lieferzeit, Liefergebühr (€), Preis-Faktor auf den Schätzpreis */
const SHOPS = [
  { name: 'Marktkorb', time: 'morgen, 9–12 Uhr', fee: 3.99, factor: 1 },
  { name: 'Frischeboten', time: 'heute, 18–20 Uhr', fee: 5.99, factor: 1.08 },
]

export function Order() {
  const toast = useToast()
  const navigate = useNavigate()
  const open = useShopping().filter((s) => !s.checked)
  const [shop, setShop] = useState(0)
  const s = SHOPS[shop]
  const price = (cat: keyof typeof CATEGORIES) => Math.round(CATEGORIES[cat].price * s.factor * 100) / 100
  const sum = open.reduce((a, e) => a + price(e.category), 0)

  return (
    <DemoPage title="Bestellen" subtitle="Deine Einkaufsliste nach Hause liefern lassen.">
      <div className="grid grid-cols-2 gap-2.5">
        {SHOPS.map((x, i) => (
          <button key={x.name} onClick={() => setShop(i)}
            className={`rounded-[20px] bg-card p-3.5 text-left ${shop === i ? 'ring-2 ring-brand' : ''}`}>
            <p className="text-[17px] font-semibold">{x.name}</p>
            <p className="mt-0.5 flex items-center gap-1 text-[13px] text-muted"><Clock size={13} /> {x.time}</p>
            <p className="text-[13px] text-muted">Lieferung {formatEuro(x.fee)}</p>
          </button>
        ))}
      </div>

      {open.length === 0 ? (
        <Group className="px-4 py-4 text-[15px] text-muted">Deine Einkaufsliste ist leer. Füge dort etwas hinzu, dann erscheint es hier.</Group>
      ) : (
        <>
          <Group>
            {open.map((e) => (
              <Row key={e.id} leading={<span className="w-8 text-center text-[22px]">{CATEGORIES[e.category].emoji}</span>}
                title={e.name} subtitle={e.amount}
                trailing={<span className="text-[15px] tabular-nums text-muted">{formatEuro(price(e.category))}</span>} />
            ))}
            <Row title="Lieferung" trailing={<span className="text-[15px] tabular-nums text-muted">{formatEuro(s.fee)}</span>} />
            <Row title={<span className="font-semibold">Summe</span>}
              trailing={<span className="font-semibold tabular-nums">{formatEuro(sum + s.fee)}</span>} />
          </Group>
          <Button className="w-full" icon={Truck}
            onClick={() => toast(`Bestellung bei ${s.name} (Demo): nichts wurde bestellt`)}>
            Bestellen (Demo)
          </Button>
        </>
      )}
      <button onClick={() => navigate('/einkauf')} className="h-11 w-full text-[17px] text-brand active:opacity-60">Zur Einkaufsliste</button>
    </DemoPage>
  )
}

// ---------- Rabatte ----------

const OFFERS = [
  { shop: 'Marktkorb', text: 'Vollmilch 1 l', off: 15, price: '1,19 €' },
  { shop: 'Marktkorb', text: 'Bio-Eier, 10 Stück', off: 20, price: '3,19 €' },
  { shop: 'Frischeboten', text: 'Hühnerbrust 500 g', off: 25, price: '4,49 €' },
  { shop: 'Frischeboten', text: 'Tomaten 500 g', off: 30, price: '1,29 €' },
  { shop: 'Marktkorb', text: 'Vollkornnudeln 500 g', off: 10, price: '1,09 €' },
]

export function Offers() {
  const toast = useToast()
  const names = useShopping().filter((s) => !s.checked).map((s) => s.name.toLowerCase())
  // Treffer: Ein Wort des Angebots steckt im Namen eines Listeneintrags
  const onList = (text: string) => names.some((n) => text.toLowerCase().split(' ').some((w) => w.length > 3 && n.includes(w)))
  return (
    <DemoPage title="Rabatte" subtitle="Angebote, die zu deiner Liste passen.">
      <Group>
        {OFFERS.map((o) => (
          <Row key={o.text}
            title={o.text}
            subtitle={<>{o.shop} · {o.price}{onList(o.text) && <span className="font-medium text-brand"> · auf deiner Liste</span>}</>}
            trailing={<span className="rounded-full bg-brand px-2.5 py-0.5 text-[14px] font-semibold text-white">−{o.off} %</span>}
            onClick={() => toast('Angebot merken (Demo)')} />
        ))}
      </Group>
      <p className="px-1 text-[13px] text-muted">
        Die echten Aktionen aus der App findest du direkt in der Einkaufsliste unter den Einträgen.
      </p>
    </DemoPage>
  )
}
