import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Beim Entwickeln (npm run dev) die Vercel-Funktion /api/import direkt hier ausführen,
// online übernimmt das Vercel.
function apiDev(): Plugin {
  return {
    name: 'api-dev',
    configureServer(server) {
      server.middlewares.use('/api/import', async (req, res) => {
        const mod = await server.ssrLoadModule('/api/import.ts')
        const response: Response = await mod.GET(new Request(new URL(req.originalUrl ?? '/', 'http://localhost')))
        res.statusCode = response.status
        response.headers.forEach((v, k) => res.setHeader(k, v))
        res.end(await response.text())
      })
    },
  }
}

// Vite-Konfiguration: React, Tailwind und das PWA-Plugin
// (erzeugt Manifest + Service Worker für Offline-Nutzung).
export default defineConfig({
  // Die App wird komplett offline gespeichert, ein großes JS-Bündel ist hier kein Problem
  build: { chunkSizeWarningLimit: 800 },
  plugins: [
    react(),
    tailwindcss(),
    apiDev(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'icons/*'],
      manifest: {
        name: 'FridgeIQ',
        short_name: 'FridgeIQ',
        description: 'SCAN. PLAN. ENJOY. – Weniger Lebensmittelverschwendung, mehr Geld sparen.',
        lang: 'de',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F6F5F1',
        theme_color: '#F6F5F1',
        icons: [
          // Dateinamen mit Version, damit Handys das neue App-Symbol laden (siehe scripts/make-icons.mjs)
          { src: '/icons/icon-192-v2.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512-v2.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512-v2.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Alles für den Offline-Betrieb vorab speichern – inkl. Scanner-Engine (.wasm)
        globPatterns: ['**/*.{js,css,html,svg,png,wasm,webmanifest}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // Rezeptfotos (Unsplash): einmal angesehen, danach auch offline da
            urlPattern: /^https:\/\/images\.unsplash\.com\/.*/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'rezeptbilder',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 60 },
            },
          },
          {
            // Produktbilder von Open Food Facts zwischenspeichern
            urlPattern: /^https:\/\/images\.openfoodfacts\.org\/.*/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'produktbilder',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 60 },
            },
          },
        ],
      },
    }),
  ],
})
