import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import { BottomNav } from './components/BottomNav'
import { InstallHint } from './components/InstallHint'
import { ToastProvider } from './components/ui'
import { useSettings } from './lib/hooks'
import Fridge from './screens/Fridge'
import Home from './screens/Home'
import Onboarding from './screens/Onboarding'
import RecipeDetail from './screens/RecipeDetail'
import Recipes from './screens/Recipes'
import Scan from './screens/Scan'
import Settings from './screens/Settings'
import Shopping from './screens/Shopping'

/** Bei jedem Seitenwechsel nach oben scrollen */
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function App() {
  const settings = useSettings()

  // Datenbank lädt noch
  if (!settings) return <div className="min-h-dvh bg-beige" />

  // Beim ersten Start: Onboarding
  if (!settings.onboardingDone) return <Onboarding />

  return (
    <ToastProvider>
      <ScrollToTop />
      <main className="mx-auto min-h-dvh max-w-lg pb-32">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/kuehlschrank" element={<Fridge />} />
          <Route path="/scan" element={<Scan />} />
          <Route path="/rezepte" element={<Recipes />} />
          <Route path="/rezepte/:id" element={<RecipeDetail />} />
          <Route path="/einkauf" element={<Shopping />} />
          <Route path="/einstellungen" element={<Settings />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <BottomNav />
      <InstallHint />
    </ToastProvider>
  )
}
