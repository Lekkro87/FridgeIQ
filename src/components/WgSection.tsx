import { DoorOpen, Heart, KeyRound, Lock, Share, Users } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { wgAllowed } from '../data/plans'
import { isShared } from '../db/db'
import { useMembers, useSettings } from '../lib/hooks'
import { supabase } from '../lib/supabase'
import { CODE_LENGTH, createFamily, createHousehold, formatCode, joinHousehold, leaveHousehold, normalizeCode } from '../lib/sync'
import { Badge, Button, Group, InputRow, Row, Sheet, useToast } from './ui'

/** Einladung teilen (iPhone: Teilen-Menü, sonst in die Zwischenablage) */
export async function shareInvite(name: string, code: string, family: boolean, toast: (t: string) => void) {
  const url = `${location.origin}/einladung/${code}`
  const text = `Komm in unsere ${family ? 'Familie' : 'WG'} „${name}“ auf FridgeIQ! Einladungscode: ${formatCode(code)}`
  if (navigator.share) {
    await navigator.share({ title: 'FridgeIQ', text, url }).catch(() => {})
  } else {
    await navigator.clipboard.writeText(`${text}\n${url}`)
    toast('Einladung kopiert')
  }
}

/** Familie und WG in den Einstellungen: gründen, beitreten, einladen, verlassen */
export function WgSection() {
  const settings = useSettings()
  const members = useMembers()
  const toast = useToast()
  const navigate = useNavigate()
  const [sheet, setSheet] = useState<Mode | null>(null)
  if (!supabase || !settings) return null

  if (!isShared(settings)) {
    const locked = !wgAllowed(settings.plan)
    return (
      <section>
        <h2 className="mb-2 px-1 text-[22px] font-bold tracking-tight">Gemeinsam nutzen</h2>
        <Group>
          <Row onClick={() => setSheet('familie')} leading={<Badge icon={Heart} color="bg-brand" />}
            title="Familie gründen" subtitle="Alles gehört allen, bis zu 6 Personen" chevron />
          <Row onClick={() => (locked ? navigate('/abo') : setSheet('gruenden'))}
            leading={<Badge icon={locked ? Lock : Users} color={locked ? 'bg-amber' : 'bg-brand'} />}
            title="WG gründen" subtitle={locked ? 'Nur mit Premium' : 'Mit „Wem gehört das?“ und Rezepten'} chevron />
          <Row onClick={() => setSheet('beitreten')} leading={<Badge icon={KeyRound} color="bg-[#3B7DD8]" />} title="Einladungscode eingeben" chevron />
        </Group>
        <p className="mt-1.5 px-4 text-[13px] text-muted">
          Ihr teilt Vorrat und Einkaufsliste. In einer WG steht zusätzlich bei jedem Produkt, wem es gehört, und ihr teilt eigene Rezepte.
        </p>
        <JoinSheet mode={sheet} onClose={() => setSheet(null)} defaultName={settings.name} />
      </section>
    )
  }

  const family = !!settings.family
  const kind = family ? 'Familie' : 'WG'
  const leave = async () => {
    const keep = family
      ? 'Vorrat, Einkaufsliste und deine Rezepte behältst du als Kopie.'
      : 'Deine eigenen Produkte und Rezepte behältst du, die der anderen verschwinden von diesem Handy.'
    if (!confirm(`${kind} wirklich verlassen? ${keep}`)) return
    try {
      await leaveHousehold()
      toast(`Du hast die ${kind} verlassen`)
    } catch (e) {
      toast((e as Error).message)
    }
  }

  return (
    <section>
      <h2 className="mb-2 px-1 text-[22px] font-bold tracking-tight">{kind} „{settings.householdName}“</h2>
      <Group>
        {members.map((m) => (
          <Row key={m.id}
            leading={<span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-brand-soft text-[14px] font-semibold text-brand">{m.name.slice(0, 1).toUpperCase()}</span>}
            title={m.name}
            trailing={m.id === settings.memberId ? <span className="text-[15px] text-muted">Du</span> : undefined}
          />
        ))}
        <Row onClick={() => shareInvite(settings.householdName ?? '', settings.inviteCode ?? '', family, toast)}
          leading={<Badge icon={Share} color="bg-brand" />} title={family ? 'Familie einladen' : 'Mitbewohner einladen'} />
        <Row leading={<Badge icon={KeyRound} color="bg-[#3B7DD8]" />} title="Code"
          trailing={<span className="select-all font-mono text-[15px] text-muted">{formatCode(settings.inviteCode ?? '')}</span>} />
        <Row onClick={leave} leading={<Badge icon={DoorOpen} color="bg-red" />} title={<span className="text-red">{kind} verlassen</span>} />
      </Group>
      <p className="mt-1.5 px-4 text-[13px] text-muted">
        {family
          ? 'Vorrat und Einkaufsliste werden live geteilt (bis zu 6 Personen). Eigene Rezepte bleiben bei dir.'
          : 'Vorrat, Einkaufsliste und eigene Rezepte werden live mit allen geteilt. Alle dürfen alles verbrauchen.'}
      </p>
    </section>
  )
}

type Mode = 'familie' | 'gruenden' | 'beitreten'

/** Sheet zum Gründen bzw. Beitreten */
export function JoinSheet({ mode, onClose, defaultName, defaultCode = '', onDone }: {
  mode: Mode | null; onClose: () => void; defaultName: string; defaultCode?: string; onDone?: () => void
}) {
  const toast = useToast()
  const [ownName, setOwnName] = useState<string>()
  const [name, setName] = useState(defaultName)
  const [code, setCode] = useState(defaultCode)
  const [busy, setBusy] = useState(false)
  const family = mode === 'familie'
  const create = mode === 'gruenden' || family
  const groupName = ownName ?? (family ? 'Unsere Familie' : 'Unsere WG')
  const valid = name.trim() && (create ? groupName.trim() : normalizeCode(code).length === CODE_LENGTH)

  const submit = async () => {
    setBusy(true)
    try {
      let joinedFamily = false
      if (family) await createFamily(groupName.trim(), name.trim())
      else if (create) await createHousehold(groupName.trim(), name.trim())
      else joinedFamily = await joinHousehold(code, name.trim())
      onClose()
      toast(family ? 'Familie gegründet. Jetzt einladen!'
        : create ? 'WG gegründet. Jetzt Mitbewohner einladen!'
        : joinedFamily ? 'Willkommen in der Familie!' : 'Willkommen in der WG!')
      onDone?.()
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={!!mode} onClose={onClose} title={family ? 'Familie gründen' : create ? 'WG gründen' : 'Beitreten'}>
      <Group>
        {create
          ? <InputRow label={family ? 'Name der Familie' : 'Name der WG'} value={groupName} onChange={setOwnName} maxLength={60} autoFocus />
          : <InputRow label="Code" value={code} onChange={setCode} placeholder="XXXX-XXXX-XXXX" maxLength={16} upper autoFocus />}
        <InputRow label="Dein Name" value={name} onChange={setName} placeholder="z. B. Justus" maxLength={40} />
      </Group>
      <p className="mt-2 px-4 text-[13px] text-muted">
        Dein bisheriger Vorrat und deine Einkaufsliste kommen mit und werden mit allen geteilt.{' '}
        {family ? 'Deine Rezepte bleiben bei dir.'
          : create ? 'Deine eigenen Rezepte teilst du mit der WG.'
          : 'In einer WG teilst du auch deine eigenen Rezepte.'}
      </p>
      <Button className="mt-5 w-full" disabled={!valid || busy} onClick={submit}>
        {busy ? 'Einen Moment …' : family ? 'Familie gründen' : create ? 'WG gründen' : 'Beitreten'}
      </Button>
    </Sheet>
  )
}
