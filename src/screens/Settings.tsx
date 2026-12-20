import { ChevronLeft, Compass, Crown, Download, KeyRound, LogOut, Mail, Percent, Sparkles, Target, Trash2, Truck, Upload, UserRound } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { InstallSteps, isStandalone } from '../components/InstallHint'
import { Avatar } from '../components/Avatar'
import { EditProfileSheet } from '../components/EditProfileSheet'
import { WgSection } from '../components/WgSection'
import { Badge, Button, Group, Row, Segmented, Sheet, useToast } from '../components/ui'
import { deleteAllData, exportBackup, importBackup } from '../db/backup'
import { db, saveSettings } from '../db/db'
import { accountsEnabled, changePassword, deleteAccount, MIN_PASSWORD, saveProfile, signOut } from '../lib/account'
import { communityEnabled } from '../lib/community'
import { loadDemoData } from '../lib/demo'
import { useSettings } from '../lib/hooks'
import { useThemeMode, type ThemeMode } from '../lib/theme'
import { bmi, formatNumber, WEIGHT_GOALS } from '../lib/nutritionGoal'
import { LEGAL_LINKS } from './Legal'
import { PLANS } from '../data/plans'
import type { Household } from '../types'

export default function Settings() {
  const settings = useSettings()
  const toast = useToast()
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)
  const [pwOpen, setPwOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [delOpen, setDelOpen] = useState(false)
  const [theme, setTheme] = useThemeMode()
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

  const profile = settings.profile
  const hasGoal = !!(profile?.nutritionGoal && profile.body && profile.weightGoal && profile.kcalGoal)

  return (
    <div>
      <div className="pt-safe">
        <button onClick={() => navigate(-1)} className="flex h-11 items-center gap-0.5 pl-2 pr-4 text-[17px] text-brand active:opacity-60">
          <ChevronLeft size={28} strokeWidth={2.2} /> Zurück
        </button>
        <h1 className="px-4 pb-4 text-[38px] font-bold leading-[1.05] tracking-tight">Einstellungen</h1>
      </div>

      <div className="space-y-9 px-4">
        {accountsEnabled && settings.accountEmail && (
          <Block title="Konto">
            <Group>
              {communityEnabled && settings.username && (
                <>
                  <Row onClick={() => navigate('/profil')} leading={<Avatar avatar={settings.avatar} path={settings.avatarPath} size={30} />}
                    title={`@${settings.username}`} subtitle="Profil ansehen" chevron />
                  <Row onClick={() => setProfileOpen(true)} leading={<Badge icon={UserRound} color="bg-lime-ink" />} title="Benutzername und Bild ändern" chevron />
                </>
              )}
              <Row leading={<Badge icon={Mail} color="bg-brand" />} title={settings.accountEmail} subtitle="Angemeldet" />
              <Row onClick={() => setPwOpen(true)} leading={<Badge icon={KeyRound} color="bg-[#3B7DD8]" />} title="Passwort ändern" chevron />
              <Row
                onClick={async () => {
                  if (!confirm('Abmelden? Dein Vorrat und deine Liste bleiben auf diesem Gerät gespeichert.')) return
                  await signOut()
                }}
                leading={<Badge icon={LogOut} color="bg-faint" />}
                title="Abmelden"
              />
              <Row onClick={() => setDelOpen(true)} leading={<Badge icon={Trash2} color="bg-red" />} title={<span className="text-red">Konto löschen</span>} chevron />
            </Group>
          </Block>
        )}

        <Block title="Mein Ziel" note={hasGoal ? 'Richtwert, keine medizinische Beratung.' : undefined}>
          <Group>
            {hasGoal && (
              <>
                <Row leading={<Badge icon={Target} color="bg-brand" />} title="Tagesziel"
                  trailing={<span className="text-muted tabular-nums">{formatNumber(profile!.kcalGoal!)} kcal</span>} />
                <Row leading={<Spacer />} title="Ziel" trailing={<span className="text-muted">{WEIGHT_GOALS[profile!.weightGoal!].label}</span>} />
                <Row leading={<Spacer />} title="BMI" trailing={<span className="text-muted tabular-nums">{formatNumber(bmi(profile!.body!), 1)}</span>} />
              </>
            )}
            <Row onClick={() => navigate('/ziel')}
              leading={hasGoal ? <Spacer /> : <Badge icon={Target} color="bg-brand" />}
              title={hasGoal ? <span className="text-brand">Ziel ändern</span> : 'Ernährungsziel festlegen'}
              chevron />
          </Group>
        </Block>

        <Block title="Profil">
          <Group>
            <div className="flex min-h-[52px] items-center gap-3 border-b border-line px-4">
              <span className="text-[17px]">Name</span>
              <input className="min-w-0 flex-1 bg-transparent py-3 text-right text-[17px] text-muted outline-none"
                placeholder="Dein Name" defaultValue={settings.name} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== settings.name) void saveProfile({ name }) }} />
            </div>
            <div className="px-4 py-3">
              <p className="mb-2 text-[17px]">Haushalt</p>
              <Segmented<Household> value={settings.household} onChange={(h) => saveSettings({ household: h })}
                options={[{ value: 'allein', label: 'Allein' }, { value: 'wg', label: 'WG' }, { value: 'familie', label: 'Familie' }]} />
            </div>
          </Group>
        </Block>

        <WgSection />

        {communityEnabled && <EditProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />}
        {settings.accountEmail && (
          <DeleteAccountSheet open={delOpen} email={settings.accountEmail} onClose={() => setDelOpen(false)} />
        )}
        {settings.accountEmail && (
          <PasswordSheet open={pwOpen} email={settings.accountEmail} onClose={() => setPwOpen(false)}
            onDone={() => { setPwOpen(false); toast('Passwort geändert') }} />
        )}

        <Block title="Darstellung" note="„System“ folgt der Einstellung deines Handys. Logo-Animation und Rundgang bleiben bunt.">
          <Segmented<ThemeMode> value={theme} onChange={setTheme}
            options={[{ value: 'system', label: 'System' }, { value: 'hell', label: 'Hell' }, { value: 'dunkel', label: 'Dunkel' }]} />
        </Block>

        <Block title="Abo" note="Demo zur Vorschau, ohne Zahlung.">
          <Group>
            <Row onClick={() => navigate('/abo')} leading={<Badge icon={Crown} color="bg-amber" />}
              title="FridgeIQ Abo" trailing={<span className="text-muted">{settings.plan ? `${PLANS[settings.plan].name.replace('FridgeIQ ', '')} · ${settings.planPeriod === 'jahr' ? 'jährlich' : 'monatlich'}` : 'Keins'}</span>} chevron />
          </Group>
        </Block>

        <Block title="Daten" note={settings.solo ? "Vorrat und Liste werden mit deinem Konto auf deine Geräte abgeglichen. Tagebuch und Wochenplan bleiben auf diesem Gerät, sichere sie ab und zu als Datei." : settings.householdId ? "Das Backup enthält alles, was auf diesem Handy gespeichert ist." : "Deine Daten liegen nur auf diesem Gerät. Sichere sie ab und zu als Datei."}>
          <Group>
            <Row onClick={async () => { await loadDemoData(); toast('Beispieldaten geladen'); navigate('/') }}
              leading={<Badge icon={Sparkles} color="bg-amber" />} title="Beispieldaten laden" chevron />
            <Row onClick={exportBackup} leading={<Badge icon={Download} color="bg-brand" />} title="Backup exportieren" chevron />
            <Row onClick={() => fileRef.current?.click()} leading={<Badge icon={Upload} color="bg-[#3B7DD8]" />} title="Backup importieren" chevron />
          </Group>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden
            onChange={(e) => { onImport(e.target.files?.[0]); e.target.value = '' }} />
        </Block>

        <Block title="Ausblick" note="Demo-Vorschau: erfundene Händler und Preise.">
          <Group>
            <Row onClick={() => navigate('/bestellen')} leading={<Badge icon={Truck} color="bg-[#3B7DD8]" />} title="Bestellen" chevron />
            <Row onClick={() => navigate('/rabatte')} leading={<Badge icon={Percent} color="bg-red" />} title="Rabatte" chevron />
            <Row onClick={() => navigate('/pro')} leading={<Badge icon={Sparkles} color="bg-brand" />} title="FridgeIQ Pro" chevron />
          </Group>
        </Block>

        <Block title="Hilfe">
          <Group>
            <Row onClick={() => navigate('/rundgang')} leading={<Badge icon={Compass} color="bg-[#3B7DD8]" />} title="Rundgang ansehen" chevron />
          </Group>
        </Block>

        <Block title="Rechtliches">
          <Group>
            {LEGAL_LINKS.map((l) => <Row key={l.to} onClick={() => navigate(l.to)} title={l.label} chevron />)}
          </Group>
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
              try {
                await deleteAllData()
              } catch (e) {
                return toast(e instanceof Error ? e.message : 'Das hat nicht geklappt.')
              }
              await db.settings.clear()
            }}
            leading={<Badge icon={Trash2} color="bg-red" />}
            title={<span className="text-red">Alle Daten löschen</span>}
          />
        </Group>

        <div className="pb-4 text-center">
          <img src="/icons/icon-192-v2.png" alt="" className="mx-auto h-14 w-14 rounded-[14px]" />
          <p className="mt-2 text-[17px] font-semibold">FridgeIQ</p>
          <p className="text-[13px] text-muted">Scan. Plan. Enjoy.</p>
          <p className="mt-3 text-[12px] text-muted">Produktdaten: Open Food Facts (ODbL)<br />Nährwerte der Rezepte sind Schätzwerte.</p>
        </div>
      </div>
    </div>
  )
}

/** Fenster „Passwort ändern“: aktuelles Passwort + zweimal das neue */
function PasswordSheet({ open, email, onClose, onDone }: { open: boolean; email: string; onClose: () => void; onDone: () => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setError('')
    if (!current) return setError('Bitte dein aktuelles Passwort eingeben.')
    if (next.length < MIN_PASSWORD) return setError(`Das neue Passwort braucht mindestens ${MIN_PASSWORD} Zeichen.`)
    if (next !== again) return setError('Die beiden neuen Passwörter sind nicht gleich.')
    setBusy(true)
    try {
      await changePassword(email, current, next)
      setCurrent(''); setNext(''); setAgain('')
      onDone()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const field = 'h-[50px] w-full rounded-[14px] bg-fill px-4 text-[17px] outline-none'
  return (
    <Sheet open={open} onClose={onClose} title="Passwort ändern">
      <form className="space-y-3 px-4 pb-4" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <input type="password" autoComplete="current-password" placeholder="Aktuelles Passwort" className={field}
          value={current} onChange={(e) => setCurrent(e.target.value)} />
        <input type="password" autoComplete="new-password" placeholder="Neues Passwort" className={field}
          value={next} onChange={(e) => setNext(e.target.value)} />
        <input type="password" autoComplete="new-password" placeholder="Neues Passwort wiederholen" className={field}
          value={again} onChange={(e) => setAgain(e.target.value)} />
        {error && <p className="text-[15px] text-red">{error}</p>}
        <Button type="submit" disabled={busy} className="w-full">{busy ? 'Ändere …' : 'Passwort ändern'}</Button>
      </form>
    </Sheet>
  )
}

/** Konto endgültig löschen (Passwort zur Sicherheit nochmal eingeben) */
function DeleteAccountSheet({ open, email, onClose }: { open: boolean; email: string; onClose: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setError('')
    if (!password) return setError('Bitte dein Passwort eingeben.')
    setBusy(true)
    try {
      await deleteAccount(email, password) // danach meldet die App automatisch ab
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Konto löschen">
      <form className="space-y-3 px-4 pb-4" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <p className="text-[15px] text-muted">
          Dein Konto, dein Profil, deine Beiträge, Likes und Kommentare werden endgültig gelöscht. Wenn du allein im Haushalt bist,
          verschwinden auch Vorrat und Einkaufsliste vom Server. Das geht nicht rückgängig. Daten auf diesem Gerät werden ebenfalls entfernt,
          sichere vorher bei Bedarf ein Backup.
        </p>
        <input type="password" autoComplete="current-password" aria-label="Passwort" placeholder="Passwort zur Bestätigung"
          className="h-[50px] w-full rounded-[14px] bg-fill px-4 text-[17px] outline-none" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p role="alert" className="text-[15px] text-red">{error}</p>}
        <Button type="submit" variant="destructive" disabled={busy} className="w-full">{busy ? 'Lösche …' : 'Konto endgültig löschen'}</Button>
      </form>
    </Sheet>
  )
}

/** Platz in der Breite eines Badge, damit Zeilen ohne Icon bündig sind */
const Spacer = () => <span className="w-[30px] shrink-0" />

/** Abschnitt mit kleiner Überschrift und optionaler Fußnote */
function Block({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-[22px] font-bold tracking-tight">{title}</h2>
      {children}
      {note && <p className="mt-1.5 px-4 text-[13px] text-muted">{note}</p>}
    </section>
  )
}
