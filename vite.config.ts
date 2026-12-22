import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import posthog from '@posthog/rollup-plugin'

// Beim Entwickeln (npm run dev) die Vercel-Funktionen unter /api direkt hier ausführen,
// online übernimmt das Vercel.
function apiDev(): Plugin {
  return {
    name: 'api-dev',
    configureServer(server) {
      // Variablen aus .env.local auch für die Funktionen (z. B. ANTHROPIC_API_KEY, falls lokal gesetzt)
      for (const [k, v] of Object.entries(loadEnv(server.config.mode, process.cwd(), ''))) process.env[k] ??= v
      const route = (path: string, file: string, method: 'GET' | 'POST') =>
        server.middlewares.use(path, async (incoming, res) => {
          // Ohne @types/node kennt TypeScript die Felder der Node-Anfrage nicht
          const req = incoming as unknown as AsyncIterable<Uint8Array> & {
            method?: string; originalUrl?: string; headers: Record<string, string | string[] | undefined>
          }
          if (req.method !== method) { res.statusCode = 405; res.end(); return }
          const chunks: Uint8Array[] = []
          for await (const c of req) chunks.push(c)
          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
          const request = new Request(new URL(req.originalUrl ?? '/', 'http://localhost'), {
            method, headers, body: method === 'POST' ? new Blob(chunks as BlobPart[]) : undefined,
          })
          const mod = await server.ssrLoadModule(file)
          const response: Response = await mod[method](request)
          res.statusCode = response.status
          response.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(await response.text())
        })
      route('/api/import', '/api/import.ts', 'GET')
      route('/api/post', '/api/post.ts', 'GET')
      route('/api/receipt', '/api/receipt.ts', 'POST')
      route('/api/fridge', '/api/fridge.ts', 'POST')
      route('/api/recipe', '/api/recipe.ts', 'POST')
      route('/api/abo', '/api/abo.ts', 'POST')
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
    // Quellcode-Zuordnung für lesbare Fehler in PostHog: nur beim Bauen mit Schlüssel (bei Vercel),
    // lokal ohne Schlüssel passiert nichts. Die Maps werden nach dem Hochladen gelöscht (nicht öffentlich).
    ...(process.env.POSTHOG_API_KEY ? [posthog({
      personalApiKey: process.env.POSTHOG_API_KEY,
      projectId: process.env.POSTHOG_PROJECT_ID ?? '409758',
      host: process.env.POSTHOG_HOST ?? 'https://eu.i.posthog.com',
      sourcemaps: { enabled: true, deleteAfterUpload: true, failOnError: false },
    })] : []),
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
