import { getSettings, saveSettings } from '../db/db'

/**
 * Einmalige Einwilligung, bevor Daten an die KI (Anthropic, USA) gehen.
 * `what` sagt, was gesendet wird. Gibt true zurück, wenn zugestimmt wurde (wird gemerkt).
 */
export async function askAiConsent(what: string): Promise<boolean> {
  if ((await getSettings()).aiConsent) return true
  const ok = confirm(
    `Für diese Funktion senden wir ${what} an Anthropic (Claude, USA). Es wird von uns nicht gespeichert. ` +
    'Mehr dazu im Datenschutz. Einverstanden?')
  if (ok) await saveSettings({ aiConsent: true })
  return ok
}
