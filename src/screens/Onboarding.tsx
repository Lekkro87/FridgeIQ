import { BellRing, ChefHat, Leaf, ScanLine, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../components/ui'
import { saveSettings } from '../db/db'
import { loadDemoData } from '../lib/demo'
import type { Household } from '../types'

// Kurzes Onboarding (überspringbar): Name, Haushalt, optional Ziel
const HOUSEHOLDS: { key: Household; label: string; emoji: string }[] = [
  { key: 'allein', label: 'Allein', emoji: '🙋' },
  { key: 'wg', label: 'WG', emoji: '🏠' },
  { key: 'familie', label: 'Familie', emoji: '👨‍👩‍👧' },
]
const GOALS = ['Weniger wegwerfen', 'Geld sparen', 'Gesünder essen', 'Kochen lernen', 'Mealprep']
const FEATURES: [LucideIcon, string, string][] = [
  [ScanLine, 'Scannen', 'Einkauf in Sekunden erfassen'],
  [BellRing, 'Erinnern', 'Wir sagen dir, was bald abläuft'],
  [ChefHat, 'Kochen', 'Rezepte aus dem, was du hast'],
]

export default function Onboarding() {
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [household, setHousehold] = useState<Household>('allein')
  const [goal, setGoal] = useState<string>()

  const finish = (demo = false) => {
    saveSettings({ name: name.trim(), household, goal, onboardingDone: true })
    if (demo) loadDemoData()
  }

  return (
    <div className="pt-safe pb-safe relative mx-auto flex min-h-dvh max-w-lg flex-col overflow-hidden px-6">
      {/* Dekorative Kreise */}
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gruen-hell" />
      <div className="pointer-events-none absolute -left-20 top-64 h-40 w-40 rounded-full bg-kakao" />

      <div className="relative flex justify-end pt-1">
        <button className="rounded-xl px-3 py-2 text-sm font-bold text-braun" onClick={() => finish()}>Überspringen</button>
      </div>

      {step === 0 && (
        <div key="0" className="animate-rise relative flex flex-1 flex-col justify-center">
          <img src="/icon-512.png" alt="" className="h-24 w-24 rounded-[1.6rem] shadow-float" />
          <h1 className="font-display mt-7 text-[3.2rem] font-semibold leading-none">FridgeIQ</h1>
          <p className="mt-3 text-sm font-extrabold tracking-[0.22em] text-gruen">SCAN. PLAN. ENJOY.</p>
          <p className="mt-4 text-lg leading-snug text-braun">Weniger Lebensmittelverschwendung,<br />mehr Geld sparen.</p>
          <div className="mt-9 space-y-3">
            {FEATURES.map(([Icon, title, text]) => (
              <div key={title} className="flex items-center gap-4 rounded-[1.5rem] bg-white p-3.5 shadow-card">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-wald text-white"><Icon size={22} strokeWidth={2.2} /></span>
                <span><span className="block font-bold">{title}</span><span className="text-sm text-braun">{text}</span></span>
              </div>
            ))}
          </div>
        </div>
      )}

      {step === 1 && (
        <div key="1" className="animate-rise relative flex flex-1 flex-col justify-center">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-braun-hell">Schritt 1 von 2</p>
          <h2 className="font-display mt-1 text-[2.4rem] font-semibold leading-tight">Wie heißt du?</h2>
          <input
            autoFocus
            className="mt-5 rounded-2xl bg-white px-5 py-4 text-xl font-semibold shadow-card outline-none ring-gruen placeholder:font-normal placeholder:text-braun-hell focus:ring-2"
            placeholder="Dein Vorname"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <h2 className="font-display mt-10 text-2xl font-semibold">Wie wohnst du?</h2>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {HOUSEHOLDS.map((h) => (
              <button key={h.key} onClick={() => setHousehold(h.key)}
                className={`rounded-[1.5rem] p-4 text-center shadow-card transition ${household === h.key ? 'bg-wald text-white' : 'bg-white'}`}>
                <div className="text-3xl">{h.emoji}</div>
                <div className="mt-1.5 font-bold">{h.label}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 2 && (
        <div key="2" className="animate-rise relative flex flex-1 flex-col justify-center">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-braun-hell">Schritt 2 von 2</p>
          <h2 className="font-display mt-1 text-[2.4rem] font-semibold leading-tight">Was ist dir wichtig?</h2>
          <p className="mt-2 text-braun">Optional, du kannst das auch überspringen.</p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {GOALS.map((g) => (
              <button key={g} onClick={() => setGoal(goal === g ? undefined : g)}
                className={`flex items-center gap-1.5 rounded-full px-4 py-3 font-bold shadow-card transition ${goal === g ? 'bg-wald text-white' : 'bg-white'}`}>
                {goal === g && <Leaf size={16} />}{g}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="relative space-y-3 pb-4">
        {step < 2 ? (
          <Button className="w-full text-base" onClick={() => setStep(step + 1)}>{step === 0 ? "Los geht's" : 'Weiter'}</Button>
        ) : (
          <>
            <Button className="w-full text-base" onClick={() => finish()}>Fertig</Button>
            <Button variant="outline" className="w-full" onClick={() => finish(true)}>Mit Beispieldaten starten</Button>
          </>
        )}
        <div className="flex justify-center gap-2 pt-1">
          {[0, 1, 2].map((i) => <span key={i} className={`h-2 rounded-full transition-all ${i === step ? 'w-7 bg-wald' : 'w-2 bg-linie'}`} />)}
        </div>
      </div>
    </div>
  )
}
