// Rezept-Mengen auf eine andere Portionenzahl umrechnen.
// Beispiel: „200 g“ bei 2 → 4 Portionen wird „400 g“, „1/2 Stk“ wird „1 Stk“.
// Angaben ohne Zahl („nach Geschmack“, „etwas“) bleiben, wie sie sind.

// Zahl (auch „1/2“ oder „1,5“), danach optional ein Wort als Einheit
const AMOUNT = /(\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?)(\s*)([A-Za-zÄÖÜäöüß]+)?/g

// Einheiten mit eigener Mehrzahl
const PLURAL: Record<string, string> = { Dose: 'Dosen', Zehe: 'Zehen', Kugel: 'Kugeln', Scheibe: 'Scheiben' }
const SINGULAR = Object.fromEntries(Object.entries(PLURAL).map(([one, many]) => [many, one]))

export function scaleAmount(amount: string, factor: number): string {
  if (factor === 1) return amount
  return amount.replace(AMOUNT, (_m, num: string, space: string, unit = '') => {
    const value = num.includes('/')
      ? Number(num.split('/')[0]) / Number(num.split('/')[1])
      : parseFloat(num.replace(',', '.'))
    const scaled = value * factor
    const word = scaled > 1 ? PLURAL[unit] ?? unit : SINGULAR[unit] ?? unit
    return formatNumber(scaled, unit) + space + word
  })
}

/** Sinnvoll runden: Gramm auf 5er/10er, Stück & Löffel auf Viertel (als ¼ ½ ¾) */
function formatNumber(v: number, unit: string): string {
  if (/^(g|ml)$/i.test(unit) && v >= 10) {
    const step = v >= 200 ? 10 : 5
    return String(Math.round(v / step) * step)
  }
  if (/^(kg|l)$/i.test(unit)) return String(Math.round(v * 10) / 10).replace('.', ',')
  const q = Math.max(0.25, Math.round(v * 4) / 4)
  const whole = Math.floor(q)
  const frac = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[q - whole] ?? ''
  if (!whole) return frac
  return frac ? `${whole} ${frac}` : String(whole)
}
