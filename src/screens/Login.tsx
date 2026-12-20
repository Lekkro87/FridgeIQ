import { BellRing, ChefHat, Eye, EyeOff, ScanLine, type LucideIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { AvatarPicker } from '../components/Avatar'
import { Button, Group, Segmented } from '../components/ui'
import { UsernameField, useUsernameCheck } from '../components/UsernameField'
import { Link } from 'react-router'
import { LegalLinks } from './Legal'
import { linkErrorCode } from '../lib/supabase'
import { communityEnabled, isUsernameFree } from '../lib/community'
import { isValidEmail, MIN_PASSWORD, requestPasswordReset, signIn, signUp } from '../lib/account'

// Anmelden oder Konto erstellen mit E-Mail und Passwort.
// Nach dem Anmelden geht es automatisch weiter (App.tsx hört auf den Anmeldestatus).

const FEATURES: [LucideIcon, string, string][] = [
  [ScanLine, 'Einkauf scannen', 'Barcode scannen, das Ablaufdatum merken wir uns.'],
  [BellRing, 'Rechtzeitig erinnert', 'Du siehst sofort, was bald weg muss.'],
  [ChefHat, 'Passende Rezepte', 'Kochen mit dem, was schon da ist.'],
]

type Mode = 'signup' | 'login' | 'reset'

export default function Login() {
  const [mode, setMode] = useState<Mode>('signup')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(
    linkErrorCode ? 'Der Link ist abgelaufen oder wurde schon benutzt. Fordere unter „Passwort vergessen?“ einen neuen an.' : '')
  const [info, setInfo] = useState('')
  // Nur bei „Konto erstellen“: Benutzername und Profilbild (Pflicht: Benutzername)
  const [username, setUsername] = useState('')
  const [avatar, setAvatar] = useState('preset:1')
  const [avatarBlob, setAvatarBlob] = useState<Blob | null>(null)
  const [agreed, setAgreed] = useState(false) // 14+ und Datenschutz/Nutzungsbedingungen
  const check = useUsernameCheck(username)
  const needsName = mode === 'signup' && communityEnabled

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setInfo('')
    const address = email.trim().toLowerCase()
    if (!isValidEmail(address)) return setError('Bitte eine gültige E-Mail-Adresse eingeben.')
    if (mode === 'reset') {
      setBusy(true)
      try {
        await requestPasswordReset(address)
        setInfo('Wenn es für diese Adresse ein Konto gibt, ist eine Mail mit einem Link unterwegs. Schau auch im Spam-Ordner nach.')
      } catch (err) {
        setError((err as Error).message)
      } finally {
        setBusy(false)
      }
      return
    }
    if (mode === 'signup' && password.length < MIN_PASSWORD) {
      return setError(`Das Passwort braucht mindestens ${MIN_PASSWORD} Zeichen.`)
    }
    if (!password) return setError('Bitte dein Passwort eingeben.')
    if (mode === 'signup' && !agreed) return setError('Bitte bestätige unten, dass du mindestens 14 Jahre alt bist und die Texte gelesen hast.')
    if (needsName) {
      if (check.state === 'empty' || check.state === 'invalid') return setError(check.message || 'Bitte einen Benutzernamen wählen.')
      if (check.state === 'taken') return setError(check.message)
    }
    setBusy(true)
    try {
      if (mode === 'login') await signIn(address, password)
      else if (needsName && (await isUsernameFree(check.name).catch(() => null)) === false) {
        return setError('Dieser Benutzername ist schon vergeben.')
      } else if ((await signUp(address, password, needsName ? { username: check.name, avatar, avatarBlob } : undefined)) === 'confirm') {
        setInfo('Fast geschafft: Bestätige deine E-Mail-Adresse über den Link in der Mail, dann kannst du dich anmelden.')
      }
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const switchMode = (m: Mode) => {
    setMode(m)
    setError('')
    setInfo('')
  }

  return (
    <form onSubmit={submit} noValidate className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-lg flex-col px-5">
      <div className="animate-rise flex flex-1 flex-col justify-center py-6">
        <img src="/icons/icon-512-v2.png" alt="" className="h-20 w-20 rounded-[20px]" />
        <h1 className="mt-5 text-[34px] font-bold leading-tight tracking-tight">Willkommen bei FridgeIQ</h1>
        <p className="mt-1 text-[17px] text-muted">Weniger wegwerfen, mehr Geld sparen.</p>
        <div className="mt-8 space-y-5">
          {FEATURES.map(([Icon, title, text]) => (
            <div key={title} className="flex items-start gap-4">
              <Icon size={28} strokeWidth={1.9} className="mt-0.5 shrink-0 text-brand" />
              <span>
                <span className="block text-[17px] font-semibold">{title}</span>
                <span className="text-[15px] text-muted">{text}</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="pb-3">
        {mode === 'reset' ? (
          <p className="text-[15px] text-muted">Gib deine E-Mail-Adresse ein. Wir schicken dir einen Link, mit dem du ein neues Passwort wählst.</p>
        ) : (
          <Segmented<Mode> value={mode} onChange={switchMode}
            options={[{ value: 'signup', label: 'Konto erstellen' }, { value: 'login', label: 'Anmelden' }]} />
        )}
        <Group className="mt-3">
          <label className={`flex min-h-[52px] items-center px-4 ${mode === 'reset' ? '' : 'border-b border-line'}`}>
            <span className="sr-only">E-Mail-Adresse</span>
            <input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" placeholder="E-Mail-Adresse"
              value={email} onChange={(e) => setEmail(e.target.value)}
              className="min-w-0 flex-1 bg-transparent py-3 text-[17px] outline-none placeholder:text-faint" />
          </label>
          {mode !== 'reset' && <label className="flex min-h-[52px] items-center gap-2 px-4">
            <span className="sr-only">Passwort</span>
            <input type={showPassword ? 'text' : 'password'} autoCapitalize="none"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              placeholder={mode === 'signup' ? `Passwort (mind. ${MIN_PASSWORD} Zeichen)` : 'Passwort'}
              value={password} onChange={(e) => setPassword(e.target.value)}
              className="min-w-0 flex-1 bg-transparent py-3 text-[17px] outline-none placeholder:text-faint" />
            <button type="button" onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Passwort verbergen' : 'Passwort zeigen'}
              className="-mr-2 grid h-11 w-11 shrink-0 place-items-center text-muted active:opacity-60">
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </label>}
        </Group>
        {needsName && (
          <div className="mt-3">
            <Group>
              <UsernameField value={username} onChange={setUsername} check={check} />
            </Group>
            <p className="mt-1 px-1 text-[13px] text-muted">So siehst du in der Community aus. Name und Bild kannst du später ändern.</p>
            <div className="mt-3 rounded-[20px] bg-card px-4 py-4">
              <AvatarPicker value={avatar} onChange={setAvatar} blob={avatarBlob} onBlob={setAvatarBlob} />
            </div>
          </div>
        )}
        {mode === 'signup' && (
          <label className="mt-3 flex items-start gap-3 px-1 text-[14px]">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#0F5C3A]" />
            <span>Ich bin mindestens 14 Jahre alt und habe den <Link to="/datenschutz" className="text-brand underline">Datenschutz</Link> und die <Link to="/nutzung" className="text-brand underline">Nutzungsbedingungen</Link> gelesen.</span>
          </label>
        )}
        {error && <p role="alert" className="mt-2 px-1 text-[15px] text-red">{error}</p>}
        {info && <p className="mt-2 px-1 text-[15px] text-brand">{info}</p>}
        <Button type="submit" className="mt-3 w-full" disabled={busy}>
          {busy ? 'Einen Moment …' : mode === 'signup' ? 'Konto erstellen' : mode === 'login' ? 'Anmelden' : 'Link senden'}
        </Button>
        {mode === 'login' && (
          <button type="button" onClick={() => switchMode('reset')}
            className="mt-1 min-h-11 w-full text-center text-[15px] text-brand active:opacity-60">Passwort vergessen?</button>
        )}
        {mode === 'reset' && (
          <button type="button" onClick={() => switchMode('login')}
            className="mt-1 min-h-11 w-full text-center text-[15px] text-brand active:opacity-60">Zurück zur Anmeldung</button>
        )}
        {mode === 'signup' && (
          <p className="mt-3 text-center text-[13px] text-muted">Passwort vergessen? Bei „Anmelden“ gibt es dafür einen Link.</p>
        )}
        <LegalLinks className="mt-2" />
      </div>
    </form>
  )
}
