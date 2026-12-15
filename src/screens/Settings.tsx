import { ChevronLeft, Download, Sparkles, Trash2, Upload, type LucideIcon } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { InstallSteps, isStandalone } from '../components/InstallHint'
import { Group, Row, Segmented, useToast } from '../components/ui'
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
    <div>
      <div className="pt-safe">
        <button onClick={() => navigate(-1)} className="flex h-11 items-center gap-0.5 pl-2 pr-4 text-[17px] text-brand active:opacity-60">
          <ChevronLeft size={28} strokeWidth={2.2} /> Zurück
        </button>
        <h1 className="px-4 pb-4 text-[34px] font-bold leading-tight tracking-tight">Einstellungen</h1>
      </div>

      <div className="space-y-7 px-4">
        <Block title="Profil">
          <Group>
            <div className="flex min-h-[52px] items-center gap-3 border-b border-line px-4">
              <span className="text-[17px]">Name</span>
              <input className="min-w-0 flex-1 bg-transparent py-3 text-right text-[17px] text-muted outline-none"
                placeholder="Dein Name" defaultValue={settings.name} onBlur={(e) => saveSettings({ name: e.target.value.trim() })} />
            </div>
            <div className="px-4 py-3">
              <p className="mb-2 text-[17px]">Haushalt</p>
              <Segmented<Household> value={settings.household} onChange={(h) => saveSettings({ household: h })}
                options={[{ value: 'allein', label: 'Allein' }, { value: 'wg', label: 'WG' }, { value: 'familie', label: 'Familie' }]} />
            </div>
          </Group>
        </Block>

        <Block title="Daten" note="Deine Daten liegen nur auf diesem Gerät. Sichere sie ab und zu als Datei.">
          <Group>
            <Row onClick={async () => { await loadDemoData(); toast('Beispieldaten geladen'); navigate('/') }}
              leading={<Badge icon={Sparkles} color="bg-amber" />} title="Beispieldaten laden" chevron />
            <Row onClick={exportBackup} leading={<Badge icon={Download} color="bg-brand" />} title="Backup exportieren" chevron />
            <Row onClick={() => fileRef.current?.click()} leading={<Badge icon={Upload} color="bg-[#3B7DD8]" />} title="Backup importieren" chevron />
          </Group>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden
            onChange={(e) => { onImport(e.target.files?.[0]); e.target.value = '' }} />
        </Block>

        {!isStandalone() && (
          <Block title="Auf dem iPhone installieren">
            <InstallSteps />
          </Block>
        )}

        <Group>
          <Row
            onClick={async () => {
              if (!confirm('Wirklich ALLE Daten löschen? Das kann nicht rückgängig gemacht werden.')) return
              await deleteAllData()
              await db.settings.clear()
            }}
            leading={<Badge icon={Trash2} color="bg-red" />}
            title={<span className="text-red">Alle Daten löschen</span>}
          />
        </Group>

        <div className="pb-4 text-center">
          <img src="/icon-192.png" alt="" className="mx-auto h-14 w-14 rounded-[14px]" />
          <p className="mt-2 text-[17px] font-semibold">FridgeIQ</p>
          <p className="text-[13px] text-muted">Scan. Plan. Enjoy.</p>
          <p className="mt-3 text-[12px] text-muted">Produktdaten: Open Food Facts (ODbL)<br />Nährwerte der Rezepte sind Schätzwerte.</p>
        </div>
      </div>
    </div>
  )
}

/** Abschnitt mit kleiner Überschrift und optionaler Fußnote */
function Block({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-1.5 px-4 text-[13px] text-muted">{title}</h2>
      {children}
      {note && <p className="mt-1.5 px-4 text-[13px] text-muted">{note}</p>}
    </section>
  )
}

/** Farbiges Quadrat mit weißem Icon, wie in den iPhone-Einstellungen */
export function Badge({ icon: Icon, color }: { icon: LucideIcon; color: string }) {
  return (
    <span className={`grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[8px] text-white ${color}`}>
      <Icon size={18} strokeWidth={2.2} />
    </span>
  )
}
