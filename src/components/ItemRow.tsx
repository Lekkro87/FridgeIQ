import { LOCATIONS } from '../data/categories'
import type { Item } from '../types'
import { ExpiryPill, FoodIcon, Row } from './ui'

/** Eine Zeile im Vorrat: Bild/Emoji, Name, Menge + Lagerort, Ablauf rechts */
export function ItemRow({ item, onClick, showLocation = true }: { item: Item; onClick?: () => void; showLocation?: boolean }) {
  return (
    <Row
      onClick={onClick}
      leading={<FoodIcon emoji={item.emoji} imageUrl={item.imageUrl} size={36} />}
      title={item.name}
      subtitle={[formatQty(item), showLocation ? LOCATIONS[item.location].label : ''].filter(Boolean).join(' · ')}
      trailing={<ExpiryPill expiryDate={item.expiryDate} />}
    />
  )
}

export function formatQty(item: Pick<Item, 'quantity' | 'unit'>) {
  return `${String(item.quantity).replace('.', ',')} ${item.unit}`
}
