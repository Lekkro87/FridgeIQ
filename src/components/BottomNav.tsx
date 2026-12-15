import { ChefHat, House, Refrigerator, ScanLine, ShoppingBasket, type LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router'
import { useActiveItems } from '../lib/hooks'
import { isOverdueOrToday } from '../lib/items'

// Schwebende Navigationsleiste unten, mit großem Scan-Knopf in der Mitte.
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

  return (
    <nav className="pb-safe pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4">
      <div className="pointer-events-auto mx-auto flex h-[70px] max-w-md items-center justify-around rounded-[1.75rem] bg-white/92 px-1 shadow-[0_10px_40px_-10px_rgb(43_33_24/0.3)] ring-1 ring-linie/70 backdrop-blur-xl">
        {tabs.map(({ to, label, icon: Icon }) =>
          to === '/scan' ? (
            <NavLink key={to} to={to} aria-label={label} className="-mt-9 grid place-items-center">
              {({ isActive }) => (
                <span className={`grid h-[62px] w-[62px] place-items-center rounded-full text-white shadow-float ring-[5px] ring-beige transition active:scale-95
                  ${isActive ? 'bg-gruen' : 'bg-wald'}`}>
                  <Icon size={28} strokeWidth={2.3} />
                </span>
              )}
            </NavLink>
          ) : (
            <NavLink key={to} to={to} end={to === '/'} className="relative flex w-16 flex-col items-center gap-1 py-1">
              {({ isActive }) => (
                <>
                  <span className={`grid h-8 w-12 place-items-center rounded-full transition ${isActive ? 'bg-gruen-hell text-wald' : 'text-braun-hell'}`}>
                    <Icon size={22} strokeWidth={isActive ? 2.4 : 2} />
                  </span>
                  <span className={`text-[11px] font-bold ${isActive ? 'text-wald' : 'text-braun-hell'}`}>{label}</span>
                  {to === '/kuehlschrank' && urgent > 0 && (
                    <span className="absolute right-1.5 top-0 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-tomate px-1 text-[10px] font-extrabold text-white ring-2 ring-white">
                      {urgent}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ),
        )}
      </div>
    </nav>
  )
}
