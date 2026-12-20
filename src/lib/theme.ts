import { useEffect, useState } from 'react'

// Darstellung: System (folgt dem Handy), Hell oder Dunkel. Gemerkt in localStorage,
// damit das Design schon beim Laden stimmt (siehe Skript in index.html).
export type ThemeMode = 'system' | 'hell' | 'dunkel'
const KEY = 'fridgeiq-theme'
// Farbe der Statusleiste = Grün der App im jeweiligen Modus (muss zu --color-brand in index.css passen)
const BAR = { hell: '#0F5C3A', dunkel: '#17694A' }

export function getThemeMode(): ThemeMode {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'hell' || v === 'dunkel' ? v : 'system'
  } catch {
    return 'system'
  }
}

/** Soll gerade dunkel gezeigt werden? */
function isDark(mode: ThemeMode) {
  return mode === 'dunkel' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
}

/** Klasse `dark` setzen und Farbe der Statusleiste anpassen */
export function applyTheme(mode: ThemeMode = getThemeMode()) {
  const dark = isDark(mode)
  document.documentElement.classList.toggle('dark', dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? BAR.dunkel : BAR.hell)
}

export function setThemeMode(mode: ThemeMode) {
  try {
    if (mode === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, mode)
  } catch { /* privater Modus: dann gilt es nur bis zum Neuladen */ }
  applyTheme(mode)
}

/** Aktuellen Modus lesen/ändern; folgt bei „System“ live dem Handy */
export function useThemeMode(): [ThemeMode, (m: ThemeMode) => void] {
  const [mode, setMode] = useState<ThemeMode>(getThemeMode)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return [mode, (m) => { setMode(m); setThemeMode(m) }]
}
