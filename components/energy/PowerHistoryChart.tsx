'use client'

import { useMemo, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { formatKwh, formatPower, formatTime } from '@/lib/fmt'
import { DEFAULT_LIMIT_KW, type PowerHistory, type PowerPoint } from '@/lib/energy/readings'
import { WINDOW_MS, halfHourRows, historyScale, nearestIndex, segments, summarize } from '@/lib/energy/history'
import { cn } from '@/lib/utils'

/** Larghezza dello spazio di disegno: le x vanno da 0 a 1000, le y da 0 a 100. */
const VIEW_W = 1000

/**
 * La potenza delle ultime 6 ore, un punto al minuto. Una serie sola: niente
 * legenda, il titolo della card la nomina. Mouse, dito (trascinando in
 * orizzontale) e tastiera (frecce, Pagina su/giù, Inizio e Fine) muovono un
 * cursore; ora e potenza si leggono accanto al titolo, dove il dito non le
 * copre e dove a riposo c'è il picco. La tabella sotto ha media e picco per
 * mezz'ora.
 *
 * `live` è l'ultima lettura: se è più recente dell'ultimo punto di Fastweb la
 * linea arriva fino a lei, così il grafico finisce "adesso" anche tra un
 * aggiornamento della serie e l'altro.
 */
export function PowerHistoryChart({
  history,
  live,
  limitKw,
  stale,
}: {
  history: PowerHistory
  live: PowerPoint | null
  limitKw: number | null
  stale: boolean
}) {
  const plotRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<number | null>(null)

  const points = useMemo(() => {
    const last = history.points[history.points.length - 1]
    const withLive = live && Date.parse(live.at) > Date.parse(last.at) + 30_000 ? [...history.points, live] : history.points
    const end = Date.parse(withLive[withLive.length - 1].at)
    return withLive.filter((p) => Date.parse(p.at) >= end - WINDOW_MS)
  }, [history, live])

  const endMs = Date.parse(points[points.length - 1].at)
  const startMs = endMs - WINDOW_MS
  const summary = summarize(points)!
  const limitWatts = (limitKw ?? DEFAULT_LIMIT_KW) * 1000
  const scale = historyScale(Math.max(summary.peak.watts, history.peakWatts ?? 0), limitWatts)
  // Una riga sola oltre alla base, circa a metà: basta per leggere le altezze.
  const guide = scale.ticks.reduce((best, tick) =>
    Math.abs(tick - scale.topWatts / 2) < Math.abs(best - scale.topWatts / 2) ? tick : best)

  const xPct = (iso: string) => ((Date.parse(iso) - startMs) / WINDOW_MS) * 100
  const yPct = (watts: number) => 100 - (Math.min(watts, scale.topWatts) / scale.topWatts) * 100
  const at = (iso: string, watts: number) => `${((xPct(iso) / 100) * VIEW_W).toFixed(1)},${yPct(watts).toFixed(2)}`

  // Un buco di misura spezza linea e area; 360 punti si ridisegnano in un attimo.
  const parts = segments(points)
  const line = parts.map((seg) => seg.map((p, i) => `${i ? 'L' : 'M'}${at(p.at, p.watts)}`).join('')).join('')
  const area = parts
    .map((seg) => `M${at(seg[0].at, 0)}${seg.map((p) => `L${at(p.at, p.watts)}`).join('')}L${at(seg[seg.length - 1].at, 0)}Z`)
    .join('')

  const cursor = active !== null ? points[Math.min(active, points.length - 1)] : null

  function moveTo(clientX: number) {
    const rect = plotRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return
    const fraction = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    setActive(nearestIndex(points, startMs + fraction * WINDOW_MS))
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const current = active ?? points.length - 1
    const step = { ArrowLeft: -1, ArrowRight: 1, PageDown: -30, PageUp: 30 }[event.key]
    let next: number | null = null
    if (step !== undefined) next = current + step
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = points.length - 1
    if (next === null) return
    event.preventDefault()
    setActive(Math.min(points.length - 1, Math.max(0, next)))
  }

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-row font-extrabold">Ultime 6 ore</h2>
        <span className={cn('text-detail tabular-nums', cursor ? 'font-bold' : 'text-muted')}>
          {cursor
            ? `${formatPower(cursor.watts)} alle ${formatTime(cursor.at)}`
            : `picco ${formatPower(summary.peak.watts)} alle ${formatTime(summary.peak.at)}`}
        </span>
      </div>

      <div className={cn('transition-opacity', stale && 'opacity-60')}>
        <div
          ref={plotRef}
          role="slider"
          tabIndex={0}
          aria-label="Potenza nelle ultime 6 ore"
          aria-valuemin={0}
          aria-valuemax={points.length - 1}
          aria-valuenow={active ?? points.length - 1}
          aria-valuetext={`${formatTime((cursor ?? points[points.length - 1]).at)}, ${formatPower((cursor ?? points[points.length - 1]).watts)}`}
          onPointerDown={(e) => moveTo(e.clientX)}
          onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons) && moveTo(e.clientX)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
          onFocus={() => setActive((a) => a ?? points.length - 1)}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
          // In verticale il dito scorre la pagina, in orizzontale muove il cursore.
          className="relative mt-4 h-30 cursor-crosshair touch-pan-y rounded-sm lg:h-40"
        >
          <svg aria-hidden viewBox={`0 0 ${VIEW_W} 100`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <path d={area} className="fill-accent-muted" />
          </svg>
          <div aria-hidden className="absolute inset-x-0 bottom-0 border-t border-border" />
          {!scale.showLimit && (
            <div aria-hidden className="absolute inset-x-0 border-t border-border" style={{ top: `${yPct(guide)}%` }}>
              <span className="absolute right-0 bottom-0.5 text-xs text-muted tabular-nums">{formatPower(guide)}</span>
            </div>
          )}
          {scale.showLimit && (
            <div aria-hidden className="absolute inset-x-0 border-t-2 border-dashed border-warning" style={{ top: `${yPct(limitWatts)}%` }}>
              <span className="absolute right-0 bottom-0.5 text-xs font-semibold text-warning tabular-nums">limite {formatPower(limitWatts)}</span>
            </div>
          )}
          <svg aria-hidden viewBox={`0 0 ${VIEW_W} 100`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible text-accent">
            <path d={line} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>

          {/* Il picco, segnato anche senza cursore. */}
          <span aria-hidden className="absolute size-2.5 -translate-1/2 rounded-full bg-accent ring-2 ring-surface"
            style={{ left: `${xPct(summary.peak.at)}%`, top: `${yPct(summary.peak.watts)}%` }} />

          {cursor && (
            <>
              <div aria-hidden className="absolute inset-y-0 w-px -translate-x-1/2 bg-border-strong" style={{ left: `${xPct(cursor.at)}%` }} />
              <span aria-hidden className="absolute size-3.5 -translate-1/2 rounded-full bg-foreground ring-2 ring-surface"
                style={{ left: `${xPct(cursor.at)}%`, top: `${yPct(cursor.watts)}%` }} />
            </>
          )}
        </div>

        <div aria-hidden className="mt-1.5 flex justify-between text-xs text-muted tabular-nums">
          {[0, 2, 4].map((hours) => (
            <span key={hours}>{formatTime(new Date(startMs + hours * 3_600_000).toISOString())}</span>
          ))}
          <span>{stale ? formatTime(new Date(endMs).toISOString()) : 'adesso'}</span>
        </div>
      </div>

      <details className="group -mb-2 mt-1">
        <summary className="flex min-h-11 list-none items-center gap-1 text-sm font-bold text-muted [&::-webkit-details-marker]:hidden">
          Mezz’ora per mezz’ora
          <ChevronDown className="size-4.5 transition-transform group-open:rotate-180" strokeWidth={2.2} aria-hidden />
        </summary>
        <p className="pb-2 text-detail text-muted tabular-nums">In media {formatPower(summary.averageWatts)}, {formatKwh(summary.kwh)} in tutto.</p>
        <table className="mb-2 w-full text-sm">
          <caption className="sr-only">Potenza media e di picco per mezz’ora nelle ultime 6 ore</caption>
          <thead>
            <tr className="text-left text-detail text-muted">
              <th scope="col" className="py-1 font-medium">Dalle</th>
              <th scope="col" className="py-1 text-right font-medium">Media</th>
              <th scope="col" className="py-1 text-right font-medium">Picco</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {halfHourRows(points).map((row) => (
              <tr key={row.from}>
                <td className="py-2 tabular-nums">{formatTime(row.from)}</td>
                <td className="py-2 text-right tabular-nums">{formatPower(row.averageWatts)}</td>
                <td className="py-2 text-right tabular-nums">{formatPower(row.peakWatts)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}
