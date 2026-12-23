'use client'

import { useDeferredValue, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ChevronDown, ChevronRight, Search, X } from 'lucide-react'
import { ExpenseRow } from '@/components/ExpenseRow'
import { SettlementRow } from '@/components/SettlementRow'
import { UpcomingList } from '@/components/UpcomingList'
import { Button } from '@/components/ui/Button'
import { Card, Panel, SectionTitle } from '@/components/ui/Card'
import { expenseArrival } from '@/lib/arrivals'
import { CATEGORY_LABELS, formatDate, formatEur, formatWeekdayShort, romeDateKey, splitNote, todayISO } from '@/lib/fmt'
import { historyGroup, monthTitle, type HistoryGroup } from '@/lib/history-groups'
import type { SettlementWithNames } from '@/lib/queries'
import { personColors } from '@/lib/theme'
import { splitUpcoming } from '@/lib/upcoming-expenses'
import { cn } from '@/lib/utils'
import { Constants, type Tables } from '@/types/database'

type Expense = Tables<'expenses'>
interface Props {
  expenses: Expense[]
  settlements: SettlementWithNames[]
  /** Effetto sul saldo di chi guarda, per id delle spese aperte. */
  contributions: Record<string, number>
  profiles: Tables<'profiles'>[]
  userId: string
  /** `net_position` di chi guarda, da `v_user_open_balance`. */
  net: number | null
}

/** Una riga dell'elenco: una spesa o un conguaglio, al suo posto nel tempo. */
type Entry =
  | { kind: 'expense'; day: string; at: number; expense: Expense }
  | { kind: 'settlement'; day: string; at: number; settlement: SettlementWithNames }

const sum = (expenses: Expense[]) => expenses.reduce((total, e) => total + Math.round(e.amount * 100), 0) / 100

export function SpeseFiltri({ expenses, settlements, contributions, profiles, userId, net }: Props) {
  const params = useSearchParams()
  const colors = personColors(profiles)
  const nameOf = (id: string) => profiles.find((p) => p.id === id)?.display_name ?? '—'
  const otherName = profiles.find((p) => p.id !== userId)?.display_name ?? 'l’altra persona'

  const status = ['aperte', 'saldate'].includes(params.get('stato') ?? '') ? params.get('stato')! : ''
  const category = Constants.public.Enums.expense_category.find((c) => c === params.get('cat')) ?? ''
  const payer = profiles.find((p) => p.id === params.get('chi'))?.id ?? ''
  // La ricerca ha uno stato suo: l'URL si aggiorna con replaceState, che il
  // router applica in una transizione, e un campo controllato da un valore
  // che arriva in ritardo perde lettere e fa saltare il cursore a fine riga.
  // L'URL resta la memoria dei filtri (ritorno dal dettaglio, link).
  const [query, setQuery] = useState(() => params.get('q') ?? '')
  const deferredQuery = useDeferredValue(query)
  const today = todayISO()
  const currentMonth = today.slice(0, 7)
  const period = params.get('periodo')
  const legacyMonth = period === 'corrente' ? currentMonth : period === 'scorso' ? shiftMonth(currentMonth, -1) : ''
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.get('mese') ?? '') ? params.get('mese')! : legacyMonth
  const from = /^\d{4}-\d{2}-\d{2}$/.test(params.get('da') ?? '') ? params.get('da')! : ''
  const until = /^\d{4}-\d{2}-\d{2}$/.test(params.get('a') ?? '') ? params.get('a')! : ''
  // Le spese chiuse da un conguaglio: ci si arriva dalla sua riga o dal
  // dettaglio di una spesa saldata. Un id che non esiste non filtra niente.
  const settlementFilter = settlements.find((s) => s.id === params.get('conguaglio'))
  const hasFilter = Boolean(status || category || payer || month || from || until || settlementFilter || query)

  function search(value: string) {
    setQuery(value)
    update('q', value, value)
  }
  function reset() {
    setQuery('')
    window.history.replaceState(null, '', '/spese')
  }
  function update(key: string, value: string, q = query) {
    const next = new URLSearchParams(params.toString())
    if (q) next.set('q', q)
    else next.delete('q')
    if (value) next.set(key, value)
    else next.delete(key)
    if (key === 'mese') { next.delete('periodo'); next.delete('da'); next.delete('a') }
    const suffix = next.toString()
    window.history.replaceState(null, '', suffix ? '/spese?' + suffix : '/spese')
  }

  const needle = deferredQuery.trim().toLocaleLowerCase('it')
  const filtered = expenses.filter((e) =>
    (!status || (status === 'aperte' ? e.settlement_id === null : e.settlement_id !== null))
    && (!category || e.category === category)
    && (!payer || e.paid_by === payer)
    && (!month || e.expense_date.startsWith(month))
    && (!from || e.expense_date >= from) && (!until || e.expense_date <= until)
    && (!needle || e.description.toLocaleLowerCase('it').includes(needle))
    && (!settlementFilter || e.settlement_id === settlementFilter.id),
  )
  // I conguagli seguono gli stessi filtri dove hanno senso: nessuna categoria,
  // nessuna spesa aperta, nessun pagante. Nella ricerca si trovano per nota, o
  // scrivendo «cong…» o «sald…» (da quattro lettere: «co» li mostrerebbe tutti
  // cercando «Coop»).
  const visibleSettlements = settlements.filter((s) => {
    const day = romeDateKey(s.settled_at)
    return status !== 'aperte' && !category && !payer
      && (!settlementFilter || s.id === settlementFilter.id)
      && (!month || day.startsWith(month)) && (!from || day >= from) && (!until || day <= until)
      && (!needle || (s.notes ?? '').toLocaleLowerCase('it').includes(needle)
        || (needle.length >= 4 && ['conguaglio', 'saldo regolato'].some((word) => word.startsWith(needle))))
  })
  // Le spese datate dopo oggi stanno in cima, in una sezione loro e dalla più
  // vicina; sotto restano quelle già avvenute.
  const { upcoming, past } = splitUpcoming(filtered, today)
  const closedCount = new Map<string, number>()
  for (const e of expenses) {
    if (e.settlement_id) closedCount.set(e.settlement_id, (closedCount.get(e.settlement_id) ?? 0) + 1)
  }
  // Dentro un giorno conta l'ora: le spese inserite prima di un conguaglio
  // stanno sotto la sua riga, quelle inserite dopo sopra.
  const entries: Entry[] = [
    ...past.map((expense): Entry => ({ kind: 'expense', day: expense.expense_date, at: Date.parse(expense.created_at), expense })),
    ...visibleSettlements.map((settlement): Entry => ({ kind: 'settlement', day: romeDateKey(settlement.settled_at), at: Date.parse(settlement.settled_at), settlement })),
  ].sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at)
  const groups: { group: HistoryGroup; entries: Entry[] }[] = []
  for (const entry of entries) {
    const group = historyGroup(entry.day, today)
    const last = groups[groups.length - 1]
    if (last?.group.key === group.key) last.entries.push(entry)
    else groups.push({ group, entries: [entry] })
  }

  const months = [...new Set([...expenses.map((e) => e.expense_date.slice(0, 7)), currentMonth, ...(month ? [month] : [])])].sort().reverse()
  // Il ritorno dal dettaglio usa la ricerca del campo, non quella dell'URL,
  // che può essere indietro di un tasto.
  const returnParams = new URLSearchParams(params.toString())
  if (query) returnParams.set('q', query)
  else returnParams.delete('q')
  const returnHref = '/spese' + (returnParams.toString() ? '?' + returnParams.toString() : '')

  return (
    <>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" aria-hidden />
        <input type="search" enterKeyHint="search" autoComplete="off" aria-label="Cerca una spesa" placeholder="Cerca" value={query}
          onChange={(e) => search(e.target.value)}
          className="h-12 w-full rounded-field bg-surface pr-12 pl-11 text-base font-medium outline-none placeholder:text-muted placeholder:opacity-100 focus-visible:outline-3 focus-visible:-outline-offset-1 focus-visible:outline-accent" />
        {query && (
          <button type="button" aria-label="Cancella ricerca" onClick={() => search('')} className="absolute top-0.5 right-0.5 flex size-11 items-center justify-center rounded-full"><X className="size-5" aria-hidden /></button>
        )}
      </div>

      <div role="group" aria-label="Filtri" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
        <FilterChip label="Stato" value={status} onChange={(v) => update('stato', v)} all="Aperte e saldate"
          options={[['aperte', 'Aperte'], ['saldate', 'Saldate']]} />
        <FilterChip label="Mese" value={from || until ? 'periodo' : month} onChange={(v) => v !== 'periodo' && update('mese', v)} all="Tutti i mesi"
          short={(from || until) ? 'Periodo' : month ? monthTitle(month).replace(` ${today.slice(0, 4)}`, '') : undefined}
          options={[...(from || until ? [['periodo', `Dal ${from ? formatDate(from) : 'primo giorno'} al ${until ? formatDate(until) : 'giorno di oggi'}`] as const] : []), ...months.map((m) => [m, monthTitle(m)] as const)]} />
        <FilterChip label="Categoria" value={category} onChange={(v) => update('cat', v)} all="Tutte le categorie"
          options={Constants.public.Enums.expense_category.map((c) => [c, CATEGORY_LABELS[c]] as const)} />
        <FilterChip label="Chi" value={payer} onChange={(v) => update('chi', v)} all="Chiunque abbia pagato"
          options={profiles.map((p) => [p.id, p.id === userId ? 'Hai pagato tu' : `Ha pagato ${p.display_name}`] as const)} />
      </div>

      {hasFilter ? (
        <div className="flex min-h-11 items-center justify-between gap-3 px-1" aria-live="polite">
          <p className="min-w-0 text-sm text-muted">
            {filtered.length} {filtered.length === 1 ? 'spesa' : 'spese'}, <span className="font-bold tabular-nums text-foreground">{formatEur(sum(filtered))}</span>
            {settlementFilter && <span className="block">chiuse con il saldo del {formatDate(settlementFilter.settled_at)}</span>}
          </p>
          <Button variant="ghost" size="sm" className="-mr-2 shrink-0" onClick={reset}>Togli i filtri</Button>
        </div>
      ) : net !== null && net !== 0 && (
        <Link href="/conguaglio" className="flex min-h-13 items-center gap-3 rounded-field bg-hero px-3.5 py-2 text-white">
          <span className="min-w-0 flex-1 text-row font-bold">{net < 0 ? `Devi ${formatEur(-net)} a ${otherName}` : `${otherName} ti deve ${formatEur(net)}`}</span>
          <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-hero-bar">Regola<ChevronRight className="size-4.5" strokeWidth={2.4} aria-hidden /></span>
        </Link>
      )}

      {entries.length === 0 && upcoming.length === 0 && (
        <Card className="px-5 py-10 text-center">
          <p className="font-display text-xl font-bold">{expenses.length ? 'Nessuna spesa così' : 'Ancora nessuna spesa'}</p>
          <p className="mt-1.5 text-sm text-muted">{expenses.length ? 'Prova a togliere un filtro.' : 'Tocca + per aggiungere la prima.'}</p>
        </Card>
      )}

      <UpcomingList
        arrivals={upcoming.map((e) => expenseArrival(e, contributions[e.id]))}
        today={today} userId={userId} profiles={profiles} colors={colors} net={net} returnHref={returnHref}
      />

      {groups.map(({ group, entries: rows }) => {
        const spent = rows.flatMap((row) => row.kind === 'expense' ? [row.expense] : [])
        return (
          <section key={group.key} aria-labelledby={`gruppo-${group.key}`} className="flex flex-col gap-2">
            <SectionTitle id={`gruppo-${group.key}`} title={group.title} aside={spent.length > 1 ? formatEur(sum(spent)) : undefined} />
            <Panel>
              {rows.map((row) => {
                const day = group.single ? undefined : shortDay(row.day)
                if (row.kind === 'settlement') return (
                  <SettlementRow key={row.settlement.id} settlement={row.settlement} day={day} expenseCount={closedCount.get(row.settlement.id) ?? 0}
                    href={settlementFilter ? undefined : '/spese?conguaglio=' + row.settlement.id} />
                )
                const e = row.expense
                return (
                  <ExpenseRow key={e.id} expense={e} color={colors[e.paid_by]} returnHref={returnHref} contribution={contributions[e.id]}
                    subtitle={[day, e.paid_by === userId ? 'hai pagato tu' : `ha pagato ${nameOf(e.paid_by)}`, splitNote(e.split_rule, e.paid_by, userId, profiles)].filter(Boolean).join(' · ')} />
                )
              })}
            </Panel>
          </section>
        )
      })}
    </>
  )
}

/** «dom 20»: il mese lo dice il titolo del gruppo. */
const shortDay = (day: string) => formatWeekdayShort(day).replace(/\s\p{L}+\.?$/u, '')

/**
 * Un filtro: il disegno è nostro, la scelta è il menu a tendina del telefono,
 * steso sopra e invisibile. Su iOS è la rotella, su Android l'elenco, e la
 * tastiera e gli screen reader lo usano come un `select` qualunque.
 */
function FilterChip({ label, value, short, onChange, all, options }: {
  label: string
  value: string
  /** Testo del chip acceso, se diverso dalla voce del menu. */
  short?: string
  onChange: (value: string) => void
  /** La voce che toglie il filtro. */
  all: string
  options: readonly (readonly [string, string])[]
}) {
  const active = value !== ''
  return (
    <span className={cn('relative flex h-11 shrink-0 items-center gap-0.5 rounded-xl text-detail font-bold whitespace-nowrap has-focus-visible:outline-3 has-focus-visible:-outline-offset-1 has-focus-visible:outline-accent',
      active ? 'bg-accent-muted px-3 text-accent-soft' : 'bg-surface pr-2 pl-3')}>
      <span aria-hidden>{active ? short ?? options.find(([v]) => v === value)?.[1] : label}</span>
      {!active && <ChevronDown className="size-4 text-muted" strokeWidth={2.4} aria-hidden />}
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 size-full cursor-pointer appearance-none text-base opacity-0">
        <option value="">{all}</option>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </span>
  )
}

function shiftMonth(value: string, offset: number) {
  const [year, month] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1 + offset, 1))
  return date.toISOString().slice(0, 7)
}
