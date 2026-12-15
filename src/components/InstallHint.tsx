import { Compass, Share, SquarePlus, Sparkles, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { saveSettings } from '../db/db'
import { useSettings } from '../lib/hooks'
import { Button, Group, Row, Sheet } from './ui'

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
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const onInvite = pathname.startsWith('/einladung')

  useEffect(() => {
    // Auf der Einladungsseite stört er: dort steht ein eigener Hinweis
    if (settings && settings.onboardingDone && !settings.installHintDismissed && !isStandalone() && !onInvite) setOpen(true)
  }, [settings, onInvite])

  const close = () => {
    setOpen(false)
    saveSettings({ installHintDismissed: true })
  }

  return (
    <Sheet open={open} onClose={close} title="Als App installieren">
      <p className="mb-3 px-1 text-[15px] text-muted">So wird FridgeIQ zur richtigen App auf deinem iPhone, mit eigenem Icon und im Vollbild.</p>
      <InstallSteps />
      <Button className="mt-5 w-full" onClick={close}>Alles klar</Button>
    </Sheet>
  )
}

const STEPS: [LucideIcon, React.ReactNode][] = [
  [Compass, <>Diese Seite in <b>Safari</b> öffnen</>],
  [Share, <>Unten auf <b>Teilen</b> tippen</>],
  [SquarePlus, <><b>„Zum Home-Bildschirm“</b> wählen</>],
  [Sparkles, <>Auf <b>Hinzufügen</b> tippen, fertig</>],
]

export function InstallSteps() {
  return (
    <Group>
      {STEPS.map(([Icon, text], i) => (
        <Row key={i}
          leading={<span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[8px] bg-fill text-brand"><Icon size={18} strokeWidth={2.2} /></span>}
          title={<span className="text-[16px]">{text}</span>}
        />
      ))}
    </Group>
  )
}
