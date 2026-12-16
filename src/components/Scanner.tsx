import { BarcodeDetector, setZXingModuleOverrides } from 'barcode-detector/ponyfill'
import { CameraOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
// Die Scanner-Engine (WebAssembly) liefern wir selbst aus → funktioniert auch offline.
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

setZXingModuleOverrides({
  locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path),
})

const detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] })

/**
 * Nur die Frontkamera (Selfie-Kamera, Laptop-Webcam) wird gespiegelt angezeigt, wie ein Spiegel.
 * Die Rückkamera am Handy zeigt das Bild richtig herum.
 */
function isFrontCamera(track: MediaStreamTrack): boolean {
  const facing = track.getSettings().facingMode
  if (facing) return facing === 'user'
  // Manche Geräte melden die Richtung nicht: Rückkamera am Namen erkennen,
  // sonst gilt am Handy/Tablet „Rückkamera“, am Computer „Webcam“
  if (/back|rear|environment|rück/i.test(track.label)) return false
  return !matchMedia('(pointer: coarse)').matches
}

/**
 * Kamera-Vorschau mit Scan-Rahmen. Ruft onDetected auf, sobald ein Barcode erkannt wurde.
 * Läuft nur, solange `active` true ist (Kamera wird sonst freigegeben).
 */
export function Scanner({ active, onDetected, hint }: { active: boolean; onDetected: (code: string) => void; hint?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string>()
  const [mirrored, setMirrored] = useState(false)
  const callback = useRef(onDetected)
  callback.current = onDetected

  useEffect(() => {
    if (!active) return
    let stream: MediaStream | undefined
    let timer: number | undefined
    let stopped = false

    async function start() {
      setError(undefined)
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Kamera nicht verfügbar. Die App muss über https geöffnet werden.')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
        if (stopped) return stream.getTracks().forEach((t) => t.stop())
        const video = videoRef.current!
        const track = stream.getVideoTracks()[0]
        setMirrored(!!track && isFrontCamera(track))
        video.srcObject = stream
        await video.play()
        scan()
      } catch (e) {
        const name = (e as DOMException).name
        setError(
          name === 'NotAllowedError'
            ? 'Kein Kamerazugriff. Erlaube die Kamera in den Einstellungen oder tippe den Barcode unten ein.'
            : 'Kamera konnte nicht gestartet werden. Tippe den Barcode unten ein.',
        )
      }
    }

    // Alle ~200 ms ein Bild prüfen
    async function scan() {
      if (stopped) return
      const video = videoRef.current
      if (video && video.readyState >= 2) {
        try {
          const codes = await detector.detect(video)
          if (codes.length && !stopped) {
            navigator.vibrate?.(60)
            callback.current(codes[0].rawValue)
            return
          }
        } catch {
          /* einzelnes Bild fehlgeschlagen – weiter */
        }
      }
      timer = window.setTimeout(scan, 200)
    }

    start()
    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [active])

  return (
    <div className="relative aspect-[4/4.4] w-full overflow-hidden rounded-[22px] bg-black">
      {/* Frontkamera gespiegelt, Rückkamera normal. Die Barcode-Erkennung liest immer das
          ungespiegelte Kamerabild, die Anzeige ändert daran nichts. */}
      <video ref={videoRef} playsInline muted autoPlay className={`h-full w-full object-cover ${mirrored ? '-scale-x-100' : ''}`} />
      {error ? (
        <div className="absolute inset-0 grid place-items-center p-8 text-center text-white">
          <div className="flex flex-col items-center">
            <span className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-white/10">
              <CameraOff size={28} strokeWidth={2} />
            </span>
            <p className="max-w-[16rem] text-sm leading-relaxed text-white/80">{error}</p>
          </div>
        </div>
      ) : (
        // Scan-Rahmen mit Ecken
        <div className="pointer-events-none absolute inset-[16%_11%]">
          {['left-0 top-0 border-l-[3px] border-t-[3px] rounded-tl-[18px]', 'right-0 top-0 border-r-[3px] border-t-[3px] rounded-tr-[18px]',
            'left-0 bottom-0 border-l-[3px] border-b-[3px] rounded-bl-[18px]', 'right-0 bottom-0 border-r-[3px] border-b-[3px] rounded-br-[18px]'].map((c) => (
            <span key={c} className={`absolute h-10 w-10 border-white ${c}`} />
          ))}
          {active && <span className="scan-line absolute inset-x-5 h-[2px] rounded-full bg-white/80 shadow-[0_0_12px_1px_rgb(255_255_255/0.6)]" />}
        </div>
      )}
      {hint && !error && (
        <div className="absolute inset-x-0 bottom-4 flex justify-center">
          <span className="rounded-full bg-black/45 px-4 py-2 text-[14px] font-medium text-white backdrop-blur-md">{hint}</span>
        </div>
      )}
    </div>
  )
}
