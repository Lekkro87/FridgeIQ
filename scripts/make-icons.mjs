// Erzeugt alle App-Icons (PNG) aus einer SVG-Vorlage.
// Aufruf: npm run icons
import sharp from 'sharp'
import { writeFileSync, mkdirSync } from 'node:fs'

const GREEN = '#4C8B5A'
const DARK = '#2F5D3A'
const CREAM = '#F6F1E7'
const BROWN = '#7B5537'
const TOMATO = '#D9483B'

// scale < 1 verkleinert das Motiv (für "maskable" Icons, die Android rund zuschneidet)
function svg({ rounded = false, scale = 1 } = {}) {
  const t = `translate(256 256) scale(${scale}) translate(-256 -256)`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="${GREEN}"/>
  <g transform="${t}">
    <!-- Kühlschrank -->
    <rect x="150" y="84" width="196" height="340" rx="40" fill="${CREAM}"/>
    <rect x="150" y="196" width="196" height="12" fill="${GREEN}"/>
    <rect x="304" y="120" width="16" height="52" rx="8" fill="${BROWN}"/>
    <rect x="304" y="232" width="16" height="92" rx="8" fill="${BROWN}"/>
    <!-- Tomate -->
    <circle cx="336" cy="370" r="78" fill="${TOMATO}"/>
    <ellipse cx="308" cy="346" rx="20" ry="13" fill="#fff" opacity="0.35" transform="rotate(-30 308 346)"/>
    <path d="M336 300 l14 -24 l4 26 l26 -6 l-20 18 l20 16 l-28 -4 l-16 22 l-6 -26 l-26 6 l18 -18 l-16 -18 l26 6 z" fill="${DARK}"/>
  </g>
</svg>`
}

mkdirSync('public', { recursive: true })
writeFileSync('public/favicon.svg', svg({ rounded: true }))

const jobs = [
  ['public/icon-192.png', 192, svg({ rounded: true })],
  ['public/icon-512.png', 512, svg({ rounded: true })],
  ['public/icon-maskable-512.png', 512, svg({ scale: 0.78 })],
  ['public/apple-touch-icon.png', 180, svg()], // iOS rundet selbst ab
]
for (const [file, size, s] of jobs) {
  await sharp(Buffer.from(s)).resize(size, size).png().toFile(file)
  console.log('✓', file)
}
