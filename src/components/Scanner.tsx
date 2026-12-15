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
 * Kamera-Vorschau mit Scan-Rahmen. Ruft onDetected auf, sobald ein Barcode erkannt wurde.
 * Läuft nur, solange `active` true ist (Kamera wird sonst freigegeben).
 */
export function Scanner({ active, onDetected, hint }: { active: boolean; onDetected: (code: string) => void; hint?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string>()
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
    <div className="relative aspect-[4/4.4] w-full overflow-hidden rounded-[2rem] bg-[#1d1812] shadow-card">
      {/* Vorschau gespiegelt (wie ein Spiegel). Die Barcode-Erkennung liest das
          ungespiegelte Kamerabild, sie wird davon nicht beeinflusst. */}
      <video ref={videoRef} playsInline muted autoPlay className="h-full w-full -scale-x-100 object-cover" />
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
        // Scan-Rahmen mit Ecken wie auf dem Plakat
        <div className="pointer-events-none absolute inset-[16%_11%]">
          {['left-0 top-0 border-l-[5px] border-t-[5px] rounded-tl-[1.6rem]', 'right-0 top-0 border-r-[5px] border-t-[5px] rounded-tr-[1.6rem]',
            'left-0 bottom-0 border-l-[5px] border-b-[5px] rounded-bl-[1.6rem]', 'right-0 bottom-0 border-r-[5px] border-b-[5px] rounded-br-[1.6rem]'].map((c) => (
            <span key={c} className={`absolute h-14 w-14 border-white ${c}`} />
          ))}
          {active && <span className="scan-line absolute inset-x-5 h-[3px] rounded-full bg-tomate shadow-[0_0_16px_2px_#D9483B]" />}
        </div>
      )}
      {hint && !error && (
        <div className="absolute inset-x-0 bottom-4 flex justify-center">
          <span className="rounded-full bg-black/45 px-4 py-2 text-sm font-semibold text-white backdrop-blur-md">{hint}</span>
        </div>
      )}
    </div>
  )
}
