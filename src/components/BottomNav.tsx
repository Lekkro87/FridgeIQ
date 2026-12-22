import { Camera, Carrot, ChefHat, ChevronLeft, Clapperboard, House, NotebookPen, Plus, ReceiptText, Refrigerator, ScanBarcode, Search, Utensils, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { PlusMenu } from '../animations/PlusMenu'
import { communityEnabled } from '../lib/community'
import { useActiveItems } from '../lib/hooks'
import { isOverdueOrToday } from '../lib/items'
import { Row } from './ui'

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
  // Die zweite Stufe wird erst beim nächsten Öffnen zurückgesetzt, sonst flackert das Schließen
  const closeAdd = useCallback(() => setAddOpen(false), [])
  const toggleAdd = () => { if (!addOpen) setStockStep(false); setAddOpen(!addOpen) }
  useEffect(closeAdd, [pathname, closeAdd]) // Die Leiste bleibt antippbar: beim Seitenwechsel schließen
  // Solange das Menü offen ist, scrollt und wischt die Seite dahinter nicht
  useEffect(() => {
    if (!addOpen) return
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = before }
  }, [addOpen])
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
    <NavLink key={to} to={to} end={to === '/'} onClick={closeAdd} className="relative flex flex-1 flex-col items-center gap-[3px] pb-1">
      {({ isActive: linkActive }) => {
        // Die Community gehört zu „Rezepte“
        const isActive = linkActive || (to === '/rezepte' && pathname.startsWith('/community'))
        return (
        <>
          {/* Ziel für den Flug in den Vorrat */}
          <span data-fly-target={to === '/kuehlschrank' ? 'vorrat' : undefined}>
            <Icon size={25} strokeWidth={isActive ? 2.3 : 1.8} className={`h-[30px] ${isActive ? 'text-brand' : 'text-muted'}`} />
          </span>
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
      <nav ref={navRef} className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line/60 glass">
        <div className="mx-auto flex max-w-lg items-stretch justify-around px-1 pt-1.5">
          {left.map(tab)}
          <div className="flex flex-1 justify-center">
            <button type="button" onClick={toggleAdd} aria-label={addOpen ? 'Menü schließen' : 'Hinzufügen'} aria-expanded={addOpen}
              className={`-mt-4 grid h-[52px] w-[52px] place-items-center rounded-[17px] text-white shadow-float transition-transform active:scale-95
                ${pathname === '/scan' ? 'bg-brand-dark' : 'bg-brand'}`}>
              <span className="anim-plus" data-open={addOpen || undefined}><Plus size={28} strokeWidth={2.6} /></span>
            </button>
          </div>
          {right.map(tab)}
        </div>
      </nav>

      {/* Neben <nav>, nicht darin (der Milchglas-Effekt würde das Menü einsperren) */}
      <PlusMenu open={addOpen} onClose={closeAdd} page={stockStep ? 'vorrat' : 'start'}>
        {[
          stockStep ? (
            <Row key="zurueck" onClick={() => setStockStep(false)}
              leading={<span className="grid h-10 w-10 place-items-center text-brand"><ChevronLeft size={22} /></span>}
              title={<span className="font-medium text-brand">Zurück</span>} />
          ) : (
            <Row key="vorrat" onClick={() => setStockStep(true)}
              leading={icon(Refrigerator)}
              title={<span className="font-semibold">Zum Vorrat hinzufügen</span>}
              subtitle="Scannen, Frisches, Rechnung, Foto" chevron />
          ),
          ...(stockStep ? STOCK_ACTIONS : MAIN_ACTIONS).map(({ to, title, subtitle, icon: Icon }) => (
            <Row key={to} onClick={() => { closeAdd(); navigate(to) }}
              leading={icon(Icon)}
              title={<span className="font-semibold">{title}</span>} subtitle={subtitle} chevron />
          )),
        ]}
      </PlusMenu>
    </>
  )
}
