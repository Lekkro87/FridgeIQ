import { useCallback, useEffect, useState } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router'
import { communityEnabled } from './lib/community'
import { AnimationLayer } from './animations/AnimationLayer'
import { BottomNav } from './components/BottomNav'
import { LevelWatcher } from './components/LevelWatcher'
import { InstallHint } from './components/InstallHint'
import { PageTransition } from './components/PageTransition'
import { LogoSplash } from './components/LogoSplash'
import { useThemeMode } from './lib/theme'
import { Button, ToastProvider } from './components/ui'
import { saveSettings } from './db/db'
import { billingEnabled, refreshPlan } from './lib/billing'
import { useAuthStatus } from './lib/account'
import { useSettings } from './lib/hooks'
import { startSync } from './lib/sync'
import Community, { PostPage } from './screens/Community'
import Diary from './screens/Diary'
import { Offers, Order } from './screens/DemoScreens'
import Fridge from './screens/Fridge'
import Home from './screens/Home'
import { Bildnachweise, Datenschutz, Impressum, Nutzung, Widerruf } from './screens/Legal'
import Invite from './screens/Invite'
import Login from './screens/Login'
import NewPost from './screens/NewPost'
import Onboarding from './screens/Onboarding'
import Plans from './screens/Plans'
import ProfileSetup from './screens/ProfileSetup'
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
import UserProfile from './screens/UserProfile'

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
  // Hell/Dunkel: bei „System“ dem Handy folgen (der Schalter selbst liegt in den Einstellungen)
  useThemeMode()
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

const LEGAL_ROUTES = [
  <Route key="i" path="/impressum" element={<Impressum />} />,
  <Route key="d" path="/datenschutz" element={<Datenschutz />} />,
  <Route key="n" path="/nutzung" element={<Nutzung />} />,
  <Route key="w" path="/widerruf" element={<Widerruf />} />,
  <Route key="b" path="/bildnachweise" element={<Bildnachweise />} />,
]

function AppContent() {
  const settings = useSettings()
  const { pathname } = useLocation()

  // In einer WG: mit den Mitbewohnern abgleichen
  useEffect(() => {
    startSync().catch((e) => console.warn('WG-Abgleich nicht gestartet', e))
  }, [])

  const auth = useAuthStatus()
  const [loginOpen, setLoginOpen] = useState(false)

  // Abo aus der Datenbank holen: nach dem Anmelden, beim Zurückkehren in die App und
  // wenn die lokale Kopie fehlt (z. B. nach „Alle Daten löschen“)
  const planMissing = billingEnabled && !settings?.plan
  useEffect(() => {
    if (!billingEnabled || auth !== 'signedIn') return
    const run = () => { if (document.visibilityState === 'visible') void refreshPlan() }
    run()
    document.addEventListener('visibilitychange', run)
    return () => document.removeEventListener('visibilitychange', run)
  }, [auth, planMissing])

  // Datenbank oder Anmeldung lädt noch
  if (!settings || auth === 'loading') return <div className="min-h-dvh bg-bg" />

  // Link „Passwort vergessen“ aus der Mail geöffnet
  if (auth === 'recovery') return <ResetPassword />

  // Ohne Konto geht es nicht weiter (außer Supabase ist gar nicht eingerichtet).
  // Ausnahme: ein geteilter Community-Beitrag lässt sich ohne Anmeldung ansehen.
  if (auth === 'signedOut') {
    if (!loginOpen && communityEnabled && /^\/community\/beitrag\/[0-9a-f-]{36}$/i.test(pathname)) {
      return (
        <ToastProvider>
          <Routes><Route path="/community/beitrag/:id" element={<PostPage signedIn={false} onLoginNeeded={() => setLoginOpen(true)} />} /></Routes>
        </ToastProvider>
      )
    }
    // Rechtstexte müssen auch ohne Anmeldung lesbar sein
    if (/^\/(impressum|datenschutz|nutzung|widerruf|bildnachweise)$/.test(pathname)) {
      return <Routes>{LEGAL_ROUTES}</Routes>
    }
    // Rückkehr von Stripe in einen Browser ohne Anmeldung (z. B. iPhone: App vom Home-Bildschirm)
    if (!loginOpen && pathname === '/abo' && new URLSearchParams(location.search).has('checkout')) {
      return (
        <div className="pt-safe mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 px-6 text-center">
          <h1 className="text-[28px] font-bold">Zurück zur App</h1>
          <p className="text-[17px] text-muted">Du kannst dieses Fenster schließen und FridgeIQ wieder öffnen. Dort wird dein Abo angezeigt, sobald Stripe es bestätigt hat.</p>
          <Button variant="secondary" onClick={() => setLoginOpen(true)}>Hier anmelden</Button>
        </div>
      )
    }
    return <Login />
  }

  // Ältere Konten ohne Benutzernamen: erst Name und Profilbild wählen
  if (communityEnabled && settings.communityMissing && !settings.username) return <ProfileSetup />

  // Nach der ersten Anmeldung: Startfragen
  if (!settings.profileDone) return <Onboarding />

  // Danach einmalig der Rundgang (überspringbar)
  if (settings.tourPending) {
    return <Tour onClose={() => void saveSettings({ tourPending: false })} />
  }

  return (
    <ToastProvider>
      <AnimationLayer>
      <LevelWatcher />
      <ScrollToTop />
      <main className="mx-auto min-h-dvh max-w-lg pb-28">
        <PageTransition><Routes>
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
          <Route path="/impressum" element={<Impressum />} />
          <Route path="/datenschutz" element={<Datenschutz />} />
          <Route path="/nutzung" element={<Nutzung />} />
          <Route path="/widerruf" element={<Widerruf />} />
          <Route path="/bildnachweise" element={<Bildnachweise />} />
          <Route path="/rundgang" element={<TourPage />} />
          {communityEnabled && (
            <>
              <Route path="/community" element={<Community />} />
              <Route path="/community/neu" element={<NewPost />} />
              <Route path="/community/beitrag/:id" element={<PostPage />} />
              <Route path="/community/beitrag/:id/bearbeiten" element={<NewPost />} />
              <Route path="/profil" element={<UserProfile />} />
              <Route path="/profil/:username" element={<UserProfile />} />
            </>
          )}
          <Route path="*" element={<Home />} />
        </Routes></PageTransition>
      </main>
      <BottomNav />
      {/* Nicht über den Rundgang legen */}
      {pathname !== '/rundgang' && <InstallHint />}
      </AnimationLayer>
    </ToastProvider>
  )
}
