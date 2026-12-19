import { ChevronLeft, Flame, Leaf, Trash2, Trophy } from 'lucide-react'
import { useNavigate } from 'react-router'
import { CATEGORIES } from '../data/categories'
import { Group, Row, Section } from '../components/ui'
import { formatEuro, plural, todayISO } from '../lib/date'
import { useAllItems } from '../lib/hooks'
import { impact } from '../lib/savings'

// Statistik: gerettet vs. weggeworfen, gespartes Geld, Rettungs-Punkte mit Stufe, Verlauf der Wochen.

export default function Stats() {
  const navigate = useNavigate()
  const all = useAllItems()
  const s = impact(all, todayISO())
  const empty = s.rescuedCount + s.wastedCount === 0
  const max = Math.max(1, ...s.weeks.flatMap((w) => [w.rescued, w.wasted]))

  return (
    <div className="pb-6">
      <div className="pt-safe">
        <button type="button" onClick={() => navigate(-1)} className="flex h-11 items-center gap-0.5 pl-2 pr-4 text-[17px] text-brand active:opacity-60">
          <ChevronLeft size={28} strokeWidth={2.2} /> Zurück
        </button>
        <h1 className="px-4 text-[38px] font-bold leading-[1.05] tracking-tight">Statistik</h1>
        <p className="px-4 pb-4 text-[15px] text-muted">Was du gerettet hast und was du dadurch sparst.</p>
      </div>

      <div className="space-y-7">
        {/* Punkte und Stufe */}
        <div className="px-4">
          <div className="rounded-[20px] bg-brand p-5 text-white">
            <p className="flex items-center gap-1.5 text-[15px] font-medium text-white/75">
              <Trophy size={16} strokeWidth={2.4} className="text-lime" /> Rettungs-Punkte
            </p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="text-[54px] font-bold leading-none tracking-tight tabular-nums">{s.points}</span>
              <span className="text-[19px] font-semibold text-white/80">{s.level}</span>
            </p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-lime" style={{ width: `${Math.round(s.progress * 100)}%` }} />
            </div>
            <p className="mt-2 text-[14px] text-white/75">
              {s.next ? `Noch ${s.next.missing} Punkte bis „${s.next.name}“` : 'Höchste Stufe erreicht'}
            </p>
          </div>
          <p className="mt-2 px-1 text-[13px] text-muted">10 Punkte für jedes Lebensmittel, das du bis zum Ablaufdatum verbrauchst. Weggeworfenes kostet keine Punkte.</p>
        </div>

        {/* Zahlen */}
        <Section title="Bilanz">
          <Group>
            <Row leading={<Leaf size={22} className="text-brand" />} title="Gerettet"
              subtitle={`${formatEuro(s.rescuedValue)} gespart (Schätzwert)`}
              trailing={<span className="text-[17px] font-semibold tabular-nums">{s.rescuedCount}</span>} />
            <Row leading={<Trash2 size={22} className="text-red" />} title="Weggeworfen"
              subtitle={`${formatEuro(s.wastedValue)} verloren (Schätzwert)`}
              trailing={<span className="text-[17px] font-semibold tabular-nums">{s.wastedCount}</span>} />
            <Row leading={<span className="w-[22px] text-center text-[17px] font-bold text-brand">%</span>} title="Rettungsquote"
              trailing={<span className="text-[17px] font-semibold tabular-nums">{s.rate === undefined ? '–' : `${Math.round(s.rate * 100)} %`}</span>} />
            {s.daysWithoutWaste !== undefined && (
              <Row leading={<Flame size={22} className="text-amber" />}
                title="Ohne Wegwerfen"
                subtitle={s.wastedCount ? 'seit dem letzten Wegwerfen' : 'seit dem ersten Verbrauchen'}
                trailing={<span className="text-[17px] font-semibold tabular-nums">{plural(s.daysWithoutWaste, 'Tag', 'Tage')}</span>} />
            )}
          </Group>
        </Section>

        {/* Verlauf der letzten Wochen */}
        <Section title="Letzte 8 Wochen">
          <Group className="px-4 py-4">
            <div className="flex h-32 items-end gap-2">
              {s.weeks.map((w) => (
                <div key={w.start} className="flex h-full flex-1 items-end justify-center gap-0.5">
                  <div className="w-full max-w-3 rounded-t-[4px] bg-brand" style={{ height: `${(w.rescued / max) * 100}%`, minHeight: w.rescued ? 4 : 0 }} />
                  <div className="w-full max-w-3 rounded-t-[4px] bg-red" style={{ height: `${(w.wasted / max) * 100}%`, minHeight: w.wasted ? 4 : 0 }} />
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex gap-2 border-t border-line pt-1.5">
              {s.weeks.map((w) => (
                <p key={w.start} className="flex-1 text-center text-[11px] text-muted tabular-nums">{w.start.slice(8)}.{w.start.slice(5, 7)}.</p>
              ))}
            </div>
            <p className="mt-3 flex gap-4 text-[13px] text-muted">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-brand" /> gerettet</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red" /> weggeworfen</span>
              <span>Wochenbeginn (Montag)</span>
            </p>
          </Group>
        </Section>

        {s.topWasted && (
          <Section title="Tipp">
            <Group className="px-4 py-3.5 text-[15px] leading-snug">
              Am häufigsten landet bei dir <strong>{CATEGORIES[s.topWasted.category].label}</strong> im Müll ({plural(s.topWasted.count, 'Mal', 'Mal')}).
              Kauf davon etwas weniger oder friere es früher ein.
            </Group>
          </Section>
        )}

        {empty && (
          <p className="px-6 text-center text-[15px] text-muted">
            Noch keine Daten. Sobald du Lebensmittel verbrauchst oder wegwirfst, erscheint hier deine Statistik.
          </p>
        )}
      </div>
    </div>
  )
}
