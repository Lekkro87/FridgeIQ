import { useEffect, useState } from 'react'

/**
 * Kurze Logo-Animation beim Öffnen der App: Scan-Rahmen zeichnet sich,
 * die Tomate poppt auf, dann blendet alles aus. Dezent (ca. 1,8 s).
 * Bei „weniger Bewegung“ (prefers-reduced-motion) gibt es nur ein kurzes Einblenden.
 */
export function LogoSplash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t1 = setTimeout(() => setLeaving(true), reduced ? 500 : 1600)
    const t2 = setTimeout(onDone, reduced ? 700 : 1900)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [onDone])

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-brand transition-opacity duration-300 ${leaving ? 'opacity-0' : 'opacity-100'}`}
    >
      <svg viewBox="0 0 512 512" className="splash-logo h-32 w-32">
        {/* Scan-Rahmen: vier Ecken zeichnen sich */}
        <g fill="none" stroke="#FFFFFF" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round">
          <path className="splash-corner" pathLength={1} d="M102 176 V142 Q102 102 142 102 H176" />
          <path className="splash-corner" pathLength={1} d="M336 102 H370 Q410 102 410 142 V176" />
          <path className="splash-corner" pathLength={1} d="M102 336 V370 Q102 410 142 410 H176" />
          <path className="splash-corner" pathLength={1} d="M410 336 V370 Q410 410 370 410 H336" />
        </g>
        {/* Tomate */}
        <g className="splash-tomato">
          <ellipse cx="256" cy="276" rx="100" ry="90" fill="#E5483B" />
          <ellipse cx="218" cy="248" rx="24" ry="14" fill="#FFFFFF" opacity="0.3" transform="rotate(-35 218 248)" />
          <path d="M256.0 165.2 L265.4 188.9 L309.3 186.5 L271.2 198.7 L288.9 220.9 L256.0 204.8 L223.1 220.9 L240.8 198.7 L202.7 186.5 L246.6 188.9 Z" fill="#B7E36B" stroke="#B7E36B" strokeWidth="6" strokeLinejoin="round" />
          <rect x="249" y="152" width="14" height="44" rx="7" fill="#B7E36B" />
        </g>
      </svg>
    </div>
  )
}
