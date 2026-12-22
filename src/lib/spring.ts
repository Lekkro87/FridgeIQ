/** Feder von x nach target (Antwortzeit ca. 0,3 s). Gibt eine Funktion zum Abbrechen zurück. */
export function springAnim(x0: number, target: number, v0: number, damping: number, onUpdate: (x: number) => void, done?: () => void) {
  const w = (2 * Math.PI) / 0.3, k = w * w, c = 2 * damping * w
  let x = x0, v = v0, last = performance.now(), id = 0
  const step = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30); last = now
    v += (-k * (x - target) - c * v) * dt
    x += v * dt
    if (Math.abs(x - target) < 0.5 && Math.abs(v) < 10) { onUpdate(target); done?.(); return }
    onUpdate(x)
    id = requestAnimationFrame(step)
  }
  id = requestAnimationFrame(step)
  return () => cancelAnimationFrame(id)
}
