import { DoorOpen, KeyRound, Share, Users } from 'lucide-react'
import { useState } from 'react'
import { isInWg } from '../db/db'
import { useMembers, useSettings } from '../lib/hooks'
import { supabase } from '../lib/supabase'
import { CODE_LENGTH, createHousehold, formatCode, joinHousehold, leaveHousehold, normalizeCode } from '../lib/sync'
import { Badge, Button, Group, InputRow, Row, Sheet, useToast } from './ui'

/** Einladung teilen (iPhone: Teilen-Menü, sonst in die Zwischenablage) */
export async function shareInvite(name: string, code: string, toast: (t: string) => void) {
  const url = `${location.origin}/einladung/${code}`
  const text = `Komm in unsere WG „${name}“ auf FridgeIQ! Einladungscode: ${formatCode(code)}`
  if (navigator.share) {
    await navigator.share({ title: 'FridgeIQ', text, url }).catch(() => {})
  } else {
    await navigator.clipboard.writeText(`${text}\n${url}`)
    toast('Einladung kopiert')
  }
}

/** WG-Bereich in den Einstellungen: gründen, beitreten, einladen, verlassen */
export function WgSection() {
  const settings = useSettings()
  const members = useMembers()
  const toast = useToast()
  const [sheet, setSheet] = useState<'gruenden' | 'beitreten' | null>(null)
  if (!supabase || !settings) return null

  if (!isInWg(settings)) {
    return (
      <section>
        <h2 className="mb-2 px-1 text-[22px] font-bold tracking-tight">WG</h2>
        <Group>
          <Row onClick={() => setSheet('gruenden')} leading={<Badge icon={Users} color="bg-brand" />} title="WG gründen" chevron />
          <Row onClick={() => setSheet('beitreten')} leading={<Badge icon={KeyRound} color="bg-[#3B7DD8]" />} title="Einladungscode eingeben" chevron />
        </Group>
        <p className="mt-1.5 px-4 text-[13px] text-muted">
          In einer WG teilt ihr Vorrat, Einkaufsliste und eigene Rezepte. Bei jedem Produkt steht, wem es gehört.
        </p>
        <JoinSheet mode={sheet} onClose={() => setSheet(null)} defaultName={settings.name} />
      </section>
    )
  }

  const leave = async () => {
    if (!confirm('WG wirklich verlassen? Deine eigenen Produkte und Rezepte behältst du, die der anderen verschwinden von diesem Handy.')) return
    try {
      await leaveHousehold()
      toast('Du hast die WG verlassen')
    } catch (e) {
      toast((e as Error).message)
    }
  }

  return (
    <section>
      <h2 className="mb-2 px-1 text-[22px] font-bold tracking-tight">WG „{settings.householdName}“</h2>
      <Group>
        {members.map((m) => (
          <Row key={m.id}
            leading={<span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-brand-soft text-[14px] font-semibold text-brand">{m.name.slice(0, 1).toUpperCase()}</span>}
            title={m.name}
            trailing={m.id === settings.memberId ? <span className="text-[15px] text-muted">Du</span> : undefined}
          />
        ))}
        <Row onClick={() => shareInvite(settings.householdName ?? '', settings.inviteCode ?? '', toast)}
          leading={<Badge icon={Share} color="bg-brand" />} title="Mitbewohner einladen" />
        <Row leading={<Badge icon={KeyRound} color="bg-[#3B7DD8]" />} title="Code"
          trailing={<span className="select-all font-mono text-[15px] text-muted">{formatCode(settings.inviteCode ?? '')}</span>} />
        <Row onClick={leave} leading={<Badge icon={DoorOpen} color="bg-red" />} title={<span className="text-red">WG verlassen</span>} />
      </Group>
      <p className="mt-1.5 px-4 text-[13px] text-muted">
        Vorrat, Einkaufsliste und eigene Rezepte werden live mit allen geteilt. Alle dürfen alles verbrauchen.
      </p>
    </section>
  )
}

/** Sheet zum Gründen bzw. Beitreten */
export function JoinSheet({ mode, onClose, defaultName, defaultCode = '', onDone }: {
  mode: 'gruenden' | 'beitreten' | null; onClose: () => void; defaultName: string; defaultCode?: string; onDone?: () => void
}) {
  const toast = useToast()
  const [wgName, setWgName] = useState('Unsere WG')
  const [name, setName] = useState(defaultName)
  const [code, setCode] = useState(defaultCode)
  const [busy, setBusy] = useState(false)
  const create = mode === 'gruenden'
  const valid = name.trim() && (create ? wgName.trim() : normalizeCode(code).length === CODE_LENGTH)

  const submit = async () => {
    setBusy(true)
    try {
      if (create) await createHousehold(wgName.trim(), name.trim())
      else await joinHousehold(code, name.trim())
      onClose()
      toast(create ? 'WG gegründet. Jetzt Mitbewohner einladen!' : 'Willkommen in der WG!')
      onDone?.()
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={!!mode} onClose={onClose} title={create ? 'WG gründen' : 'WG beitreten'}>
      <Group>
        {create
          ? <InputRow label="Name der WG" value={wgName} onChange={setWgName} maxLength={60} autoFocus />
          : <InputRow label="Code" value={code} onChange={setCode} placeholder="XXXX-XXXX-XXXX" maxLength={16} upper autoFocus />}
        <InputRow label="Dein Name" value={name} onChange={setName} placeholder="z. B. Justus" maxLength={40} />
      </Group>
      <p className="mt-2 px-4 text-[13px] text-muted">
        Dein bisheriger Vorrat, deine Einkaufsliste und deine Rezepte kommen mit in die WG. Du brauchst kein Konto und keine E-Mail.
      </p>
      <Button className="mt-5 w-full" disabled={!valid || busy} onClick={submit}>
        {busy ? 'Einen Moment …' : create ? 'WG gründen' : 'Beitreten'}
      </Button>
    </Sheet>
  )
}
