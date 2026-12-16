import { LOCATIONS } from '../data/categories'
import type { Item } from '../types'
import { ExpiryPill, FoodIcon, Row } from './ui'

/** Eine Zeile im Vorrat: Bild/Emoji, Name, Marke, Menge + Lagerort (+ Besitzer in der WG), Ablauf rechts */
export function ItemRow({ item, onClick, showLocation = true, owner }: {
  item: Item; onClick?: () => void; showLocation?: boolean; owner?: string
}) {
  return (
    <Row
      onClick={onClick}
      leading={<FoodIcon emoji={item.emoji} imageUrl={item.imageUrl} size={36} />}
      title={item.name}
      subtitle={[item.brand, formatQty(item), showLocation ? LOCATIONS[item.location].label : '', owner].filter(Boolean).join(' · ')}
      trailing={<ExpiryPill expiryDate={item.expiryDate} />}
    />
  )
}

export function formatQty(item: Pick<Item, 'quantity' | 'unit'>) {
  return `${String(Math.round(item.quantity * 1000) / 1000).replace('.', ',')} ${item.unit}`
}
