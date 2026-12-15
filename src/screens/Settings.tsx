import { ChevronLeft, Download, Smartphone, Sparkles, Trash2, Upload, type LucideIcon } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { InstallSteps, isStandalone } from '../components/InstallHint'
import { IconButton, Segmented, useToast } from '../components/ui'
import { deleteAllData, exportBackup, importBackup } from '../db/backup'
import { db, saveSettings } from '../db/db'
import { loadDemoData } from '../lib/demo'
import { useSettings } from '../lib/hooks'
import type { Household } from '../types'

export default function Settings() {
  const settings = useSettings()
  const toast = useToast()
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)
  if (!settings) return null

  const onImport = async (file?: File) => {
    if (!file) return
    try {
      await importBackup(file)
      toast('Backup wiederhergestellt')
    } catch (e) {
      toast((e as Error).message || 'Datei konnte nicht gelesen werden')
    }
  }

  return (
    <div className="animate-fade">
      <header className="pt-safe px-5 pb-4">
        <IconButton icon={ChevronLeft} label="Zurück" onClick={() => navigate(-1)} className="mt-1" />
        <h1 className="font-display mt-4 text-[2.1rem] font-semibold leading-none">Einstellungen</h1>
      </header>

      <div className="space-y-6 px-5">
        <Group title="Profil">
          <div className="p-4">
            <label className="text-sm font-semibold text-braun">Name</label>
            <input className="mt-1.5 w-full rounded-2xl bg-beige px-4 py-3 font-semibold outline-none"
              defaultValue={settings.name} onBlur={(e) => saveSettings({ name: e.target.value.trim() })} />
            <p className="mb-1.5 mt-4 text-sm font-semibold text-braun">Haushalt</p>
            <Segmented<Household> value={settings.household} onChange={(h) => saveSettings({ household: h })}
              options={[{ value: 'allein', label: 'Allein' }, { value: 'wg', label: 'WG' }, { value: 'familie', label: 'Familie' }]} />
          </div>
        </Group>

        <Group title="Daten">
          <Row icon={Sparkles} tint="bg-gelb-hell text-[#8A5A12]" title="Beispieldaten laden" text="Perfekt für die Präsentation"
            onClick={async () => { await loadDemoData(); toast('Beispieldaten geladen 🎉'); navigate('/') }} />
          <Row icon={Download} tint="bg-gruen-hell text-wald" title="Backup exportieren" text="Alle Daten als Datei sichern" onClick={exportBackup} />
          <Row icon={Upload} tint="bg-himmel text-[#2e5a5e]" title="Backup importieren" text="Gesicherte Datei wiederherstellen"
            onClick={() => fileRef.current?.click()} />
          <input ref={fileRef} type="file" accept="application/json,.json" hidden
            onChange={(e) => { onImport(e.target.files?.[0]); e.target.value = '' }} />
        </Group>
        <p className="-mt-4 px-2 text-xs text-braun-hell">Deine Daten liegen nur auf diesem Gerät. Sichere sie ab und zu als Datei.</p>

        {!isStandalone() && (
          <section>
            <h2 className="mb-2 flex items-center gap-2 px-1 text-sm font-extrabold uppercase tracking-[0.1em] text-braun">
              <Smartphone size={15} /> Auf dem iPhone installieren
            </h2>
            <InstallSteps />
          </section>
        )}

        <Group title="Gefahrenzone">
          <Row icon={Trash2} tint="bg-tomate-hell text-tomate" title="Alle Daten löschen" text="Kann nicht rückgängig gemacht werden" danger
            onClick={async () => {
              if (!confirm('Wirklich ALLE Daten löschen? Das kann nicht rückgängig gemacht werden.')) return
              await deleteAllData()
              await db.settings.clear()
            }} />
        </Group>

        <div className="pb-4 pt-2 text-center">
          <img src="/icon-192.png" alt="" className="mx-auto h-14 w-14 rounded-2xl shadow-card" />
          <p className="font-display mt-2 text-lg font-semibold">FridgeIQ</p>
          <p className="text-xs font-extrabold tracking-[0.18em] text-gruen">SCAN. PLAN. ENJOY.</p>
          <p className="mt-3 text-xs text-braun-hell">Produktdaten: Open Food Facts (ODbL)<br />Nährwerte der Rezepte sind Schätzwerte.</p>
        </div>
      </div>
    </div>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-sm font-extrabold uppercase tracking-[0.1em] text-braun">{title}</h2>
      <div className="divide-y divide-linie/70 overflow-hidden rounded-[1.5rem] bg-white shadow-card">{children}</div>
    </section>
  )
}

function Row({ icon: Icon, tint, title, text, onClick, danger }: {
  icon: LucideIcon; tint: string; title: string; text: string; onClick: () => void; danger?: boolean
}) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3.5 p-4 text-left active:bg-creme">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${tint}`}><Icon size={19} strokeWidth={2.3} /></span>
      <span className="flex-1">
        <span className={`block font-bold ${danger ? 'text-tomate' : ''}`}>{title}</span>
        <span className="block text-xs font-medium text-braun-hell">{text}</span>
      </span>
    </button>
  )
}
