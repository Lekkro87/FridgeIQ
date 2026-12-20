import { useEffect, useState } from 'react'
import { AvatarPicker } from './Avatar'
import { Button, Group, Sheet, useToast } from './ui'
import { UsernameField, useUsernameCheck } from './UsernameField'
import { avatarImageUrl, updateMyProfile } from '../lib/community'
import { useSettings } from '../lib/hooks'

/** Benutzername und Profilbild ändern (aus den Einstellungen und vom eigenen Profil) */
export function EditProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const settings = useSettings()
  const toast = useToast()
  const [username, setUsername] = useState('')
  const [avatar, setAvatar] = useState('preset:1')
  const [blob, setBlob] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const check = useUsernameCheck(username, settings?.username)
  const existing = settings ? avatarImageUrl({ avatar: 'upload', avatar_path: settings.avatarPath }) : undefined

  // Beim Öffnen mit den aktuellen Werten starten
  useEffect(() => {
    if (!open || !settings) return
    setUsername(settings.username ?? '')
    setAvatar(settings.avatar ?? 'preset:1')
    setBlob(null)
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const save = async () => {
    setError('')
    if (check.state === 'empty' || check.state === 'invalid' || check.state === 'taken') return setError(check.message || 'Bitte einen Benutzernamen wählen.')
    setBusy(true)
    try {
      await updateMyProfile({ username: check.name, avatar, avatarBlob: blob })
      toast('Profil gespeichert')
      onClose()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Profil bearbeiten">
      <div className="rounded-[20px] bg-card px-4 py-4">
        <AvatarPicker value={avatar} onChange={setAvatar} blob={blob} onBlob={setBlob} existingUrl={existing} />
      </div>
      <p className="mb-1.5 mt-5 px-4 text-[13px] text-muted">Benutzername</p>
      <Group><UsernameField value={username} onChange={setUsername} check={check} /></Group>
      {error && <p className="mt-2 px-1 text-[15px] text-red">{error}</p>}
      <Button className="mt-4 w-full" onClick={save} disabled={busy || check.state === 'checking'}>
        {busy ? 'Wird gespeichert …' : 'Speichern'}
      </Button>
    </Sheet>
  )
}

