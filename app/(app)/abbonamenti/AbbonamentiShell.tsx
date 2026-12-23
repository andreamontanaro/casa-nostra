'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { FastForward, Pause, Play, Trash2 } from 'lucide-react'
import { deleteSubscriptionAction, saveSubscriptionAction, setSubscriptionActiveAction } from '@/app/actions/subscriptions'
import { ArrivalSheet } from '@/components/ArrivalSheet'
import { CategoryGrid } from '@/components/CategoryGrid'
import { AmountInput } from '@/components/ui/AmountInput'
import { BigAmount } from '@/components/ui/BigAmount'
import { Button } from '@/components/ui/Button'
import { Card, Panel, SectionTitle } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { Fab } from '@/components/ui/Fab'
import { FIELD_CLASS, Input } from '@/components/ui/Input'
import { ListRow } from '@/components/ui/ListRow'
import { RadioRow } from '@/components/ui/RadioRow'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Sheet } from '@/components/ui/Sheet'
import { subscriptionArrival } from '@/lib/arrivals'
import { parseEuroInput, previewExpenseShares } from '@/lib/expense-input'
import { DEFAULT_SPLIT, formatDateShort, formatEur, splitPhrase } from '@/lib/fmt'
import { monthTitle } from '@/lib/history-groups'
import {
  INTERVAL_LABELS,
  INTERVAL_OPTIONS,
  REMINDER_DAYS_BEFORE,
  addDays,
  cadenceFromDate,
  cadenceLabel,
  daysBetween,
  daysInMonth,
  isIsoDate,
  monthlyAmount,
  relativeDays,
} from '@/lib/subscriptions/schedule'
import type { SubscriptionFieldErrors, SubscriptionInput, SubscriptionView } from '@/lib/subscriptions/service'
import { personColors } from '@/lib/theme'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { Constants, type Tables } from '@/types/database'

type Profile = Tables<'profiles'>
type Category = (typeof Constants.public.Enums.expense_category)[number]
type SplitRule = (typeof Constants.public.Enums.split_rule)[number]

const SPLIT_ORDER: SplitRule[] = ['sixty_forty', 'fifty_fifty', 'full_other', 'custom']
const hourLabel = (hour: number) => `${String(hour).padStart(2, '0')}:00`
const every = (months: number) => (months === 1 ? 'ogni mese' : months === 12 ? 'ogni anno' : `ogni ${months} mesi`)

interface Props {
  subscriptions: SubscriptionView[]
  notifyHour: number
  profiles: Profile[]
  currentUserId: string
  today: string
  /** `net_position` di chi guarda, per l'anteprima di un anticipo. */
  net: number | null
  telegramConfigured: boolean
}

export function AbbonamentiShell({ subscriptions, notifyHour, profiles, currentUserId, today, net, telegramConfigured }: Props) {
  // `sub: null` = nuovo abbonamento. `key` cambia a ogni apertura, così il
  // foglio riparte dai dati giusti ma chiudendosi resta montato e scivola giù.
  const [sheet, setSheet] = useState<{ open: boolean; sub: SubscriptionView | null; key: number }>({ open: false, sub: null, key: 0 })
  const openSheet = (sub: SubscriptionView | null) => setSheet((s) => ({ open: true, sub, key: s.key + 1 }))
  // Il foglio dell'anticipo, aperto dal foglio di modifica (che intanto si chiude).
  const [anticipate, setAnticipate] = useState<{ open: boolean; sub: SubscriptionView | null; key: number }>({ open: false, sub: null, key: 0 })
  const colors = personColors(profiles)
  const active = subscriptions.filter((s) => s.active)
  const monthly = active.reduce((sum, s) => sum + monthlyAmount(Number(s.amount), s.interval_months), 0)

  return (
    <>
      {active.length > 0 && (
        <div className="flex items-end justify-between gap-3 px-1 pt-1.5">
          <div className="min-w-0">
            <p className="text-sm text-muted">Al mese, in media</p>
            <BigAmount value={monthly} max={2.375} />
          </div>
          <p className="mb-1.5 shrink-0 text-sm text-muted">{active.length} {active.length === 1 ? 'attivo' : 'attivi'}</p>
        </div>
      )}

      {subscriptions.length === 0 && (
        <Card className="px-6 py-10 text-center">
          <p className="font-display text-xl font-bold">Nessun abbonamento</p>
          <p className="mt-1.5 text-sm text-muted">Internet, streaming, assicurazione: li aggiungi una volta e si segnano da soli.</p>
        </Card>
      )}

      {groupByMonth(subscriptions, today).map(({ title, items }) => (
        <section key={title} aria-label={title} className="flex flex-col gap-2">
          <SectionTitle title={title} />
          <Panel>
            {items.map((sub) => {
              const days = daysBetween(today, sub.nextDue)
              const payer = sub.paid_by === currentUserId ? 'paghi tu' : `paga ${profiles.find((p) => p.id === sub.paid_by)?.display_name ?? '—'}`
              return (
                <ListRow
                  key={sub.id}
                  onClick={() => openSheet(sub)}
                  leading={<DateBox date={sub.nextDue} color={sub.active ? colors[sub.paid_by] : undefined} muted={!sub.active} />}
                  title={sub.description}
                  subtitle={[every(sub.interval_months), payer, splitPhrase(sub.split_rule, sub.paid_by, currentUserId, profiles)].join(' · ')}
                  trailing={
                    <>
                      <span className="text-row font-bold">{formatEur(Number(sub.amount))}</span>
                      {sub.active && days <= 7 && <span className="text-detail text-muted">{relativeDays(days)}</span>}
                    </>
                  }
                />
              )
            })}
          </Panel>
        </section>
      ))}

      <p className="px-1 text-detail text-muted">
        Si segnano da soli il giorno indicato, dalle {hourLabel(notifyHour)}.{' '}
        {telegramConfigured ? `Su Telegram vi avvisiamo ${REMINDER_DAYS_BEFORE} giorni prima.` : 'Telegram non è collegato, quindi senza avvisi.'}{' '}
        <Link href="/impostazioni#avvisi" className="-my-3 inline-flex min-h-11 items-center font-bold text-accent">Cambia l’ora</Link>
      </p>

      <Fab label="Nuovo abbonamento" onClick={() => openSheet(null)} />

      <SubscriptionSheet
        key={`modifica-${sheet.key}`}
        open={sheet.open}
        subscription={sheet.sub}
        onClose={() => setSheet((s) => ({ ...s, open: false }))}
        profiles={profiles}
        currentUserId={currentUserId}
        today={today}
        notifyHour={notifyHour}
        onAnticipate={(sub) => {
          setSheet((s) => ({ ...s, open: false }))
          setAnticipate((a) => ({ open: true, sub, key: a.key + 1 }))
        }}
      />

      <ArrivalSheet
        key={`anticipo-${anticipate.key}`}
        open={anticipate.open}
        arrival={anticipate.sub && subscriptionArrival(anticipate.sub, currentUserId, profiles)}
        onClose={() => setAnticipate((a) => ({ ...a, open: false }))}
        today={today}
        userId={currentUserId}
        profiles={profiles}
        colors={colors}
        net={net}
      />
    </>
  )
}

/** Il giorno del prossimo addebito, nel colore di chi paga. */
function DateBox({ date, color, muted }: { date: string; color?: string; muted: boolean }) {
  const month = new Intl.DateTimeFormat('it-IT', { month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`))
  return (
    <span data-accent={color} className={cn('flex h-11.5 w-11 shrink-0 flex-col items-center justify-center rounded-xl', muted ? 'bg-surface-raised text-muted' : 'bg-accent-muted text-accent-soft')}>
      <span className="font-display text-[1.1875rem] leading-5 font-bold tracking-[-.02em]">{Number(date.slice(8))}</span>
      <span className="text-[.71875rem] leading-3.5 font-bold">{month}</span>
    </span>
  )
}

/** Questo mese, il prossimo, più avanti; quelli sospesi in fondo. */
function groupByMonth(subscriptions: SubscriptionView[], today: string) {
  const thisMonth = today.slice(0, 7)
  const nextMonth = addDays(`${thisMonth}-01`, daysInMonth(Number(today.slice(0, 4)), Number(today.slice(5, 7)))).slice(0, 7)
  const name = (month: string) => monthTitle(month).replace(/\s\d{4}$/, '')
  const active = subscriptions.filter((s) => s.active).sort((a, b) => a.nextDue.localeCompare(b.nextDue))
  return [
    { title: name(thisMonth), items: active.filter((s) => s.nextDue.startsWith(thisMonth)) },
    { title: name(nextMonth), items: active.filter((s) => s.nextDue.startsWith(nextMonth)) },
    { title: 'Più avanti', items: active.filter((s) => s.nextDue.slice(0, 7) > nextMonth) },
    { title: 'Sospesi', items: subscriptions.filter((s) => !s.active) },
  ].filter((group) => group.items.length > 0)
}

// ------------------------------------------------------------
// Inserimento e modifica
// ------------------------------------------------------------

interface SheetProps {
  open: boolean
  subscription: SubscriptionView | null
  onClose: () => void
  profiles: Profile[]
  currentUserId: string
  today: string
  notifyHour: number
  onAnticipate: (sub: SubscriptionView) => void
}

function SubscriptionSheet({ open, subscription: sub, onClose, profiles, currentUserId, today, notifyHour, onAnticipate }: SheetProps) {
  const [amount, setAmount] = useState(sub ? Number(sub.amount).toFixed(2).replace('.', ',') : '')
  const [description, setDescription] = useState(sub?.description ?? '')
  const [category, setCategory] = useState<Category>((sub?.category as Category) ?? 'abbonamento')
  const [splitRule, setSplitRule] = useState<SplitRule>((sub?.split_rule as SplitRule) ?? DEFAULT_SPLIT.abbonamento)
  const [splitTouched, setSplitTouched] = useState(Boolean(sub))
  const [customOtherShare, setCustomOtherShare] = useState(
    sub?.custom_other_share != null ? Number(sub.custom_other_share).toFixed(2).replace('.', ',') : '',
  )
  const [paidBy, setPaidBy] = useState(sub?.paid_by ?? currentUserId)
  const [intervalMonths, setIntervalMonths] = useState(String(sub?.interval_months ?? 1))
  const [nextDue, setNextDue] = useState(sub?.nextDue ?? '')
  const [fieldErrors, setFieldErrors] = useState<SubscriptionFieldErrors>({})
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [pending, startTransition] = useTransition()

  const sharer = profiles.find((p) => p.id !== paidBy)
  const parsedAmount = parseEuroInput(amount)
  const parsedCustom = parseEuroInput(customOtherShare)
  const cadenceHint = isIsoDate(nextDue)
    ? `${cadenceLabel(cadenceFromDate(nextDue, Number(intervalMonths)), nextDue)}, dalle ${hourLabel(notifyHour)}.` +
      (Number(nextDue.slice(8)) > 28 ? ' Nei mesi più corti diventa l’ultimo giorno del mese.' : '')
    : 'Da questa data in poi, con la cadenza scelta.'

  function hint(rule: SplitRule) {
    if (rule === 'custom') return 'scrivi gli importi'
    if (parsedAmount === null) return undefined
    return previewExpenseShares(parsedAmount, rule, paidBy, parsedCustom, profiles)
      .map((p) => `${p.id === currentUserId ? 'tu' : p.display_name} ${formatEur(p.share)}`).join(', ')
  }

  function chooseCategory(next: Category) {
    setCategory(next)
    if (!splitTouched) setSplitRule(DEFAULT_SPLIT[next])
  }

  function save() {
    const input: SubscriptionInput = { amount, description, category, splitRule, customOtherShare, paidBy, nextDue, intervalMonths }
    startTransition(async () => {
      const result = await saveSubscriptionAction(sub?.id ?? null, input)
      if (result.ok) {
        toast.success(sub ? 'Abbonamento aggiornato' : 'Abbonamento aggiunto')
        onClose()
        return
      }
      setFieldErrors(result.fieldErrors ?? {})
      if (result.error) toast.error(result.error)
    })
  }

  function toggleActive() {
    if (!sub) return
    startTransition(async () => {
      const result = await setSubscriptionActiveAction(sub.id, !sub.active)
      if (result.error) return void toast.error(result.error)
      toast.success(sub.active ? 'Abbonamento sospeso' : 'Abbonamento riattivato')
      onClose()
    })
  }

  function remove() {
    if (!sub) return
    startTransition(async () => {
      const result = await deleteSubscriptionAction(sub.id)
      if (result.error) return void toast.error(result.error)
      setConfirmDelete(false)
      toast.success('Abbonamento eliminato', { description: 'Le spese già registrate restano.' })
      onClose()
    })
  }

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(o) => !o && !pending && onClose()}
        title={sub ? sub.description : 'Nuovo abbonamento'}
        footer={
          <Button onClick={save} loading={pending} size="lg" className="w-full">
            {sub ? 'Salva modifiche' : 'Aggiungi abbonamento'}
          </Button>
        }
      >
        <div className="flex flex-col gap-4.5 px-4 pt-1 pb-4">
          {sub?.canAnticipate && (
            <button type="button" onClick={() => onAnticipate(sub)} disabled={pending}
              className="flex min-h-15 items-center gap-3 rounded-card bg-accent-muted px-3.5 py-2.5 text-left text-accent-soft disabled:opacity-50">
              <FastForward className="size-5.5 shrink-0" aria-hidden />
              <span className="min-w-0">
                <span className="block text-row font-bold">Anticipa l’addebito</span>
                <span className="block text-detail">Arriva {relativeDays(daysBetween(today, sub.nextDue))}. Puoi metterlo nel saldo già adesso.</span>
              </span>
            </button>
          )}

          <Input label="Nome" name="description" id="subscription-name" placeholder="Internet casa" maxLength={80} autoComplete="off" autoCapitalize="sentences" disabled={pending}
            value={description} onChange={(e) => setDescription(e.target.value)} error={fieldErrors.description} />

          <AmountInput label="Importo di ogni addebito" name="amount" id="subscription-amount" value={amount} onChange={setAmount} disabled={pending} error={fieldErrors.amount} />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="subscription-next-due" className="px-1 text-detail font-semibold text-muted">Prossimo addebito</label>
            <input
              id="subscription-next-due"
              type="date"
              min={today}
              value={nextDue}
              disabled={pending}
              onChange={(e) => setNextDue(e.target.value)}
              aria-invalid={Boolean(fieldErrors.nextDue) || undefined}
              aria-describedby="subscription-next-due-hint"
              className={cn(FIELD_CLASS, fieldErrors.nextDue && 'outline-2 -outline-offset-1 outline-destructive')}
            />
            <p id="subscription-next-due-hint" className={cn('px-1 text-detail', fieldErrors.nextDue ? 'font-semibold text-destructive' : 'text-muted')}>{fieldErrors.nextDue ?? cadenceHint}</p>
          </div>

          <Group label="Ogni quanto">
            <SegmentedControl label="Ogni quanto" disabled={pending} value={intervalMonths} onChange={setIntervalMonths} className="grid grid-cols-3"
              options={INTERVAL_OPTIONS.map((n) => ({ value: String(n), label: INTERVAL_LABELS[n] }))} />
          </Group>

          <Group label="Chi paga">
            <SegmentedControl label="Chi paga" disabled={pending} value={paidBy} onChange={setPaidBy}
              options={[...profiles].sort((a) => (a.id === currentUserId ? -1 : 1)).map((p) => ({ value: p.id, label: p.id === currentUserId ? 'Tu' : p.display_name }))} />
          </Group>

          <Group label="Divisione">
            {SPLIT_ORDER.map((rule) => (
              <RadioRow key={rule} compact name="subscription-split" checked={splitRule === rule} disabled={pending}
                onSelect={() => { setSplitRule(rule); setSplitTouched(true) }}
                title={splitPhrase(rule, paidBy, currentUserId, profiles)} hint={hint(rule)} />
            ))}
            {splitRule === 'custom' && (
              <AmountInput name="custom_other_share" id="subscription-custom-share"
                label={sharer?.id === currentUserId ? 'La tua quota' : `Quota di ${sharer?.display_name ?? 'chi non paga'}`}
                value={customOtherShare} onChange={setCustomOtherShare} disabled={pending} error={fieldErrors.customOtherShare} />
            )}
          </Group>

          <Group label="Categoria">
            <CategoryGrid value={category} onChange={chooseCategory} disabled={pending} />
          </Group>

          {sub && (
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex gap-2.5">
                <Button variant="outline" className="min-w-0 flex-1 px-3" onClick={toggleActive} disabled={pending}>
                  {sub.active ? <Pause className="size-4.5" aria-hidden /> : <Play className="size-4.5" aria-hidden />}
                  {sub.active ? 'Sospendi' : 'Riattiva'}
                </Button>
                <Button variant="ghost" className="min-w-0 flex-1 px-3 text-destructive" onClick={() => setConfirmDelete(true)} disabled={pending}>
                  <Trash2 className="size-4.5" aria-hidden />Elimina
                </Button>
              </div>
              {sub.lastChargedOn && <p className="px-1 text-center text-detail text-muted">Ultimo addebito registrato il {formatDateShort(sub.lastChargedOn)}.</p>}
            </div>
          )}
        </div>
      </Sheet>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Eliminare l’abbonamento?"
        description="Non si registreranno più spese da questo abbonamento. Quelle già registrate restano."
        confirmLabel="Elimina"
        confirmVariant="destructive"
        onConfirm={remove}
        loading={pending}
      />
    </>
  )
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex flex-col gap-1.5"><p aria-hidden className="px-1 text-detail font-semibold text-muted">{label}</p>{children}</div>
}
