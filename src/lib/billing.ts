import { getSettings, saveSettings } from '../db/db'
import { supabase } from './supabase'

// Echtes Abo über Stripe (Testmodus). Eingeschaltet mit VITE_STRIPE_ENABLED=1, sonst bleibt die Demo.
// Ohne bezahltes Abo gilt Basis, Premium nur mit Zahlung. settings.plan ist nur eine Kopie
// dessen, was in der Datenbank steht (Tabelle subscriptions, schreiben kann nur der Server).

export const billingEnabled = import.meta.env.VITE_STRIPE_ENABLED === '1' && !!supabase

export const TEST_CARD = '4242 4242 4242 4242'

/** Status, bei denen das Abo nutzbar ist (past_due: Zahlung offen, Stripe versucht es noch) */
const ACTIVE = ['active', 'trialing', 'past_due']

/** Abo aus der Datenbank holen. Ohne Internet bleibt der zuletzt bekannte Stand. */
export async function refreshPlan() {
  if (!billingEnabled) return
  const { data: { session } } = await supabase!.auth.getSession()
  if (!session) return
  const { data, error } = await supabase!.from('subscriptions')
    .select('plan,period,status,current_period_end,cancel_at_period_end').maybeSingle()
  if (error) {
    console.warn('Abo nicht geladen', error)
    if (!(await getSettings()).plan) await saveSettings({ plan: 'basis' })
    return
  }
  const paid = data?.plan && ACTIVE.includes(data.status) ? data : null
  await saveSettings({
    plan: paid?.plan ?? 'basis',
    planPeriod: paid?.period,
    subscription: paid
      ? {
          plan: paid.plan, period: paid.period, end: paid.current_period_end ?? undefined,
          cancelAtEnd: paid.cancel_at_period_end, paymentProblem: paid.status === 'past_due',
        }
      : undefined,
  })
}

/** Server-Aufruf. Bei 'checkout' und 'portal' kommt die Adresse der Stripe-Seite zurück. */
export async function billing(action: 'checkout' | 'portal' | 'sync' | 'cancel', extra: object = {}): Promise<{ url?: string }> {
  const { data: { session } } = await supabase!.auth.getSession()
  if (!session) throw new Error('Bitte melde dich an.')
  const res = await fetch('/api/abo', {
    method: 'POST',
    headers: { authorization: `Bearer ${session.access_token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ action, ...extra }),
  }).catch(() => {
    throw new Error('Keine Verbindung. Bist du online?')
  })
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string }
  if (!res.ok) throw new Error(data.error ?? 'Das hat gerade nicht geklappt.')
  return data
}
