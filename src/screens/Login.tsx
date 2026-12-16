import { BellRing, ChefHat, ChevronLeft, MailCheck, ScanLine, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../components/ui'
import { isValidEmail, PENDING_LOGIN_KEY as STORAGE_KEY, sendCode, verifyCode, type CodeType } from '../lib/account'

// Anmelden bzw. Konto erstellen: E-Mail eingeben → Code aus der E-Mail eingeben
// (oder in der E-Mail auf den Link tippen). Neue Adressen bekommen automatisch ein Konto.

const FEATURES: [LucideIcon, string, string][] = [
  [ScanLine, 'Einkauf scannen', 'Barcode scannen, das Ablaufdatum merken wir uns.'],
  [BellRing, 'Rechtzeitig erinnert', 'Du siehst sofort, was bald weg muss.'],
  [ChefHat, 'Passende Rezepte', 'Kochen mit dem, was schon da ist.'],
]

// Damit man nach dem Nachschauen im Postfach nicht von vorn anfangen muss
// (iPhone beendet installierte Apps im Hintergrund manchmal)
const RESEND_SECONDS = 60
interface Pending { email: string; type: CodeType; sentAt: number }

function loadPending(): Pending | null {
  try {
    const p = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Pending | null
    return p && Date.now() - p.sentAt < 60 * 60 * 1000 ? p : null
  } catch {
    return null
  }
}

export default function Login() {
  const [pending, setPending] = useState<Pending | null>(loadPending)
  const [email, setEmail] = useState(pending?.email ?? '')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now())

  // Sekunden bis „Neuen Code senden“ wieder geht (Supabase erlaubt einen Code pro Minute)
  const wait = pending ? Math.max(0, Math.ceil((pending.sentAt + RESEND_SECONDS * 1000 - now) / 1000)) : 0
  useEffect(() => {
    if (!wait) return
    const t = setTimeout(() => setNow(Date.now()), 1000)
    return () => clearTimeout(t)
  }, [wait, now])

  const send = async (address: string) => {
    setError('')
    setBusy(true)
    try {
      const type = await sendCode(address)
      const p = { email: address, type, sentAt: Date.now() }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(p))
      setPending(p)
      setNow(Date.now())
      setCode('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const onEmail = (e: FormEvent) => {
    e.preventDefault()
    const address = email.trim().toLowerCase()
    if (!isValidEmail(address)) return setError('Bitte eine gültige E-Mail-Adresse eingeben.')
    void send(address)
  }

  const onCode = async (e: FormEvent) => {
    e.preventDefault()
    if (!pending) return
    setError('')
    setBusy(true)
    try {
      await verifyCode(pending.email, code, pending.type)
      localStorage.removeItem(STORAGE_KEY)
      // Weiter geht's automatisch, sobald die Anmeldung da ist (App.tsx)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  const back = () => {
    localStorage.removeItem(STORAGE_KEY)
    setPending(null)
    setError('')
  }

  if (pending) {
    return (
      <form onSubmit={onCode} className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-lg flex-col px-5">
        <div>
          <button type="button" onClick={back} className="-ml-2 flex h-11 items-center gap-0.5 pr-4 text-[17px] text-brand active:opacity-60">
            <ChevronLeft size={28} strokeWidth={2.2} /> Andere E-Mail
          </button>
        </div>
        <div key="code" className="animate-rise flex flex-1 flex-col justify-center">
          <MailCheck size={44} strokeWidth={1.8} className="text-brand" />
          <h1 className="mt-4 text-[30px] font-bold leading-tight tracking-tight">Schau in dein Postfach</h1>
          <p className="mt-2 text-[17px] text-muted">
            Wir haben eine E-Mail an <span className="font-semibold text-ink [overflow-wrap:anywhere]">{pending.email}</span> geschickt.
            Gib den Code daraus ein oder tippe in der E-Mail auf den Link.
          </p>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 10))}
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Code aus der E-Mail"
            placeholder="Code"
            autoFocus
            className="mt-6 w-full rounded-[14px] bg-card px-4 py-3.5 text-center text-[28px] font-semibold tracking-[0.25em] tabular-nums outline-none placeholder:tracking-normal placeholder:text-faint"
          />
          {error && <p className="mt-2 px-1 text-[15px] text-red">{error}</p>}
        </div>
        <div className="space-y-1 pb-3 pt-4">
          <Button type="submit" className="w-full" disabled={busy || code.length < 6}>{busy ? 'Einen Moment …' : 'Anmelden'}</Button>
          <button type="button" disabled={busy || wait > 0} onClick={() => void send(pending.email)}
            className="h-11 w-full text-[17px] text-brand active:opacity-60 disabled:text-faint">
            {wait > 0 ? `Neuen Code senden (${wait} s)` : 'Neuen Code senden'}
          </button>
          <p className="text-center text-[13px] text-muted">Keine E-Mail da? Schau auch im Spam-Ordner nach.</p>
        </div>
      </form>
    )
  }

  return (
    <form onSubmit={onEmail} noValidate className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-lg flex-col px-5">
      <div key="email" className="animate-rise flex flex-1 flex-col justify-center py-6">
        <img src="/icon-512.png" alt="" className="h-20 w-20 rounded-[20px]" />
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
        <label htmlFor="email" className="mb-2 block px-1 text-[15px] text-muted">Anmelden oder Konto erstellen</label>
        <input
          id="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          placeholder="E-Mail-Adresse"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-[14px] bg-card px-4 py-3.5 text-[17px] outline-none placeholder:text-faint"
        />
        {error && <p className="mt-2 px-1 text-[15px] text-red">{error}</p>}
        <Button type="submit" className="mt-3 w-full" disabled={busy}>{busy ? 'Wird gesendet …' : 'Weiter'}</Button>
        <p className="mt-3 text-center text-[13px] text-muted">Kein Passwort nötig: Du bekommst einen Code per E-Mail.</p>
      </div>
    </form>
  )
}
