import { ChefHat, House, Refrigerator, ScanLine, ShoppingBasket, type LucideIcon } from 'lucide-react'
import { NavLink, useLocation } from 'react-router'
import { useActiveItems } from '../lib/hooks'
import { isOverdueOrToday } from '../lib/items'

// Tableiste unten wie bei iPhone-Apps. Scannen ist als grünes Feld hervorgehoben.
const tabs: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/', label: 'Start', icon: House },
  { to: '/kuehlschrank', label: 'Vorrat', icon: Refrigerator },
  { to: '/scan', label: 'Scannen', icon: ScanLine },
  { to: '/rezepte', label: 'Rezepte', icon: ChefHat },
  { to: '/einkauf', label: 'Einkauf', icon: ShoppingBasket },
]

export function BottomNav() {
  const active = useActiveItems() ?? []
  const urgent = active.filter(isOverdueOrToday).length
  // Beim Ändern des Ernährungsziels (eigener Ablauf mit Knöpfen unten) ausblenden
  if (useLocation().pathname === '/ziel') return null

  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-lg items-stretch justify-around px-1 pt-1.5">
        {tabs.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className="relative flex flex-1 flex-col items-center gap-[3px] pb-1">
            {({ isActive }) =>
              to === '/scan' ? (
                <>
                  <span className={`grid h-[30px] w-[42px] place-items-center rounded-[10px] text-white ${isActive ? 'bg-brand-dark' : 'bg-brand'}`}>
                    <Icon size={20} strokeWidth={2.4} />
                  </span>
                  <span className={`text-[10.5px] font-medium ${isActive ? 'text-brand' : 'text-muted'}`}>{label}</span>
                </>
              ) : (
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
            }
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
