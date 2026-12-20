import { Camera, Carrot, ChefHat, ChevronLeft, Clapperboard, House, NotebookPen, Plus, ReceiptText, Refrigerator, ScanBarcode, Search, Utensils, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { communityEnabled } from '../lib/community'
import { useActiveItems } from '../lib/hooks'
import { isOverdueOrToday } from '../lib/items'
import { Group, Row, Sheet } from './ui'

// Tableiste unten wie bei iPhone-Apps: zwei Tabs links, „+“ in der Mitte, zwei Tabs rechts.
// „+“ öffnet eine Auswahl, was man hinzufügen möchte.
const left: Tab[] = [
  { to: '/', label: 'Heute', icon: House },
  { to: '/kuehlschrank', label: 'Vorrat', icon: Refrigerator },
]
const right: Tab[] = [
  { to: '/tagebuch', label: 'Tagebuch', icon: NotebookPen },
  { to: '/rezepte', label: 'Rezepte', icon: ChefHat },
]
type Tab = { to: string; label: string; icon: LucideIcon }

type Action = { to: string; title: string; subtitle: string; icon: LucideIcon }

/** Hauptauswahl im „+“-Menü: nur das Wichtigste */
const MAIN_ACTIONS: Action[] = [
  { to: '/tagebuch?neu=1', title: 'Essen eintragen', subtitle: 'Ins Kalorien-Tagebuch', icon: Utensils },
  ...(communityEnabled ? [{ to: '/community/neu', title: 'In der Community posten', subtitle: 'Kochvideo mit Rezept oder Foto mit Text', icon: Clapperboard }] : []),
]

/** Unterauswahl: erscheint nach Tippen auf „Zum Vorrat hinzufügen“ */
const STOCK_ACTIONS: Action[] = [
  { to: '/scan', title: 'Barcode scannen', subtitle: 'Verpacktes Produkt mit der Kamera', icon: ScanBarcode },
  { to: '/scan?modus=frisch', title: 'Frisches hinzufügen', subtitle: 'Obst, Gemüse, Fleisch und mehr', icon: Carrot },
  { to: '/scan?modus=suche', title: 'Suchen oder von Hand', subtitle: 'Produkt suchen oder eintragen', icon: Search },
  { to: '/rechnung', title: 'Rechnung scannen', subtitle: 'Einkauf auf einmal in den Vorrat', icon: ReceiptText },
  { to: '/kuehlschrankfoto', title: 'Kühlschrankfoto', subtitle: 'KI erkennt, was drin ist', icon: Camera },
]

const icon = (Icon: LucideIcon) => (
  <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-brand-soft text-brand"><Icon size={22} strokeWidth={2.2} /></span>
)

export function BottomNav() {
  const active = useActiveItems() ?? []
  const urgent = active.filter(isOverdueOrToday).length
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [addOpen, setAddOpen] = useState(false)
  const [stockStep, setStockStep] = useState(false) // zweite Stufe: Vorrat hinzufügen
  const closeAdd = () => { setAddOpen(false); setStockStep(false) }
  const hidden = pathname === '/ziel'
  // Höhe der Leiste als CSS-Variable (der Community-Feed füllt den Platz darüber)
  const navRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = navRef.current
    if (!el) return
    const set = () => document.documentElement.style.setProperty('--nav-h', `${el.offsetHeight}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => { ro.disconnect(); document.documentElement.style.removeProperty('--nav-h') }
  }, [hidden])
  // Beim Ändern des Ernährungsziels (eigener Ablauf mit Knöpfen unten) ausblenden
  if (hidden) return null

  const tab = ({ to, label, icon: Icon }: Tab) => (
    <NavLink key={to} to={to} end={to === '/'} className="relative flex flex-1 flex-col items-center gap-[3px] pb-1">
      {({ isActive: linkActive }) => {
        // Die Community gehört zu „Rezepte“
        const isActive = linkActive || (to === '/rezepte' && pathname.startsWith('/community'))
        return (
        <>
          <Icon size={25} strokeWidth={isActive ? 2.3 : 1.8} className={`h-[30px] ${isActive ? 'text-brand' : 'text-muted'}`} />
          <span className={`text-[10.5px] font-medium ${isActive ? 'text-brand' : 'text-muted'}`}>{label}</span>
          {to === '/kuehlschrank' && urgent > 0 && (
            <span className="absolute left-1/2 top-0 ml-2 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red px-1 text-[11px] font-semibold text-white">
              {urgent}
            </span>
          )}
        </>
        )
      }}
    </NavLink>
  )

  return (
    <>
      <nav ref={navRef} className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-lg items-stretch justify-around px-1 pt-1.5">
          {left.map(tab)}
          <div className="flex flex-1 justify-center">
            <button type="button" onClick={() => setAddOpen(true)} aria-label="Hinzufügen"
              className={`-mt-4 grid h-[52px] w-[52px] place-items-center rounded-[17px] text-white shadow-float transition-transform active:scale-95
                ${pathname === '/scan' ? 'bg-brand-dark' : 'bg-brand'}`}>
              <Plus size={28} strokeWidth={2.6} />
            </button>
          </div>
          {right.map(tab)}
        </div>
      </nav>

      <Sheet open={addOpen} onClose={closeAdd} title={stockStep ? 'Zum Vorrat hinzufügen' : 'Hinzufügen'}>
        {stockStep && (
          <button type="button" onClick={() => setStockStep(false)}
            className="mb-3 flex min-h-[44px] items-center gap-1 text-[15px] font-medium text-brand">
            <ChevronLeft size={20} /> Zurück
          </button>
        )}
        <Group>
          {!stockStep && (
            <Row onClick={() => setStockStep(true)}
              leading={icon(Refrigerator)}
              title={<span className="font-semibold">Zum Vorrat hinzufügen</span>}
              subtitle="Scannen, Frisches, Rechnung, Foto" chevron />
          )}
          {(stockStep ? STOCK_ACTIONS : MAIN_ACTIONS).map(({ to, title, subtitle, icon: Icon }) => (
            <Row key={to} onClick={() => { closeAdd(); navigate(to) }}
              leading={icon(Icon)}
              title={<span className="font-semibold">{title}</span>} subtitle={subtitle} chevron />
          ))}
        </Group>
      </Sheet>
    </>
  )
}
