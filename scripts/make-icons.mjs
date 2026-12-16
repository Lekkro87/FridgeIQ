// Erzeugt das Logo (favicon.svg) und alle App-Icons (PNG) aus einer SVG-Vorlage.
// Motiv: Scan-Rahmen um eine Tomate („SCAN. PLAN. ENJOY.“).
// Aufruf: npm run icons
import sharp from 'sharp'
import { writeFileSync, mkdirSync } from 'node:fs'

const GREEN = '#0F5C3A' // Waldgrün (Hauptfarbe der App)
const LIME = '#B7E36B' // Lindgrün (Akzent): Stiel und Kelchblätter
const TOMATO = '#E5483B'
const WHITE = '#FFFFFF'

/** Kelch der Tomate als Stern mit 5 Spitzen, flach gedrückt */
function calyx(cx, cy, outer, inner, squash) {
  const pts = []
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const r = i % 2 === 0 ? outer : inner
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a) * squash).toFixed(1)}`)
  }
  return `M${pts.join(' L')} Z`
}

// scale < 1 verkleinert das Motiv (für „maskable“ Icons, die Android rund zuschneidet)
function svg({ rounded = false, scale = 1 } = {}) {
  const t = `translate(256 256) scale(${scale}) translate(-256 -256)`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="${GREEN}"/>
  <g transform="${t}">
    <g fill="none" stroke="${WHITE}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round">
      <path d="M102 176 V142 Q102 102 142 102 H176"/>
      <path d="M336 102 H370 Q410 102 410 142 V176"/>
      <path d="M102 336 V370 Q102 410 142 410 H176"/>
      <path d="M410 336 V370 Q410 410 370 410 H336"/>
    </g>
    <ellipse cx="256" cy="276" rx="100" ry="90" fill="${TOMATO}"/>
    <ellipse cx="218" cy="248" rx="24" ry="14" fill="${WHITE}" opacity="0.3" transform="rotate(-35 218 248)"/>
    <path d="${calyx(256, 196, 56, 16, 0.55)}" fill="${LIME}" stroke="${LIME}" stroke-width="6" stroke-linejoin="round"/>
    <rect x="249" y="152" width="14" height="44" rx="7" fill="${LIME}"/>
  </g>
</svg>`
}

// Version im Dateinamen: Handys und Browser speichern App-Symbole sehr lange zwischen.
// Bei neuem Logo VERSION erhöhen und die Namen in index.html, vite.config.ts und den Screens anpassen.
const VERSION = 'v2'

mkdirSync('public/icons', { recursive: true })
writeFileSync(`public/icons/logo-${VERSION}.svg`, svg({ rounded: true }))
writeFileSync('public/favicon.svg', svg({ rounded: true })) // Standardname, falls ein Browser danach fragt

const jobs = [
  [`public/icons/icon-192-${VERSION}.png`, 192, svg({ rounded: true })],
  [`public/icons/icon-512-${VERSION}.png`, 512, svg({ rounded: true })],
  [`public/icons/icon-maskable-512-${VERSION}.png`, 512, svg({ scale: 0.78 })],
  [`public/icons/apple-touch-icon-${VERSION}.png`, 180, svg()], // iOS rundet selbst ab
  ['public/apple-touch-icon.png', 180, svg()], // Standardname für iOS
]
for (const [file, size, s] of jobs) {
  await sharp(Buffer.from(s)).resize(size, size).png().toFile(file)
  console.log('✓', file)
}
