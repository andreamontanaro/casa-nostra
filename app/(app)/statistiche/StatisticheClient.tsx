'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeftRight, ChevronRight } from 'lucide-react'
import { CategoryIcon } from '@/components/CategoryIcon'
import { BigAmount } from '@/components/ui/BigAmount'
import { Card, Panel, SectionTitle } from '@/components/ui/Card'
import { ListRow } from '@/components/ui/ListRow'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { CATEGORY_LABELS, formatDate, formatEur } from '@/lib/fmt'
import type { SettlementWithNames } from '@/lib/queries'
import type { Tables } from '@/types/database'
import { type Period, deltaPercent, getPeriodRange, getPreviousPeriodRange, groupExpensesByCategory, groupExpensesByMonth, inRange, sumAmounts, rangeLabel, historyRangeQuery } from './period'

export function StatisticheClient({ expenses, settlements }: { expenses: Tables<'expenses'>[]; settlements: SettlementWithNames[] }) {
  const [period, setPeriod] = useState<Period>('3months')
  const now = useMemo(() => new Date(), [])
  const range = getPeriodRange(period, now)
  const previous = getPreviousPeriodRange(period, now)
  const filtered = expenses.filter((e) => inRange(e.expense_date, range))
  const total = sumAmounts(filtered)
  const previousTotal = previous ? sumAmounts(expenses.filter((e) => inRange(e.expense_date, previous))) : null
  const delta = previousTotal === null ? null : deltaPercent(total, previousTotal)
  const categories = groupExpensesByCategory(filtered)
  const months = groupExpensesByMonth(expenses, 12, now)
  const max = Math.max(1, ...months.map((m) => m.total))
  const transfers = settlements.filter((s) => inRange(s.settled_at, range))
  const transferred = sumAmounts(transfers)
  function historyHref(category?: string) {
    const params = historyRangeQuery(range)
    if (category) params.set('cat', category)
    return '/spese?' + params.toString()
  }

  return (
    <>
      <SegmentedControl groupId="stats-period" label="Periodo" value={period} onChange={(value) => setPeriod(value as Period)}
        options={[{ value: 'month', label: 'Mese' }, { value: '3months', label: '3 mesi' }, { value: 'year', label: 'Anno' }, { value: 'all', label: 'Tutto' }]} />

      <section aria-label="Totale del periodo" className="px-1 pt-1.5" aria-live="polite">
        <p className="text-sm text-muted">Spesa totale, {rangeLabel(range)}</p>
        <BigAmount value={total} max={2.75} className="mt-0.5" />
        {previous && (
          <p className="mt-1 text-sm text-muted">
            {delta === null ? 'Prima non c’erano spese con cui confrontare.' : <><span className="font-bold text-foreground tabular-nums">{delta > 0 ? '+' : ''}{delta.toFixed(0)}%</span> rispetto al periodo {rangeLabel(previous)}, {formatEur(previousTotal ?? 0)}</>}
          </p>
        )}
      </section>

      <section aria-labelledby="ultimi-mesi" className="flex flex-col gap-2 pt-1.5">
        <SectionTitle id="ultimi-mesi" title="Ultimi 12 mesi" />
        <Card className="p-3.5">
          {/* Una colonna è anche un link: apre le spese di quel mese. */}
          <ul className="flex h-44 items-stretch gap-1">
            {months.map((month, i) => (
              <li key={month.monthKey} className="min-w-0 flex-1">
                <Link href={'/spese?mese=' + month.monthKey} aria-label={`${month.label} ${month.year}: ${formatEur(month.total)}`} title={`${month.label} ${month.year}: ${formatEur(month.total)}`}
                  className="flex h-full flex-col justify-end gap-1.5 rounded-lg text-center">
                  <span aria-hidden className={i === months.length - 1 ? 'block w-full rounded-md bg-accent' : 'block w-full rounded-md bg-accent-mid'} style={{ height: month.total ? `max(3px, ${month.total / max * 84}%)` : 3, opacity: month.total ? 1 : 0.35 }} />
                  <span aria-hidden className="text-xs leading-4 font-semibold text-muted">{month.label.charAt(0).toUpperCase()}</span>
                </Link>
              </li>
            ))}
          </ul>
          <details className="mt-1.5 border-t border-border">
            <summary className="flex min-h-11 list-none items-center gap-1 text-sm font-bold text-accent [&::-webkit-details-marker]:hidden">Mese per mese</summary>
            <table className="w-full text-sm">
              <caption className="sr-only">Spese mensili negli ultimi dodici mesi</caption>
              <thead className="sr-only"><tr><th scope="col">Mese</th><th scope="col">Totale</th></tr></thead>
              <tbody className="divide-y divide-border">
                {[...months].reverse().map((month) => (
                  <tr key={month.monthKey}>
                    <th scope="row" className="text-left font-semibold"><Link className="flex min-h-11 items-center" href={'/spese?mese=' + month.monthKey}>{month.label} {month.year}</Link></th>
                    <td className="text-right font-bold tabular-nums">{formatEur(month.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </Card>
      </section>

      <section aria-labelledby="per-categoria" className="flex flex-col gap-2 pt-1.5">
        <SectionTitle id="per-categoria" title="Per categoria"
          aside={filtered.length > 0 && <Link href={historyHref()} className="-my-3 inline-flex min-h-11 items-center font-bold text-accent">Vedi le {filtered.length} spese</Link>} />
        {categories.length === 0 ? <Card className="px-4 py-8 text-center text-sm text-muted">Nessuna spesa in questo periodo.</Card> : (
          <Panel>
            {categories.map((item) => {
              const share = total ? item.total / total * 100 : 0
              return (
                <Link key={item.category} href={historyHref(item.category)} className="flex min-h-15.5 items-center gap-3 px-3.5 py-2.5 transition-colors focus-visible:-outline-offset-3 active:bg-surface-raised">
                  <CategoryIcon category={item.category} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-row font-bold">{CATEGORY_LABELS[item.category]}</span>
                      <span className="shrink-0 text-row font-bold tabular-nums">{formatEur(item.total)}</span>
                    </span>
                    <span aria-hidden className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-surface-raised"><span className="rounded-full bg-accent" style={{ width: `${Math.max(1.5, share)}%` }} /></span>
                    <span className="mt-1 block text-detail text-muted tabular-nums">{share.toFixed(0)}% · {item.count} {item.count === 1 ? 'spesa' : 'spese'}</span>
                  </span>
                </Link>
              )
            })}
          </Panel>
        )}
      </section>

      <section aria-labelledby="saldi-regolati" className="flex flex-col gap-2 pt-1.5">
        <SectionTitle id="saldi-regolati" title="Saldi regolati" aside={transfers.length > 0 ? `${transfers.length} · ${formatEur(transferred)}` : undefined} />
        <Panel>
          {transfers.map((s) => (
            <ListRow key={s.id} wrap href={'/spese?conguaglio=' + s.id}
              leading={<span className="flex size-10.5 shrink-0 items-center justify-center rounded-xl bg-surface-raised"><ArrowLeftRight className="size-5" aria-hidden /></span>}
              title={`${s.from_user?.display_name ?? '—'} a ${s.to_user?.display_name ?? '—'}`}
              subtitle={[formatDate(s.settled_at), s.notes && `«${s.notes}»`].filter(Boolean).join(' · ')}
              trailing={<span className="text-row font-bold">{formatEur(s.amount)}</span>} />
          ))}
          {transfers.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted">Nessuno in questo periodo.</p>}
          <ListRow href="/saldo?ritorno=/statistiche" title="Come si forma il saldo di adesso" trailing={<ChevronRight className="size-5 text-muted" aria-hidden />} />
        </Panel>
      </section>
    </>
  )
}
