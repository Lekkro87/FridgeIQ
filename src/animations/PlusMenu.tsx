import { Children, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { reducedMotion, springAnim } from './motion'

const CLOSE_MS = 160

/**
 * Menü, das aus dem Plus-Knopf wächst. Muss NEBEN <nav> stehen, nicht darin
 * (der Milchglas-Effekt von .glass würde es sonst einsperren).
 *
 * page: ändert sich beim Wechsel ins Untermenü, dann kommen die Einträge neu.
 */
export function PlusMenu({ open, onClose, page = '', children }: { open: boolean; onClose: () => void; page?: string; children: ReactNode }) {
  const [mounted, setMounted] = useState(open)
  const card = useRef<HTMLDivElement>(null)
  if (open && !mounted) setMounted(true)

  useEffect(() => {
    if (open) return
    const timer = setTimeout(() => setMounted(false), CLOSE_MS)
    return () => clearTimeout(timer)
  }, [open])

  useLayoutEffect(() => {
    const element = card.current
    if (!open || !element || reducedMotion()) return
    const grow = (v: number) => { element.style.transform = `scale(${0.2 + 0.8 * (v / 100)})` }
    grow(0)
    // Läuft in 0 bis 100, weil springAnim für Pixel-Werte gebaut ist.
    const stop = springAnim(0, 100, 0, 0.82, grow)
    return () => { stop(); element.style.transform = '' }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!mounted) return null
  const items = Children.toArray(children)
  return (
    <>
      <div className="anim-scrim fixed inset-0 z-30 bg-black/35" data-closing={!open || undefined} onClick={onClose} />
      <div className="pointer-events-none fixed inset-x-0 z-[65] flex justify-center px-4" style={{ bottom: 'calc(var(--nav-h, 64px) + 24px)' }}>
        <div
          ref={card} data-closing={!open || undefined} inert={!open}
          className="anim-menu pointer-events-auto w-full max-w-sm overflow-hidden rounded-[22px] bg-card shadow-float"
        >
          {items.map((item, i) => (
            // Unterster Eintrag zuerst, er liegt am nächsten beim Plus.
            <div key={`${page}-${i}`} className="anim-menu-item group/swipe" style={{ '--i': items.length - 1 - i } as React.CSSProperties}>
              {item}<span className="hidden" />
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
