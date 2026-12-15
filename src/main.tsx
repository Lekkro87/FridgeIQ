import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { requestPersistentStorage } from './db/db'
// Schriften lokal mitliefern (funktionieren auch offline)
import '@fontsource-variable/fraunces/soft.css'
import '@fontsource-variable/plus-jakarta-sans'
import './index.css'

// Service Worker registrieren → App funktioniert offline und aktualisiert sich selbst
registerSW({ immediate: true })
// iOS bitten, unsere Daten nicht automatisch zu löschen
requestPersistentStorage()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
