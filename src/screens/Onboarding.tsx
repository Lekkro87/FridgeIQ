import { BellRing, ChefHat, ScanLine, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Button, CheckCircle, Group, Row } from '../components/ui'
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
  [ScanLine, 'Einkauf scannen', 'Barcode scannen, das Ablaufdatum merken wir uns.'],
  [BellRing, 'Rechtzeitig erinnert', 'Du siehst sofort, was bald weg muss.'],
  [ChefHat, 'Passende Rezepte', 'Kochen mit dem, was schon da ist.'],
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
    <div className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-lg flex-col px-5">
      <div className="flex justify-end">
        <button className="h-11 px-2 text-[17px] text-brand" onClick={() => finish()}>Überspringen</button>
      </div>

      {step === 0 && (
        <div key="0" className="animate-rise flex flex-1 flex-col justify-center">
          <img src="/icon-512.png" alt="" className="mx-auto h-24 w-24 rounded-[22px]" />
          <h1 className="mt-6 text-center text-[34px] font-bold tracking-tight">Willkommen bei FridgeIQ</h1>
          <p className="mt-1 text-center text-[17px] text-muted">Weniger wegwerfen, mehr Geld sparen.</p>
          <div className="mt-10 space-y-6 px-2">
            {FEATURES.map(([Icon, title, text]) => (
              <div key={title} className="flex items-start gap-4">
                <Icon size={30} strokeWidth={1.9} className="mt-0.5 shrink-0 text-brand" />
                <span>
                  <span className="block text-[17px] font-semibold">{title}</span>
                  <span className="text-[15px] text-muted">{text}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {step === 1 && (
        <div key="1" className="animate-rise flex flex-1 flex-col justify-center">
          <h2 className="text-[30px] font-bold tracking-tight">Wie heißt du?</h2>
          <input
            autoFocus
            className="mt-4 rounded-[14px] bg-card px-4 py-3.5 text-[20px] outline-none placeholder:text-faint"
            placeholder="Vorname"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <h2 className="mt-10 text-[22px] font-bold tracking-tight">Wie wohnst du?</h2>
          <Group className="mt-3">
            {HOUSEHOLDS.map((h) => (
              <Row key={h.key} onClick={() => setHousehold(h.key)}
                leading={<span className="w-8 text-center text-[24px] leading-none">{h.emoji}</span>}
                title={h.label}
                trailing={<CheckCircle checked={household === h.key} />}
              />
            ))}
          </Group>
        </div>
      )}

      {step === 2 && (
        <div key="2" className="animate-rise flex flex-1 flex-col justify-center">
          <h2 className="text-[30px] font-bold tracking-tight">Was ist dir wichtig?</h2>
          <p className="mt-1 text-[17px] text-muted">Optional, du kannst das auch überspringen.</p>
          <Group className="mt-5">
            {GOALS.map((g) => (
              <Row key={g} onClick={() => setGoal(goal === g ? undefined : g)} title={g}
                trailing={<CheckCircle checked={goal === g} />} />
            ))}
          </Group>
        </div>
      )}

      <div className="space-y-2.5 pb-3 pt-4">
        {step < 2 ? (
          <Button className="w-full" onClick={() => setStep(step + 1)}>Weiter</Button>
        ) : (
          <>
            <Button className="w-full" onClick={() => finish()}>Fertig</Button>
            <Button variant="secondary" className="w-full bg-card" onClick={() => finish(true)}>Mit Beispieldaten starten</Button>
          </>
        )}
        <div className="flex justify-center gap-2 pt-2">
          {[0, 1, 2].map((i) => <span key={i} className={`h-[7px] w-[7px] rounded-full ${i === step ? 'bg-ink' : 'bg-faint/50'}`} />)}
        </div>
      </div>
    </div>
  )
}
