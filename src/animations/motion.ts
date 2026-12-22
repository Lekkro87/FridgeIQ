/**
 * Gemeinsame Grundlagen für alle Animationen.
 */

/** Wie lange eine Zeile zum Wegklappen braucht (ms). Muss zu animations.css passen. */
export const ROW_MS = 240
/** Flugdauer in den Vorrat (ms). Muss zu animations.css passen. */
export const FLY_MS = 450

/** Reserve, falls das Handy kurz ruckelt. Sichtbar ist sie nie, das Element ist da schon weg. */
export const SLACK_MS = 60

/** Hat die Person am Handy "Bewegung reduzieren" eingeschaltet? */
export const reducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

export { springAnim } from '../lib/spring'
