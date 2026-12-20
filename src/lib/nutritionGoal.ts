import type { Activity, Body, Profile, Recipe, Sex, WeightGoal } from '../types'

// Kalorienziel: Grundumsatz nach der Mifflin-St-Jeor-Formel × Bewegung, dazu ein
// kleines Minus (abnehmen) oder Plus (zunehmen). Der BMI wird nur als Info gezeigt:
// Aus ihm allein lässt sich kein Kalorienbedarf berechnen.

export const ACTIVITY: Record<Activity, { label: string; hint: string; factor: number }> = {
  wenig: { label: 'Wenig', hint: 'Meist im Sitzen, kaum Sport', factor: 1.2 },
  leicht: { label: 'Etwas', hint: 'Viel zu Fuß oder 1–2-mal Sport pro Woche', factor: 1.375 },
  mittel: { label: 'Regelmäßig', hint: '3–5-mal Sport pro Woche', factor: 1.55 },
  viel: { label: 'Sehr viel', hint: 'Fast täglich Sport oder körperliche Arbeit', factor: 1.725 },
}

export const WEIGHT_GOALS: Record<WeightGoal, { label: string; delta: number }> = {
  abnehmen: { label: 'Abnehmen', delta: -500 }, // ≈ 0,5 kg pro Woche
  halten: { label: 'Gewicht halten', delta: 0 },
  zunehmen: { label: 'Zunehmen', delta: 300 }, // ≈ 0,3 kg pro Woche, langsam und mit Sport sinnvoll
}

export const SEX_LABEL: Record<Sex, string> = { m: 'Männlich', w: 'Weiblich', d: 'Divers' }

/** Nie weniger als das pro Tag (Sicherheitsgrenze) */
export const MIN_KCAL: Record<Sex, number> = { m: 1500, w: 1200, d: 1500 }

/** Erlaubte Eingaben */
export const LIMITS = { age: [14, 100], heightCm: [120, 230], weightKg: [35, 250] } as const

/** Fehlermeldung für ungültige Angaben, sonst null */
export function bodyError(b: Pick<Body, 'age' | 'heightCm' | 'weightKg'>): string | null {
  const bad = (v: number, [min, max]: readonly [number, number]) => !Number.isFinite(v) || v < min || v > max
  if (bad(b.age, LIMITS.age)) return `Bitte ein Alter zwischen ${LIMITS.age[0]} und ${LIMITS.age[1]} Jahren eingeben.`
  if (bad(b.heightCm, LIMITS.heightCm)) return `Bitte eine Größe zwischen ${LIMITS.heightCm[0]} und ${LIMITS.heightCm[1]} cm eingeben.`
  if (bad(b.weightKg, LIMITS.weightKg)) return `Bitte ein Gewicht zwischen ${LIMITS.weightKg[0]} und ${LIMITS.weightKg[1]} kg eingeben.`
  return null
}

export function bmi(b: Pick<Body, 'heightCm' | 'weightKg'>): number {
  const m = b.heightCm / 100
  return b.weightKg / (m * m)
}

/** Neutrale Einordnung des BMI (WHO-Bereiche) */
export function bmiText(value: number): string {
  if (value < 18.5) return 'unter dem Normalbereich'
  if (value < 25) return 'im Normalbereich'
  if (value < 30) return 'etwas über dem Normalbereich'
  return 'über dem Normalbereich'
}

/** Grundumsatz in kcal (Mifflin-St-Jeor). Bei „divers“ der Mittelwert. */
export function bmr(b: Body): number {
  const base = 10 * b.weightKg + 6.25 * b.heightCm - 5 * b.age
  return base + (b.sex === 'm' ? 5 : b.sex === 'w' ? -161 : -78)
}

/** Tagesbedarf mit Bewegung, ohne Ziel */
export function tdee(b: Body): number {
  return bmr(b) * ACTIVITY[b.activity].factor
}

/** Unter 18: Abnehmen geht nur mit Hinweis und kleinerem Minus */
export const isMinor = (b: Pick<Body, 'age'>): boolean => b.age < 18
export const MINOR_LOSS_DELTA = -300

/** Abnehmen nur, wenn der BMI nicht unter dem Normalbereich liegt */
export function canLose(b: Body): boolean {
  return bmi(b) >= 18.5
}

/** Tagesziel in kcal, auf 10 gerundet */
export function kcalGoal(b: Body, goal: WeightGoal): number {
  const need = tdee(b)
  let kcal = need + (goal === 'abnehmen' && isMinor(b) ? MINOR_LOSS_DELTA : WEIGHT_GOALS[goal].delta)
  if (goal === 'abnehmen') {
    if (!canLose(b)) kcal = need
    // Nie unter die Sicherheitsgrenze, aber auch nicht über den eigenen Bedarf
    kcal = Math.min(need, Math.max(kcal, MIN_KCAL[b.sex]))
  }
  return Math.round(kcal / 10) * 10
}

/** Ungefähre Gewichtsänderung pro Woche in kg (7.700 kcal ≈ 1 kg) */
export function weeklyChangeKg(b: Body, goal: WeightGoal): number {
  return ((kcalGoal(b, goal) - tdee(b)) * 7) / 7700
}

/** Zahl im deutschen Format, z. B. 2.150 oder 23,4 */
export function formatNumber(n: number, digits = 0): string {
  return new Intl.NumberFormat('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n)
}

/** Eingabe wie „72,5“ in eine Zahl umwandeln */
export function parseNumber(text: string): number {
  return Number(text.replace(',', '.').trim() || NaN)
}

// ---------- Rezepte passend zum Ziel ----------

/** Ungefähre kcal pro Mahlzeit bei drei Mahlzeiten am Tag */
export const perMeal = (kcalGoal: number) => Math.round(kcalGoal / 30) * 10

/** Hat die Person ein Ziel mit berechnetem Tagesziel? */
export const hasKcalGoal = (p?: Profile): p is Profile & { kcalGoal: number; weightGoal: WeightGoal } =>
  !!(p?.nutritionGoal && p.kcalGoal && p.weightGoal)

/**
 * Passt eine Portion zum Ziel?
 * Abnehmen: höchstens eine Mahlzeit und eiweißreich (satt bei weniger kcal).
 * Zunehmen: kräftige Gerichte mit viel Eiweiß. Halten: ungefähr eine Mahlzeit.
 */
export function fitsGoal(recipe: Recipe, profile?: Profile): boolean {
  if (!hasKcalGoal(profile) || recipe.kcal <= 0) return false
  const meal = profile.kcalGoal / 3
  const proteinShare = (recipe.protein * 4) / recipe.kcal // Anteil der kcal aus Eiweiß
  switch (profile.weightGoal) {
    case 'abnehmen': return recipe.kcal >= meal * 0.35 && recipe.kcal <= meal * 1.05 && proteinShare >= 0.2
    case 'zunehmen': return recipe.kcal >= Math.min(meal * 0.8, 600) && proteinShare >= 0.18
    default: return recipe.kcal >= meal * 0.6 && recipe.kcal <= meal * 1.3 && proteinShare >= 0.12
  }
}

/** Kurze Erklärung, welche Rezepte als passend gelten */
export function goalRecipeHint(profile: Profile & { kcalGoal: number; weightGoal: WeightGoal }): string {
  const meal = formatNumber(perMeal(profile.kcalGoal))
  if (profile.weightGoal === 'abnehmen') return `Bis etwa ${meal} kcal pro Portion und viel Eiweiß, damit du satt wirst.`
  if (profile.weightGoal === 'zunehmen') return 'Kräftige Gerichte mit viel Eiweiß. Nimm ruhig eine größere Portion.'
  return `Etwa ${meal} kcal pro Portion, ausgewogen.`
}
