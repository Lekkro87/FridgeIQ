import { useEffect, useState } from 'react'

/**
 * Logo-Animation beim Öffnen der App (ca. 2,6 s):
 * Scan-Rahmen zeichnet sich → Tomate fällt hinein → Scan-Strahl läuft darüber →
 * Funken, Name und Slogan blenden ein → alles blendet aus.
 * Bei „weniger Bewegung“ (prefers-reduced-motion) steht das Logo nur kurz still.
 */
export function LogoSplash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t1 = setTimeout(() => setLeaving(true), reduced ? 600 : 2500)
    const t2 = setTimeout(onDone, reduced ? 800 : 2850)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [onDone])

  // Funken, die nach dem Aufprall der Tomate nach außen fliegen
  const sparks = [
    [-150, -110], [150, -100], [-170, 20], [170, 30], [-110, 130], [120, 125], [0, -165],
  ]

  return (
    <div
      aria-hidden="true"
      className={`theme-light splash-bg fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden transition-opacity duration-300 ${leaving ? 'opacity-0' : 'opacity-100'}`}
    >
      {/* Leuchtende Ringe hinter dem Logo */}
      <span className="splash-ring" style={{ animationDelay: '1.0s' }} />
      <span className="splash-ring" style={{ animationDelay: '1.25s' }} />

      <svg viewBox="0 0 512 512" className="relative h-[min(72vw,320px)] w-[min(72vw,320px)] overflow-visible">
        {/* Funken */}
        {sparks.map(([dx, dy], i) => (
          <circle key={i} cx="256" cy="290" r={i % 2 ? 7 : 10} fill={i % 3 === 0 ? '#FFFFFF' : '#B7E36B'}
            className="splash-spark" style={{ ['--dx' as string]: `${dx}px`, ['--dy' as string]: `${dy}px` }} />
        ))}

        {/* Scan-Rahmen: vier Ecken zeichnen sich, blitzen beim Scan lindgrün auf */}
        <g fill="none" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" className="splash-frame">
          <path className="splash-corner" pathLength={1} d="M102 176 V142 Q102 102 142 102 H176" />
          <path className="splash-corner" pathLength={1} d="M336 102 H370 Q410 102 410 142 V176" />
          <path className="splash-corner" pathLength={1} d="M102 336 V370 Q102 410 142 410 H176" />
          <path className="splash-corner" pathLength={1} d="M410 336 V370 Q410 410 370 410 H336" />
        </g>

        {/* Tomate fällt hinein und federt */}
        <g className="splash-tomato">
          <ellipse cx="256" cy="276" rx="100" ry="90" fill="#E5483B" />
          <ellipse cx="218" cy="248" rx="24" ry="14" fill="#FFFFFF" opacity="0.3" transform="rotate(-35 218 248)" />
          <path d="M256.0 165.2 L265.4 188.9 L309.3 186.5 L271.2 198.7 L288.9 220.9 L256.0 204.8 L223.1 220.9 L240.8 198.7 L202.7 186.5 L246.6 188.9 Z" fill="#B7E36B" stroke="#B7E36B" strokeWidth="6" strokeLinejoin="round" />
          <rect x="249" y="152" width="14" height="44" rx="7" fill="#B7E36B" />
        </g>

        {/* Scan-Strahl läuft einmal von oben nach unten */}
        <rect className="splash-scan" x="96" y="96" width="320" height="12" rx="6" fill="#B7E36B" />
      </svg>

      <div className="splash-word mt-2 text-[40px] font-bold tracking-tight text-white">FridgeIQ</div>
      <div className="splash-tag mt-1 text-[14px] font-semibold tracking-[0.22em] text-lime">SCAN. PLAN. ENJOY.</div>
    </div>
  )
}
