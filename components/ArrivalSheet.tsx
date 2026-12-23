'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setExpenseCountEarly } from '@/app/actions/expenses'
import { anticipateSubscriptionAction } from '@/app/actions/subscriptions'
import { CategoryIcon } from '@/components/CategoryIcon'
import { Button } from '@/components/ui/Button'
import { RadioRow } from '@/components/ui/RadioRow'
import { Sheet } from '@/components/ui/Sheet'
import type { Arrival } from '@/lib/arrivals'
import { formatDate, formatDateShort, formatDay, formatEur, splitPhrase } from '@/lib/fmt'
import type { Accent } from '@/lib/theme'
import { toast } from '@/lib/toast'
import type { Tables } from '@/types/database'

/** «28 dicembre»: l'anno non serve, è sempre a pochi giorni. */
const dayMonth = (date: string) => formatDate(date).replace(/\s\d{4}$/, '')

/**
 * Una spesa in arrivo: quando entra nel saldo, e come cambia il saldo di oggi
 * se entra subito.
 *
 * Una spesa futura ha già la sua scelta («Conta subito nel saldo»,
 * `count_early`) e qui la si cambia. Un abbonamento invece non è ancora una
 * spesa: per farlo entrare prima lo si anticipa, e la data con cui registrarlo
 * la sceglie ogni volta chi anticipa — nessuna è preselezionata, tranne quando
 * coincidono.
 */
export function ArrivalSheet({ arrival, open, onClose, today, userId, profiles, colors, net, returnHref = '/' }: {
  arrival: Arrival | null
  open: boolean
  onClose: () => void
  today: string
  userId: string
  profiles: Tables<'profiles'>[]
  colors: Record<string, Accent>
  /** `net_position` di chi guarda, per l'anteprima. Senza, la riga non c'è. */
  net?: number | null
  returnHref?: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  // null = ancora da scegliere (solo abbonamenti).
  const [choice, setChoice] = useState<string | null>(() =>
    !arrival ? null
      : arrival.kind === 'expense' ? (arrival.countEarly ? 'now' : 'wait')
        : arrival.date === today ? today : null)
  if (!arrival) return null

  const isExpense = arrival.kind === 'expense'
  const payer = arrival.paidBy === userId ? 'paghi tu' : `paga ${profiles.find((p) => p.id === arrival.paidBy)?.display_name ?? '—'}`
  const other = profiles.find((p) => p.id !== userId)?.display_name ?? 'l’altra persona'

  const entersNow = isExpense ? choice === 'now' : choice !== null
  const before = net ?? 0
  const base = before - (isExpense && arrival.countEarly ? arrival.contribution ?? 0 : 0)
  const after = Math.round((base + (entersNow ? arrival.contribution ?? 0 : 0)) * 100) / 100
  const changed = Math.round(after * 100) !== Math.round(before * 100)

  const options = isExpense
    ? [
        { value: 'wait', title: `Il ${dayMonth(arrival.date)}`, hint: 'Il giorno dell’addebito, da sola' },
        { value: 'now', title: 'Subito', hint: arrival.paidBy === userId ? 'Come se l’avessi già pagata' : 'Come se fosse già pagata' },
      ]
    : arrival.date === today
      ? [{ value: today, title: 'Oggi', hint: 'Il giorno dell’addebito' }]
      : [
          { value: today, title: `Con la data di oggi, ${formatDateShort(today)}`, hint: 'Come se fosse già addebitato' },
          { value: arrival.date, title: `Con la data del ${dayMonth(arrival.date)}`, hint: 'Il giorno dell’addebito' },
        ]

  function confirm() {
    if (!arrival || !choice) return
    if (arrival.kind === 'expense' && (choice === 'now') === arrival.countEarly) return onClose()
    startTransition(async () => {
      const result = arrival.kind === 'expense'
        ? await setExpenseCountEarly(arrival.id, choice === 'now')
        : await anticipateSubscriptionAction(arrival.id, arrival.date, choice)
      if ('error' in result && result.error) return void toast.error(result.error)
      toast.success(
        arrival.kind === 'subscription' ? `${arrival.description}: ${formatEur(arrival.amount)} nel saldo.`
          : choice === 'now' ? `${arrival.description} è nel saldo.`
            : `${arrival.description} entra nel saldo il ${dayMonth(arrival.date)}.`)
      onClose()
    })
  }

  return (
    <Sheet open={open} onOpenChange={(o) => !o && !pending && onClose()} title="In arrivo"
      footer={
        <div className="flex gap-2.5">
          <Button variant="outline" size="lg" className="min-w-0 flex-1 px-3" disabled={pending}
            onClick={() => router.push(isExpense ? `/spese/${arrival.id}?ritorno=${encodeURIComponent(returnHref)}` : '/abbonamenti')}>
            {isExpense ? 'Modifica' : 'Gestisci'}
          </Button>
          <Button size="lg" className="min-w-0 flex-[1.4] px-3" onClick={confirm} loading={pending} disabled={!choice}>
            {isExpense ? 'Conferma' : choice ? `Registra ${formatEur(arrival.amount)}` : 'Scegli la data'}
          </Button>
        </div>
      }>
      <div className="flex flex-col gap-4.5 px-4 pt-1 pb-2">
        <div className="flex items-center gap-3">
          <CategoryIcon category={arrival.category} color={colors[arrival.paidBy]} size="lg" />
          <div className="min-w-0 flex-1">
            <h3 className="text-lg leading-6 font-extrabold break-words">{arrival.description}</h3>
            <p className="text-sm text-muted">{formatDay(arrival.date, today)} · {payer} · {splitPhrase(arrival.splitRule, arrival.paidBy, userId, profiles)}</p>
          </div>
          <p className="shrink-0 font-display text-2xl leading-7 font-bold tracking-[-.03em] tabular-nums">{formatEur(arrival.amount)}</p>
        </div>

        <fieldset className="flex flex-col gap-2" disabled={pending}>
          <legend className="mb-2.5 px-1 text-row font-extrabold">Quando entra nel saldo?</legend>
          {!isExpense && (
            <p className="-mt-1.5 px-1 pb-1 text-sm text-muted">
              {arrival.date === today ? 'Se non fai niente entra da solo oggi, all’ora degli avvisi.' : `Se non fai niente entra da solo il ${dayMonth(arrival.date)}.`} Per farlo entrare subito, scegli con che data registrarlo.
            </p>
          )}
          {options.map((option) => (
            <RadioRow key={option.value} name="arrivo" checked={choice === option.value} onSelect={() => setChoice(option.value)} title={option.title} hint={option.hint} />
          ))}
        </fieldset>

        {net != null && arrival.contribution != null && (
          <p aria-live="polite" className="flex items-center justify-between gap-3 px-1">
            <span className="min-w-0 text-row font-semibold">{after < 0 ? `Oggi devi a ${other}` : after > 0 ? `Oggi ${other} ti deve` : 'Oggi siete in pari'}</span>
            <span className="flex items-baseline gap-2.5 tabular-nums">
              {changed && <s className="text-row text-muted">{formatEur(Math.abs(before))}</s>}
              <span className="font-display text-[1.75rem] leading-8 font-bold tracking-[-.03em]">{formatEur(Math.abs(after))}</span>
            </span>
          </p>
        )}
      </div>
    </Sheet>
  )
}
