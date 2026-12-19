import { useCallback, useEffect, useState } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router'
import { BottomNav } from './components/BottomNav'
import { InstallHint } from './components/InstallHint'
import { LogoSplash } from './components/LogoSplash'
import { ToastProvider } from './components/ui'
import { saveSettings } from './db/db'
import { useAuthStatus } from './lib/account'
import { useSettings } from './lib/hooks'
import { startSync } from './lib/sync'
import Diary from './screens/Diary'
import { Offers, Order, Pro } from './screens/DemoScreens'
import Fridge from './screens/Fridge'
import Home from './screens/Home'
import Invite from './screens/Invite'
import Login from './screens/Login'
import Onboarding from './screens/Onboarding'
import Plans from './screens/Plans'
import RecipeDetail from './screens/RecipeDetail'
import Receipt from './screens/Receipt'
import Recipes from './screens/Recipes'
import ResetPassword from './screens/ResetPassword'
import Scan from './screens/Scan'
import Settings from './screens/Settings'
import Shopping from './screens/Shopping'
import MealPlan from './screens/MealPlan'
import Stats from './screens/Stats'
import Tour from './screens/Tour'

/** Bei jedem Seitenwechsel nach oben scrollen */
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

/** Rundgang als eigene Seite (aus den Einstellungen) */
function TourPage() {
  const navigate = useNavigate()
  return <Tour onClose={() => navigate(-1)} />
}

export default function App() {
  // Logo-Animation bei jedem Öffnen der App, liegt über allen Seiten
  const [splash, setSplash] = useState(true)
  const endSplash = useCallback(() => setSplash(false), [])
  return (
    <>
      <AppContent />
      {splash && <LogoSplash onDone={endSplash} />}
    </>
  )
}

function AppContent() {
  const settings = useSettings()
  const { pathname } = useLocation()

  // In einer WG: mit den Mitbewohnern abgleichen
  useEffect(() => {
    startSync().catch((e) => console.warn('WG-Abgleich nicht gestartet', e))
  }, [])

  const auth = useAuthStatus()

  // Datenbank oder Anmeldung lädt noch
  if (!settings || auth === 'loading') return <div className="min-h-dvh bg-bg" />

  // Link „Passwort vergessen“ aus der Mail geöffnet
  if (auth === 'recovery') return <ResetPassword />

  // Ohne Konto geht es nicht weiter (außer Supabase ist gar nicht eingerichtet)
  if (auth === 'signedOut') return <Login />

  // Nach der ersten Anmeldung: Startfragen
  if (!settings.profileDone) return <Onboarding />

  // Danach einmalig der Rundgang (überspringbar)
  if (settings.tourPending) {
    return <Tour onClose={() => void saveSettings({ tourPending: false })} />
  }

  return (
    <ToastProvider>
      <ScrollToTop />
      <main className="mx-auto min-h-dvh max-w-lg pb-28">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/kuehlschrank" element={<Fridge />} />
          <Route path="/scan" element={<Scan />} />
          <Route path="/rezepte" element={<Recipes />} />
          <Route path="/rezepte/:id" element={<RecipeDetail />} />
          <Route path="/einkauf" element={<Shopping />} />
          <Route path="/tagebuch" element={<Diary />} />
          <Route path="/rechnung" element={<Receipt />} />
          <Route path="/kuehlschrankfoto" element={<Receipt fridge />} />
          <Route path="/einstellungen" element={<Settings />} />
          <Route path="/einladung/:code" element={<Invite />} />
          <Route path="/ziel" element={<Onboarding goalOnly />} />
          <Route path="/abo" element={<Plans />} />
          <Route path="/statistik" element={<Stats />} />
          <Route path="/wochenplan" element={<MealPlan />} />
          <Route path="/bestellen" element={<Order />} />
          <Route path="/rabatte" element={<Offers />} />
          <Route path="/pro" element={<Pro />} />
          <Route path="/rundgang" element={<TourPage />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <BottomNav />
      {/* Nicht über den Rundgang legen */}
      {pathname !== '/rundgang' && <InstallHint />}
    </ToastProvider>
  )
}
