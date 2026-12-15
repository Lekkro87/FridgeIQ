import type { CategoryKey, Location } from '../types'

// Je Kategorie: Anzeige, Hintergrundfarbe für das Emoji, typische Haltbarkeit (für den MHD-Vorschlag),
// geschätzter Preis (für „gespartes Geld“) und üblicher Lagerort.
export const CATEGORIES: Record<
  CategoryKey,
  { label: string; emoji: string; tint: string; days: number; price: number; location: Location }
> = {
  obst: { label: 'Obst', emoji: '🍎', tint: 'bg-tomate-hell', days: 7, price: 1.5, location: 'kuehlschrank' },
  gemuese: { label: 'Gemüse', emoji: '🥕', tint: 'bg-gruen-hell', days: 7, price: 1.5, location: 'kuehlschrank' },
  milch: { label: 'Milchprodukte', emoji: '🥛', tint: 'bg-himmel', days: 7, price: 1.5, location: 'kuehlschrank' },
  kaese: { label: 'Käse', emoji: '🧀', tint: 'bg-gelb-hell', days: 21, price: 2.5, location: 'kuehlschrank' },
  fleisch: { label: 'Fleisch & Wurst', emoji: '🥩', tint: 'bg-tomate-hell', days: 4, price: 4.5, location: 'kuehlschrank' },
  fisch: { label: 'Fisch', emoji: '🐟', tint: 'bg-himmel', days: 2, price: 5, location: 'kuehlschrank' },
  eier: { label: 'Eier', emoji: '🥚', tint: 'bg-gelb-hell', days: 21, price: 3, location: 'kuehlschrank' },
  brot: { label: 'Brot & Gebäck', emoji: '🍞', tint: 'bg-kakao', days: 4, price: 2.5, location: 'vorrat' },
  getraenke: { label: 'Getränke', emoji: '🧃', tint: 'bg-himmel', days: 60, price: 1.5, location: 'vorrat' },
  trocken: { label: 'Nudeln, Reis & Co.', emoji: '🍝', tint: 'bg-kakao', days: 365, price: 1.5, location: 'vorrat' },
  konserven: { label: 'Konserven', emoji: '🥫', tint: 'bg-sand', days: 365, price: 1.5, location: 'vorrat' },
  tiefkuehl: { label: 'Tiefkühl', emoji: '🧊', tint: 'bg-himmel', days: 90, price: 3, location: 'gefrierschrank' },
  suesses: { label: 'Süßes & Snacks', emoji: '🍫', tint: 'bg-kakao', days: 120, price: 2, location: 'vorrat' },
  saucen: { label: 'Saucen & Gewürze', emoji: '🧂', tint: 'bg-sand', days: 180, price: 2, location: 'kuehlschrank' },
  sonstiges: { label: 'Sonstiges', emoji: '🛒', tint: 'bg-sand', days: 14, price: 2, location: 'kuehlschrank' },
}

export const CATEGORY_KEYS = Object.keys(CATEGORIES) as CategoryKey[]

export const LOCATIONS: Record<Location, { label: string; short: string }> = {
  kuehlschrank: { label: 'Kühlschrank', short: 'Kühlschrank' },
  gefrierschrank: { label: 'Gefrierschrank', short: 'Gefrier' },
  vorrat: { label: 'Vorratsschrank', short: 'Vorrat' },
}

/** Kategorie aus den Open-Food-Facts-Kategorien ableiten */
export function categoryFromTags(tags: string[] = [], name = ''): CategoryKey {
  const t = (tags.join(' ') + ' ' + name).toLowerCase()
  const rules: [CategoryKey, RegExp][] = [
    ['tiefkuehl', /frozen|tiefkühl|tiefgekühlt/],
    ['kaese', /cheese|käse|kaese/],
    ['milch', /dair|milk|yog|joghurt|milch|quark|butter|cream|sahne|topfen/],
    ['eier', /\beggs?\b|eier/],
    ['fisch', /fish|seafood|fisch|lachs|thunfisch|tuna/],
    ['fleisch', /meat|sausage|ham|wurst|schinken|fleisch|poultry|chicken|hähnchen/],
    ['brot', /bread|brot|bakery|semmel|toast|gebäck/],
    ['obst', /fruit|obst|apfel|banane/],
    ['gemuese', /vegetable|gemüse|salad|salat|knoblauch|zwiebel/],
    ['getraenke', /beverage|drink|getränk|juice|saft|water|wasser|soda/],
    ['konserven', /canned|konserve|dose/],
    ['saucen', /sauce|condiment|ketchup|spice|gewürz|dressing|senf|mustard/],
    ['suesses', /snack|sweet|chocolate|schoko|candy|biscuit|keks|chips|dessert/],
    ['trocken', /pasta|nudel|rice|reis|cereal|flour|mehl|müsli|muesli|grain|legume|hafer|linsen/],
  ]
  return rules.find(([, re]) => re.test(t))?.[0] ?? 'sonstiges'
}
