const CORNERS = [
  'left-0 top-0 border-l-[3px] border-t-[3px] rounded-tl-[18px]',
  'right-0 top-0 border-r-[3px] border-t-[3px] rounded-tr-[18px]',
  'left-0 bottom-0 border-l-[3px] border-b-[3px] rounded-bl-[18px]',
  'right-0 bottom-0 border-r-[3px] border-b-[3px] rounded-br-[18px]',
]

/**
 * Scan-Rahmen. Ersetzt im Scanner den Kasten mit den vier weißen Ecken.
 * `hit` kurz auf true setzen, sobald ein Barcode erkannt wurde.
 */
export function ScanFrame({ scanning, hit }: { scanning: boolean; hit: boolean }) {
  return (
    <div className="anim-scan pointer-events-none absolute inset-[16%_11%]" data-hit={hit || undefined}>
      {CORNERS.map((c) => <span key={c} className={`absolute h-10 w-10 border-white ${c}`} />)}
      <div className="anim-scan-lime absolute inset-0">
        {CORNERS.map((c) => <span key={c} className={`absolute h-10 w-10 border-lime ${c}`} />)}
      </div>
      {scanning && !hit && (
        <span className="scan-line absolute inset-x-5 h-[2px] rounded-full bg-white/80 shadow-[0_0_12px_1px_rgb(255_255_255/0.6)]" />
      )}
    </div>
  )
}
