import { TriangleAlert } from 'lucide-react'
import { batteryLevel, BATTERY_BAND_LABEL, type RealtimeReading } from '@/lib/energy/readings'
import { formatKw, formatPower, formatWatts } from '@/lib/fmt'
import { cn } from '@/lib/utils'

/** Un pezzo per ogni kW, e l'avanzo in fondo: 3,3 kW sono tre pezzi interi e uno più corto. */
function pieces(limitKw: number): { from: number; size: number }[] {
  return Array.from({ length: Math.ceil(limitKw) }, (_, i) => ({ from: i, size: Math.min(1, limitKw - i) }))
}

/**
 * Quanto si può ancora accendere prima che il contatore stacchi: la prima
 * cifra della schermata, perché è la domanda con cui la si apre. Sotto, una
 * barra a pezzi da un kW che si riempie con quello che si sta usando. Vicino e
 * oltre il limite cambia colore e lo dice anche a parole. `stale` attenua
 * tutto quando la lettura è vecchia.
 */
export function PowerMeter({ reading, stale }: { reading: RealtimeReading; stale: boolean }) {
  const { band, limitKw, percent } = batteryLevel(reading.watts, reading.limitKw)
  const spare = limitKw * 1000 - reading.watts
  const usedKw = reading.watts / 1000
  const calm = band === 'tranquillo'

  return (
    <figure className={cn('transition-opacity', stale && 'opacity-60')}>
      <figcaption className="text-row font-semibold">{spare >= 0 ? 'Potete accendere ancora' : 'Oltre il limite di'}</figcaption>
      <p className="font-display text-display font-bold tracking-[-.03em] tabular-nums">{formatPower(Math.abs(spare))}</p>

      <div
        role="meter"
        aria-label="Potenza usata rispetto al limite del contatore"
        aria-valuemin={0}
        aria-valuemax={limitKw * 1000}
        aria-valuenow={Math.min(reading.watts, limitKw * 1000)}
        aria-valuetext={`${formatWatts(reading.watts)}, ${percent}% di ${formatKw(limitKw)}`}
        className="mt-3.5 grid gap-1"
        style={{ gridTemplateColumns: pieces(limitKw).map((p) => `minmax(0, ${p.size}fr)`).join(' ') }}
      >
        {pieces(limitKw).map(({ from, size }) => {
          const share = Math.min(1, Math.max(0, (usedKw - from) / size))
          return (
            <span key={from} className="h-8.5 overflow-hidden rounded-[9px] bg-surface-raised">
              <span className={cn('block h-full transition-[width,background-color] duration-700 ease-out', calm ? 'bg-accent' : 'bg-warning')}
                // Anche pochi watt si vedono: un filo, non un pezzo vuoto.
                style={{ width: `${from === 0 && reading.watts > 0 ? Math.max(share * 100, 3) : share * 100}%` }} />
            </span>
          )
        })}
      </div>

      <p className="mt-2 flex justify-between gap-3 text-detail tabular-nums">
        <span className="font-bold">State usando {formatWatts(reading.watts)}</span>
        <span className="text-muted">limite {formatKw(limitKw)}</span>
      </p>
      {!calm && (
        <p className="mt-3 flex items-start gap-2 rounded-field bg-warning-muted px-3.5 py-2.5 text-sm font-semibold text-warning-soft">
          <TriangleAlert className="mt-0.5 size-4.5 shrink-0" aria-hidden />
          {BATTERY_BAND_LABEL[band]}
        </p>
      )}
    </figure>
  )
}
