import { Compass, Share, SquarePlus, Sparkles, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { saveSettings } from '../db/db'
import { useSettings } from '../lib/hooks'
import { Button, Sheet } from './ui'

/** Läuft die App bereits als installierte App (vom Home-Bildschirm)? */
export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/** Hinweis „So installierst du FridgeIQ“ – nur im Browser, nicht in der installierten App */
export function InstallHint() {
  const settings = useSettings()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (settings && settings.onboardingDone && !settings.installHintDismissed && !isStandalone()) setOpen(true)
  }, [settings])

  const close = () => {
    setOpen(false)
    saveSettings({ installHintDismissed: true })
  }

  return (
    <Sheet open={open} onClose={close} title="Als App installieren">
      <InstallSteps />
      <Button className="mt-5 w-full" onClick={close}>Alles klar!</Button>
    </Sheet>
  )
}

const STEPS: [LucideIcon, React.ReactNode][] = [
  [Compass, <>Öffne diese Seite in <b>Safari</b></>],
  [Share, <>Tippe unten auf <b>Teilen</b></>],
  [SquarePlus, <>Wähle <b>„Zum Home-Bildschirm“</b></>],
  [Sparkles, <>Tippe auf <b>Hinzufügen</b>, fertig!</>],
]

export function InstallSteps() {
  return (
    <div>
      <p className="mb-4 text-braun">So wird FridgeIQ zur richtigen App auf deinem iPhone, mit eigenem Icon und im Vollbild.</p>
      <ol className="divide-y divide-linie/70 rounded-[1.5rem] bg-white px-4 shadow-card">
        {STEPS.map(([Icon, text], i) => (
          <li key={i} className="flex items-center gap-3.5 py-3.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gruen-hell text-wald">
              <Icon size={20} strokeWidth={2.2} />
            </span>
            <span className="text-[15px]"><span className="font-bold text-braun-hell">{i + 1}.</span> {text}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
