import { Camera, Carrot, Cherry, ChefHat, Citrus, Check, Salad, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { avatarImageUrl, squareAvatar } from '../lib/community'

// Profilbilder: fünf vorgegebene (Farbverlauf + Symbol) oder ein eigenes Foto

interface Preset { id: string; icon: LucideIcon; from: string; to: string; ink: string; label: string }
export const PRESETS: Preset[] = [
  { id: 'preset:1', icon: ChefHat, from: '#1E8057', to: '#0A4329', ink: '#B7E36B', label: 'Kochmütze' },
  { id: 'preset:2', icon: Carrot, from: '#FFA14A', to: '#E2542B', ink: '#FFFFFF', label: 'Karotte' },
  { id: 'preset:3', icon: Citrus, from: '#FFDD55', to: '#EFA000', ink: '#5A3A00', label: 'Zitrone' },
  { id: 'preset:4', icon: Cherry, from: '#E8779F', to: '#8A2A68', ink: '#FFFFFF', label: 'Kirsche' },
  { id: 'preset:5', icon: Salad, from: '#C7EC84', to: '#4E9A2A', ink: '#1E4A0A', label: 'Salat' },
]

/** Rundes Profilbild. `avatar` = 'preset:1'…'preset:5' oder 'upload' (dann mit `path`). `src` überschreibt (Vorschau). */
export function Avatar({ avatar, path, size = 40, src, className = '' }: {
  avatar?: string | null; path?: string | null; size?: number; src?: string; className?: string
}) {
  const url = src ?? avatarImageUrl({ avatar: avatar ?? '', avatar_path: path })
  const [broken, setBroken] = useState(false)
  useEffect(() => setBroken(false), [url])
  if (url && !broken) {
    return <img src={url} alt="" onError={() => setBroken(true)} style={{ width: size, height: size }}
      className={`shrink-0 rounded-full bg-fill object-cover ${className}`} />
  }
  const p = PRESETS.find((x) => x.id === avatar) ?? PRESETS[0]
  const Icon = p.icon
  return (
    <span style={{ width: size, height: size, background: `linear-gradient(145deg, ${p.from}, ${p.to})`, color: p.ink }}
      className={`grid shrink-0 place-items-center rounded-full ${className}`} aria-hidden>
      <Icon size={Math.round(size * 0.5)} strokeWidth={2.1} />
    </span>
  )
}

/**
 * Auswahl des Profilbilds: fünf vorgegebene oder ein eigenes Foto (JPG, PNG, WEBP) mit Vorschau.
 * `existingUrl` = bereits hochgeladenes Bild (beim Bearbeiten).
 */
export function AvatarPicker({ value, onChange, blob, onBlob, existingUrl }: {
  value: string; onChange: (v: string) => void
  blob: Blob | null; onBlob: (b: Blob | null) => void; existingUrl?: string
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // Vorschau des gewählten Fotos
  const previewUrl = useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob])
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])
  const uploadSrc = previewUrl ?? existingUrl

  const pick = async (file?: File) => {
    if (!file) return
    setError('')
    setBusy(true)
    try {
      onBlob(await squareAvatar(file))
      onChange('upload')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div>
      <div className="flex flex-col items-center gap-2">
        <Avatar avatar={value} src={value === 'upload' ? uploadSrc : undefined} size={92} />
        <button type="button" onClick={() => fileRef.current?.click()} disabled={busy}
          className="min-h-11 text-[15px] font-medium text-brand active:opacity-60 disabled:opacity-40">
          {busy ? 'Bild wird verarbeitet …' : uploadSrc ? 'Anderes Foto wählen' : 'Eigenes Foto hochladen'}
        </button>
      </div>
      <p className="mb-2 text-center text-[13px] text-muted">oder ein Bild auswählen</p>
      <div className="flex items-center justify-center gap-2.5" role="radiogroup" aria-label="Profilbild">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={value === p.id} aria-label={p.label}
            onClick={() => onChange(p.id)}
            className={`relative grid h-[50px] w-[50px] place-items-center rounded-full p-[3px] ${value === p.id ? 'ring-2 ring-brand' : ''}`}>
            <Avatar avatar={p.id} size={42} />
            {value === p.id && (
              <span className="absolute -bottom-0.5 -right-0.5 grid h-[18px] w-[18px] place-items-center rounded-full bg-brand text-white">
                <Check size={12} strokeWidth={3} />
              </span>
            )}
          </button>
        ))}
        {uploadSrc && (
          <button type="button" role="radio" aria-checked={value === 'upload'} aria-label="Eigenes Foto"
            onClick={() => onChange('upload')}
            className={`relative grid h-[50px] w-[50px] place-items-center rounded-full p-[3px] ${value === 'upload' ? 'ring-2 ring-brand' : ''}`}>
            <Avatar avatar="upload" src={uploadSrc} size={42} />
          </button>
        )}
        {!uploadSrc && (
          <button type="button" onClick={() => fileRef.current?.click()} aria-label="Eigenes Foto hochladen"
            className="grid h-[50px] w-[50px] place-items-center rounded-full border-[1.5px] border-dashed border-faint text-muted active:bg-fill">
            <Camera size={20} />
          </button>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
        onChange={(e) => void pick(e.target.files?.[0])} />
      {error && <p className="mt-2 text-center text-[14px] text-red">{error}</p>}
    </div>
  )
}
