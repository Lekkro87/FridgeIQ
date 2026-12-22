import { Users } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { isStandalone } from '../components/InstallHint'
import { JoinSheet } from '../components/WgSection'
import { Button } from '../components/ui'
import { isShared } from '../db/db'
import { useSettings } from '../lib/hooks'
import { supabase } from '../lib/supabase'
import { formatCode, normalizeCode } from '../lib/sync'

/** Seite hinter dem Einladungslink: /einladung/ABCD1234 */
export default function Invite() {
  const { code = '' } = useParams()
  const settings = useSettings()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  if (!settings) return null
  const already = settings.inviteCode === normalizeCode(code)
  // Am iPhone speichern Safari und die installierte App getrennt: dort beitreten, wo man die App nutzt
  const iosBrowser = /iPhone|iPad|iPod/.test(navigator.userAgent) && !isStandalone()

  return (
    <div className="pt-safe flex min-h-[80dvh] flex-col items-center justify-center px-8 text-center">
      <span className="grid h-20 w-20 place-items-center rounded-full bg-brand-soft text-brand">
        <Users size={38} strokeWidth={2} />
      </span>
      <h1 className="mt-5 text-[28px] font-bold tracking-tight">
        {already ? `Du bist schon in dieser ${settings.family ? 'Familie' : 'WG'}` : 'Deine Einladung'}
      </h1>
      <p className="mt-2 text-[17px] text-muted">
        {already
          ? 'Vorrat und Einkaufsliste teilst du bereits.'
          : 'Ihr teilt euch Vorrat und Einkaufsliste, in einer WG auch eigene Rezepte.'}
      </p>
      <p className="mt-4 rounded-[10px] bg-card px-4 py-2 font-mono text-[20px] tracking-[0.1em]">{formatCode(code)}</p>

      {iosBrowser && !already && supabase && (
        <p className="mt-5 rounded-2xl bg-card p-3.5 text-left text-[15px] text-muted">
          <b className="text-ink">Tipp fürs iPhone:</b> Safari und die App auf dem Home-Bildschirm speichern getrennt.
          Wenn du FridgeIQ als App nutzt: App öffnen, Einstellungen, „Einladungscode eingeben“ und diesen Code eintippen.
        </p>
      )}

      <div className="mt-8 w-full max-w-xs space-y-2.5">
        {!supabase ? (
          <p className="text-[15px] text-red">Gemeinsames Nutzen ist in dieser Version noch nicht eingerichtet.</p>
        ) : already ? (
          <Button className="w-full" onClick={() => navigate('/kuehlschrank')}>Zum Vorrat</Button>
        ) : (
          <>
            <Button className="w-full" onClick={() => setOpen(true)}>Beitreten</Button>
            {isShared(settings) && (
              <p className="text-[13px] text-muted">Du bist gerade in {settings.family ? 'der Familie' : 'der WG'} „{settings.householdName}“. Beim Beitreten verlässt du sie.</p>
            )}
          </>
        )}
        <Button variant="plain" className="w-full" onClick={() => navigate('/')}>Nicht jetzt</Button>
      </div>

      <JoinSheet mode={open ? 'beitreten' : null} onClose={() => setOpen(false)} defaultName={settings.name}
        defaultCode={formatCode(code)} onDone={() => navigate('/kuehlschrank')} />
    </div>
  )
}
