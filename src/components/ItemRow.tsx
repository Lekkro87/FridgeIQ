import { LOCATIONS } from '../data/categories'
import type { Item } from '../types'
import { Countdown, FoodTile, LOCATION_ICONS } from './ui'

/** Eine Zeile im Vorrat: Bild/Emoji, Name, Menge + Lagerort, Countdown in Ampelfarbe */
export function ItemRow({ item, onClick }: { item: Item; onClick?: () => void }) {
  const LocIcon = LOCATION_ICONS[item.location]
  return (
    <button onClick={onClick}
      className="flex w-full items-center gap-3.5 rounded-[1.5rem] bg-white p-3 text-left shadow-card active:scale-[0.99]">
      <FoodTile emoji={item.emoji} imageUrl={item.imageUrl} category={item.category} size={54} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[16px] font-bold">{item.name}</p>
        <p className="mt-0.5 flex items-center gap-1.5 truncate text-[13px] font-medium text-braun">
          {formatQty(item)}
          <span className="text-linie">•</span>
          <LocIcon size={13} strokeWidth={2.3} className="shrink-0" />
          {LOCATIONS[item.location].short}
        </p>
      </div>
      <Countdown expiryDate={item.expiryDate} />
    </button>
  )
}

export function formatQty(item: Pick<Item, 'quantity' | 'unit'>) {
  return `${String(item.quantity).replace('.', ',')} ${item.unit}`
}
