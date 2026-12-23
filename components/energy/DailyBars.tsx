import { formatDate, formatKwh } from '@/lib/fmt'
import type { DailyConsumption } from '@/lib/energy/readings'

const WEEKDAY = new Intl.DateTimeFormat('it-IT', { weekday: 'short', timeZone: 'Europe/Rome' })
const NUMBER = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** L'altezza della barra più alta, in px: sopra ci sta il numero, sotto il giorno. */
const BAR_MAX = 88

/** Mezzogiorno del giorno: lontano dalla mezzanotte, il fuso non lo sposta. */
const noon = (date: string) => new Date(`${date}T12:00:00Z`)

/**
 * Consumo degli ultimi giorni, una barra per giorno con il suo numero sopra:
 * sono sette, si leggono tutte senza toccarle. Il confronto con i 7 giorni
 * prima è senza giudizio, solo il numero.
 */
export function DailyBars({ days, weekKwh, previousWeekKwh }: {
  days: DailyConsumption[]
  weekKwh: number | null
  previousWeekKwh: number | null
}) {
  const max = Math.max(...days.map((d) => d.kwh), 0.1)
  const total = weekKwh ?? days.reduce((sum, d) => sum + d.kwh, 0)
  const delta = previousWeekKwh ? Math.round(((total - previousWeekKwh) / previousWeekKwh) * 100) : null

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-row font-extrabold">Ultimi 7 giorni</h2>
        <span className="text-detail text-muted tabular-nums">{formatKwh(total)}, {NUMBER.format(total / days.length)} al giorno</span>
      </div>

      <ol className="mt-3 grid auto-cols-fr grid-flow-col items-end gap-2">
        {days.map((day) => (
          <li key={day.date} className="flex min-w-0 flex-col items-center gap-1 text-xs leading-4">
            <span className="sr-only">{formatDate(day.date)}: {formatKwh(day.kwh)}</span>
            <span aria-hidden className="font-bold tabular-nums">{NUMBER.format(day.kwh)}</span>
            <span aria-hidden className="w-full max-w-12 rounded-[7px] bg-accent" style={{ height: Math.max(3, (day.kwh / max) * BAR_MAX) }} />
            <span aria-hidden className="text-muted">{WEEKDAY.format(noon(day.date))}</span>
          </li>
        ))}
      </ol>

      {delta !== null && previousWeekKwh !== null && (
        <p className="mt-3 text-detail text-muted tabular-nums">
          {delta === 0 ? 'Come i' : delta > 0 ? `${delta}% in più dei` : `${Math.abs(delta)}% in meno dei`} 7 giorni prima ({formatKwh(previousWeekKwh)})
        </p>
      )}
    </div>
  )
}
