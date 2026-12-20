import { useState } from 'react'
import { AvatarPicker } from '../components/Avatar'
import { Button, Group } from '../components/ui'
import { UsernameField, useUsernameCheck } from '../components/UsernameField'
import { signOut } from '../lib/account'
import { createMyProfile } from '../lib/community'

// Für Konten ohne Benutzernamen (angelegt vor der Community): einmalig Name und Bild wählen.
// Danach geht es automatisch weiter (App.tsx hört auf die Einstellungen).
export default function ProfileSetup() {
  const [username, setUsername] = useState('')
  const [avatar, setAvatar] = useState('preset:1')
  const [blob, setBlob] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const check = useUsernameCheck(username)

  const save = async () => {
    setError('')
    if (check.state === 'empty' || check.state === 'invalid' || check.state === 'taken') return setError(check.message || 'Bitte einen Benutzernamen wählen.')
    setBusy(true)
    try {
      await createMyProfile({ username: check.name, avatar, avatarBlob: blob })
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-lg flex-col px-5">
      <div className="animate-rise flex-1 py-8">
        <h1 className="text-[34px] font-bold leading-tight tracking-tight">Dein Profil</h1>
        <p className="mt-1 text-[17px] text-muted">Wähle einen Benutzernamen und ein Profilbild. Beides sehen andere in der FridgeIQ-Community.</p>
        <p className="mb-1.5 mt-6 px-4 text-[13px] text-muted">Benutzername</p>
        <Group><UsernameField value={username} onChange={setUsername} check={check} autoFocus /></Group>
        <div className="mt-5 rounded-[20px] bg-card px-4 py-4">
          <AvatarPicker value={avatar} onChange={setAvatar} blob={blob} onBlob={setBlob} />
        </div>
        {error && <p className="mt-3 px-1 text-[15px] text-red">{error}</p>}
      </div>
      <div className="pb-3">
        <Button className="w-full" onClick={save} disabled={busy || check.state === 'checking'}>
          {busy ? 'Einen Moment …' : 'Weiter'}
        </Button>
        <button type="button" onClick={() => void signOut()} className="mt-1 min-h-11 w-full text-center text-[15px] text-muted active:opacity-60">
          Abmelden
        </button>
      </div>
    </div>
  )
}
