import { Check, Loader2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cleanUsername, isUsernameFree, usernameProblem } from '../lib/community'

export type UsernameState = 'empty' | 'invalid' | 'checking' | 'free' | 'taken' | 'error'

/**
 * Prüft den Benutzernamen beim Tippen: erst das Format, dann (kurz verzögert) beim Server, ob er frei ist.
 * `own` = der aktuelle eigene Name (der zählt immer als frei).
 */
export function useUsernameCheck(raw: string, own?: string): { name: string; state: UsernameState; message: string } {
  const name = cleanUsername(raw)
  const problem = name ? usernameProblem(name) : null
  const [result, setResult] = useState<{ name: string; state: 'free' | 'taken' | 'error'; message?: string }>()

  useEffect(() => {
    if (!name || problem || name === own) return
    let cancelled = false
    const t = setTimeout(async () => {
      try {
        const free = await isUsernameFree(name)
        if (!cancelled) setResult({ name, state: free ? 'free' : 'taken' })
      } catch (e) {
        if (!cancelled) setResult({ name, state: 'error', message: (e as Error).message })
      }
    }, 400)
    return () => { cancelled = true; clearTimeout(t) }
  }, [name, problem, own])

  if (!name) return { name, state: 'empty', message: '' }
  if (problem) return { name, state: 'invalid', message: problem }
  if (name === own) return { name, state: 'free', message: 'Das ist dein aktueller Name.' }
  if (result?.name !== name) return { name, state: 'checking', message: 'Wird geprüft …' }
  if (result.state === 'free') return { name, state: 'free', message: 'Der Name ist frei.' }
  if (result.state === 'taken') return { name, state: 'taken', message: 'Dieser Benutzername ist schon vergeben.' }
  return { name, state: 'error', message: result.message ?? 'Prüfung nicht möglich.' }
}

/** Eingabefeld „@benutzername“ mit Anzeige, ob der Name frei ist */
export function UsernameField({ value, onChange, check, autoFocus }: {
  value: string; onChange: (v: string) => void
  check: ReturnType<typeof useUsernameCheck>; autoFocus?: boolean
}) {
  const ok = check.state === 'free'
  const bad = check.state === 'invalid' || check.state === 'taken' || check.state === 'error'
  return (
    <div>
      <label className="flex min-h-[52px] items-center px-4">
        <span className="sr-only">Benutzername</span>
        <span className="text-[17px] text-muted">@</span>
        <input value={value} onChange={(e) => onChange(e.target.value.replace(/\s/g, ''))} autoFocus={autoFocus}
          placeholder="benutzername" maxLength={21} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username"
          className="min-w-0 flex-1 bg-transparent py-3 pl-0.5 text-[17px] outline-none placeholder:text-faint" />
        {check.state === 'checking' && <Loader2 size={18} className="animate-spin text-muted" />}
        {ok && <Check size={20} strokeWidth={2.6} className="text-brand" />}
        {bad && <X size={20} strokeWidth={2.6} className="text-red" />}
      </label>
      {check.message && (
        <p className={`px-4 pb-2 text-[13px] ${bad ? 'text-red' : ok ? 'text-brand' : 'text-muted'}`}>{check.message}</p>
      )}
    </div>
  )
}
