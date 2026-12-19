import { Eye, EyeOff } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button, Group } from '../components/ui'
import { cancelPasswordReset, finishPasswordReset, MIN_PASSWORD } from '../lib/account'

// Neues Passwort setzen, nachdem man den Link aus der „Passwort vergessen“-Mail geöffnet hat.
// Danach geht es automatisch in die App (App.tsx hört auf den Anmeldestatus).

export default function ResetPassword() {
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (password.length < MIN_PASSWORD) return setError(`Das Passwort braucht mindestens ${MIN_PASSWORD} Zeichen.`)
    if (password !== again) return setError('Die beiden Passwörter sind nicht gleich.')
    setBusy(true)
    try {
      await finishPasswordReset(password)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  const field = 'min-w-0 flex-1 bg-transparent py-3 text-[17px] outline-none placeholder:text-faint'
  return (
    <form onSubmit={submit} noValidate className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-5">
      <h1 className="text-[34px] font-bold leading-tight tracking-tight">Neues Passwort</h1>
      <p className="mt-1 text-[17px] text-muted">Wähle ein neues Passwort für dein Konto. Auf deinen anderen Geräten wirst du danach abgemeldet.</p>
      <Group className="mt-6">
        <label className="flex min-h-[52px] items-center gap-2 border-b border-line px-4">
          <span className="sr-only">Neues Passwort</span>
          <input type={show ? 'text' : 'password'} autoComplete="new-password" autoCapitalize="none"
            placeholder={`Neues Passwort (mind. ${MIN_PASSWORD} Zeichen)`} value={password}
            onChange={(e) => setPassword(e.target.value)} className={field} />
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Passwort verbergen' : 'Passwort zeigen'}
            className="-mr-2 grid h-11 w-11 shrink-0 place-items-center text-muted active:opacity-60">
            {show ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </label>
        <label className="flex min-h-[52px] items-center px-4">
          <span className="sr-only">Passwort wiederholen</span>
          <input type={show ? 'text' : 'password'} autoComplete="new-password" autoCapitalize="none"
            placeholder="Passwort wiederholen" value={again} onChange={(e) => setAgain(e.target.value)} className={field} />
        </label>
      </Group>
      {error && <p className="mt-2 px-1 text-[15px] text-red">{error}</p>}
      <Button type="submit" className="mt-3 w-full" disabled={busy}>{busy ? 'Einen Moment …' : 'Passwort speichern'}</Button>
      <button type="button" onClick={() => void cancelPasswordReset()}
        className="mt-3 min-h-11 text-center text-[15px] text-muted active:opacity-60">Abbrechen</button>
    </form>
  )
}
