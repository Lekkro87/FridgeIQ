// Zentrale Datentypen der App

export type Location = 'kuehlschrank' | 'gefrierschrank' | 'vorrat'
export type ItemStatus = 'aktiv' | 'verbraucht' | 'weggeworfen'
export type Household = 'allein' | 'wg' | 'familie'

export type CategoryKey =
  | 'obst' | 'gemuese' | 'milch' | 'kaese' | 'fleisch' | 'fisch' | 'eier'
  | 'brot' | 'getraenke' | 'trocken' | 'konserven' | 'tiefkuehl' | 'suesses'
  | 'saucen' | 'sonstiges'

/** Nährwerte pro 100 g / 100 ml */
export interface Nutrition {
  kcal?: number
  protein?: number
  carbs?: number
  fat?: number
  sugar?: number
  fiber?: number
}

/** Ein Lebensmittel im Inventar */
export interface Item {
  id?: number
  uid?: string // weltweit eindeutige ID (für den WG-Abgleich)
  name: string
  emoji: string
  barcode?: string
  brand?: string
  imageUrl?: string
  category: CategoryKey
  quantity: number
  unit: string
  location: Location
  expiryDate: string // YYYY-MM-DD (MHD bzw. geschätzt)
  addedAt: string // ISO-Zeitstempel
  boughtAt?: string // Kaufdatum YYYY-MM-DD (fehlt bei älteren Einträgen: addedAt)
  price: number // geschätzter Preis in €
  nutrition?: Nutrition
  /** woher die Nährwerte stammen, z. B. „Open Food Facts: Eistee Pfirsich (Spar)“ */
  nutritionSource?: string
  status: ItemStatus
  closedAt?: string // wann verbraucht / weggeworfen
  ownerId?: string | null // WG: wem es gehört (Mitglieds-ID), null = gemeinsam
  closedBy?: string // WG: wer es verbraucht / weggeworfen hat
}

export interface ShoppingEntry {
  id?: number
  uid?: string
  name: string
  category: CategoryKey
  amount?: string
  checked: boolean
  source: 'manuell' | 'rezept' | 'nachkaufen'
  createdAt: string
}

/** Zwischenspeicher für gescannte Produkte (damit's beim 2. Mal offline geht) */
export interface CachedProduct {
  barcode: string
  name: string
  brand?: string
  imageUrl?: string
  quantity?: string
  category: CategoryKey
  nutrition?: Nutrition
}

/** Mahlzeit im Kalorien-Tagebuch */
export type Meal = 'fruehstueck' | 'mittag' | 'abend' | 'snack'

/** Woher die Nährwerte eines Lebensmittels stammen */
export type FoodSource = 'frisch' | 'produkt' | 'online' | 'eigen'

/** Portionsgröße, z. B. 1 Stk Apfel ≈ 180 g oder 1 Packung = 150 g */
export interface Piece {
  label: string
  grams: number
}

/** Ein Lebensmittel zum Eintragen (Suchergebnis, noch nicht gespeichert) */
export interface Food {
  key: string
  name: string
  emoji: string
  brand?: string
  imageUrl?: string
  /** Nährwerte pro 100 g bzw. 100 ml, kcal ist immer gesetzt */
  per100: Nutrition & { kcal: number }
  /** Grundeinheit: fest (g) oder flüssig (ml) */
  base: 'g' | 'ml'
  piece?: Piece
  source: FoodSource
  barcode?: string
  /** aus dem Vorrat gewählt: `uid` des Produkts (dann kann die Menge abgezogen werden) */
  stockUid?: string
}

/** Verbindung Tagebuch → Vorrat: wie viel von welchem Produkt abgezogen wurde */
export interface StockLink {
  /** `uid` des Produkts im Vorrat */
  uid: string
  /** wirklich abgezogene Menge, in `unit` (Einheit des Produkts beim Abziehen); 0 = aus dem Vorrat gewählt, aber nichts abgezogen */
  taken: number
  unit: string
  /** das Abziehen hat das Produkt auf 0 gebracht und als verbraucht markiert */
  closed?: boolean
}

/** Ein Eintrag im Kalorien-Tagebuch (wurde wirklich gegessen und vom Nutzer gespeichert) */
export interface DiaryEntry {
  id?: number
  date: string // YYYY-MM-DD
  meal: Meal
  name: string
  emoji: string
  brand?: string
  /** eingegebene Menge, in `unit` */
  amount: number
  /** g/ml oder Portion (dann zählt `piece.grams`) */
  unit: 'g' | 'ml' | 'portion'
  /** Menge in g bzw. ml, Grundlage der Berechnung */
  grams: number
  per100: Nutrition & { kcal: number }
  base: 'g' | 'ml'
  piece?: Piece
  source: FoodSource
  barcode?: string
  /** berechnet für diese Menge */
  kcal: number
  protein: number
  carbs: number
  fat: number
  createdAt: string
  /** aus dem Vorrat gewählt (fehlt = nicht aus dem Vorrat) */
  stock?: StockLink
  /** als „Gekocht!“ vom Wochenplan eingetragen: ID des Rezepts (1 Portion = Werte pro Portion, Gewicht unbekannt) */
  recipeId?: string
}

/** Eine Position, wie Claude sie vom Beleg gelesen hat (api/receipt.ts) */
export interface ScannedLine {
  name: string
  /** Marke bzw. Eigenmarke vom Beleg, z. B. „Spar“ */
  brand: string | null
  raw: string
  quantity: number
  amount: number | null
  unit: 'g' | 'kg' | 'ml' | 'l' | 'Stk' | null
  price: number | null
  category: CategoryKey
  food: boolean
}

/** Ausgelesener Beleg (noch nicht gespeichert) */
export interface ScannedReceipt {
  isReceipt: boolean
  store: string | null
  date: string | null
  total: number | null
  items: ScannedLine[]
}

/** Ein geplantes Gericht im Wochenplan (nur auf diesem Gerät). `id` = `datum:mahlzeit` */
export interface PlanEntry {
  id: string
  date: string // YYYY-MM-DD
  meal: 'fruehstueck' | 'mittag' | 'abend'
  recipeId: string
}

/** Verlauf: eine eingelesene Rechnung (nur auf diesem Gerät) */
export interface ReceiptRecord {
  id?: number
  /** Erkennungszeichen, um doppelte Belege zu bemerken (lib/receiptParse.ts) */
  hash: string
  store?: string
  date?: string
  total?: number
  /** Positionen auf dem Beleg / davon in den Vorrat übernommen */
  itemCount: number
  savedCount: number
  createdAt: string
}

export type Sex = 'm' | 'w' | 'd'
export type Activity = 'wenig' | 'leicht' | 'mittel' | 'viel'
export type WeightGoal = 'abnehmen' | 'halten' | 'zunehmen'

/** Körperdaten für das Kalorienziel */
export interface Body {
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
  activity: Activity
}

/** Antworten aus den Startfragen (gespeichert im Konto, Tabelle profiles) */
export interface Profile {
  reasons: string[] // warum man FridgeIQ nutzt
  referral?: string // wie man davon erfahren hat
  nutritionGoal: boolean // hat ein Ernährungsziel
  body?: Body
  weightGoal?: WeightGoal
  kcalGoal?: number // berechnetes Tagesziel
}

/** Demo-Abo (ohne Zahlung) */
export type Plan = 'basis' | 'premium'
/** Zahlweise des Demo-Abos */
export type PlanPeriod = 'monat' | 'jahr'

export interface Settings {
  id: 'app'
  name: string
  household: Household
  goal?: string
  onboardingDone: boolean
  installHintDismissed?: boolean
  // Konto (Anmeldung mit E-Mail)
  accountUserId?: string // für welches Konto Profil und Antworten geladen sind
  accountEmail?: string
  profile?: Profile
  profileDone?: boolean // Startfragen beantwortet
  profileSynced?: boolean // Profil ist im Konto gespeichert
  // Community-Profil (Kopie aus dem Konto, damit es auch offline angezeigt wird)
  username?: string
  avatar?: string // 'preset:1' … 'preset:5' oder 'upload'
  avatarPath?: string
  communityMissing?: boolean // Konto hat noch keinen Benutzernamen (ältere Konten): erst einen wählen
  aiConsent?: boolean // Einwilligung: Daten an die KI (Anthropic, USA) senden
  tourPending?: boolean // Rundgang steht noch aus (nur nach den ersten Startfragen)
  plan?: Plan // gewähltes Demo-Abo, leer = noch keins gewählt (alles frei)
  planPeriod?: PlanPeriod // monatlich oder jährlich (leer = monatlich)
  /** Bezahltes Abo (Stripe), Kopie aus der Datenbank. Leer = keins, dann gilt Basis */
  subscription?: { plan: Plan; period: PlanPeriod; end?: string; cancelAtEnd: boolean; paymentProblem: boolean }
  // Gemeinsamer WG-Vorrat (Supabase)
  householdId?: string
  householdName?: string
  inviteCode?: string
  memberId?: string
  family?: boolean // Haushalt ist eine Familie: alles gehört allen, Rezepte bleiben persönlich
  solo?: boolean // privater Haushalt des Kontos (kein WG-Modus): Abgleich zwischen den eigenen Geräten
}

/** Ein Mitglied der WG */
export interface Member {
  id: string
  name: string
  joinedAt?: string // für die Reihenfolge: wer zuerst da war, steht oben
}

/** Noch nicht hochgeladene Änderung (Warteschlange für den WG-Abgleich) */
export interface OutboxOp {
  seq?: number
  table: 'items' | 'shopping' | 'recipes'
  /** Bei Rezepten: die ID ohne „eigen-“ */
  uid: string
}

export interface RecipeIngredient {
  name: string
  amount: string
  /** Suchwörter für den Abgleich mit dem Kühlschrank, getrennt mit | */
  match: string
  /** Grundzutat wie Salz/Öl – zählt nicht bei „X von Y Zutaten“ */
  basic?: boolean
}

export interface Recipe {
  id: string
  title: string
  emoji: string
  time: number // Minuten
  difficulty?: 'leicht' | 'mittel' | 'anspruchsvoll'
  servings: number
  kcal: number // pro Portion
  protein: number
  carbs: number
  fat: number
  tags: string[]
  ingredients: RecipeIngredient[]
  steps: string[]
  /** Nur bei selbst importierten Rezepten (gespeichert in der Tabelle `recipes`) */
  own?: boolean
  /** Woher das Rezept stammt (Link) */
  source?: string
  imageUrl?: string
  /** Fotograf des Rezeptfotos (Unsplash verlangt die Namensnennung) */
  imageCredit?: { name: string; url: string }
  createdAt?: string
  /** Kurze Beschreibung (z. B. aus einem Community-Beitrag) */
  description?: string
  /** In der WG: wer das Rezept hinzugefügt hat (Mitglieds-ID) */
  createdBy?: string
  /** Aus der Community übernommen: Beitrag und Ersteller bleiben erhalten */
  community?: { postId: string; authorId: string; authorName: string }
}
