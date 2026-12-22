import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { SLACK_MS } from './motion'

type Action = { label: string; onClick: () => void }
type Message = { id: number; text: string; action?: Action; leaving?: boolean }
const LEAVE_MS = 200

const Context = createContext<(text: string, action?: Action) => void>(() => {})
export const useToast = () => useContext(Context)

/** Wie der ToastProvider in ui.tsx, nur blendet die Meldung am Ende weich aus. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Message | null>(null)
  const show = useCallback((text: string, action?: Action) => setToast((old) => ({ id: (old?.id ?? 0) + 1, text, action })), [])

  useEffect(() => {
    if (!toast) return
    const { id, leaving, action } = toast
    const timer = setTimeout(
      () => setToast((t) => (t?.id !== id ? t : leaving ? null : { ...t, leaving: true })),
      leaving ? LEAVE_MS + SLACK_MS : action ? 5000 : 2600,
    )
    return () => clearTimeout(timer)
  }, [toast])

  return (
    <Context.Provider value={show}>
      {children}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[60] flex justify-center px-4">
          {/* Eigene Hülle fürs Ausblenden, damit sich die beiden Animationen nicht überschreiben. */}
          <div key={toast.id} className="anim-toast" data-leaving={toast.leaving || undefined} role="status">
            <div className={`animate-rise flex max-w-md items-center gap-3 rounded-full bg-ink/95 py-2 pl-5 pr-2 text-bg shadow-float ${toast.leaving ? '' : 'pointer-events-auto'}`}>
              <span className="py-1 text-[15px]">{toast.text}</span>
              {toast.action ? (
                <button
                  type="button" className="shrink-0 rounded-full bg-bg/20 px-3.5 py-1.5 text-[15px] font-semibold"
                  onClick={() => { toast.action?.onClick(); setToast((t) => (t?.id === toast.id ? { ...t, leaving: true } : t)) }}
                >
                  {toast.action.label}
                </button>
              ) : <span className="w-2" />}
            </div>
          </div>
        </div>
      )}
    </Context.Provider>
  )
}
