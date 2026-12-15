import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Vite-Konfiguration: React, Tailwind und das PWA-Plugin
// (erzeugt Manifest + Service Worker für Offline-Nutzung).
export default defineConfig({
  // Die App wird komplett offline gespeichert, ein großes JS-Bündel ist hier kein Problem
  build: { chunkSizeWarningLimit: 800 },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'FridgeIQ',
        short_name: 'FridgeIQ',
        description: 'SCAN. PLAN. ENJOY. – Weniger Lebensmittelverschwendung, mehr Geld sparen.',
        lang: 'de',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F5EFE4',
        theme_color: '#F5EFE4',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Alles für den Offline-Betrieb vorab speichern – inkl. Scanner-Engine (.wasm)
        globPatterns: ['**/*.{js,css,html,svg,png,wasm,webmanifest}', '**/*-latin-*.woff2'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: '/index.html',
        runtimeCaching: [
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
