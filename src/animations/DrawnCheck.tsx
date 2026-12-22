/** Haken-Linie von links nach rechts. Gezeichnet wird sie über CSS (animations.css). */
export function DrawnCheck({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path className={className} pathLength={1} d="M4 12.5l5 5L20 6.5" />
    </svg>
  )
}
