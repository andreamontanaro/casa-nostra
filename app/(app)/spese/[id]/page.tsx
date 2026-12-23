import { notFound } from 'next/navigation'
import { ArrowLeftRight, ChevronRight } from 'lucide-react'
import {
  getCurrentUser,
  getExpenseAttachments,
  getExpenseById,
  getExpenseShares,
  getOpenBalance,
  getProfiles,
} from '@/lib/queries'
import { AttachmentList } from '@/components/AttachmentList'
import { CategoryIcon } from '@/components/CategoryIcon'
import { EditExpenseSheet } from '@/components/expense/EditExpenseSheet'
import { BackHeader } from '@/components/HeaderActions'
import { ShareBar } from '@/components/ShareBar'
import { Card, Panel, SectionTitle } from '@/components/ui/Card'
import { ListRow } from '@/components/ui/ListRow'
import { CATEGORY_LABELS, formatDate, formatDateTime, formatEur, splitPhrase, todayISO } from '@/lib/fmt'
import { expenseContribution } from '@/lib/spending'
import { personColors } from '@/lib/theme'
import { waitsForDate } from '@/lib/upcoming-expenses'

interface Props {
  params: Promise<{ id: string }>
  searchParams: Promise<{ ritorno?: string }>
}

export default async function SpesaDetailPage({ params, searchParams }: Props) {
  const { id } = await params
  const { ritorno } = await searchParams
  // Si torna da dove si è arrivati: Oggi, il saldo o Spese con i suoi filtri.
  const returnHref = ritorno === '/' || ritorno === '/spese' || ritorno === '/conguaglio' || ritorno?.startsWith('/spese?') ? ritorno : '/spese'

  const [expense, profiles, user, attachments, shares, balance] = await Promise.all([
    getExpenseById(id).catch(() => null),
    getProfiles(),
    getCurrentUser(),
    getExpenseAttachments(id).catch(() => []),
    getExpenseShares(id),
    getOpenBalance().catch(() => []),
  ])

  if (!expense || !user) notFound()

  const colors = personColors(profiles)
  const payer = profiles.find((p) => p.id === expense.paid_by)
  const other = profiles.find((p) => p.id !== user.id)
  const { settlement } = expense
  const waiting = waitsForDate(expense, todayISO())
  const shareOf = (userId?: string) => shares.find((s) => s.user_id === userId)?.user_share ?? null
  const mine = shareOf(user.id)
  const theirs = shareOf(other?.id)
  const contribution = mine === null ? null : expenseContribution(expense, mine, user.id)
  const net = balance.find((r) => r.user_id === user.id)?.net_position ?? null
  // `updated_at` si muove anche quando un conguaglio chiude la spesa: la RPC
  // gira in una transazione sola, quindi in quel caso coincide al microsecondo
  // con `settled_at` e non è una modifica di nessuno.
  const updatedAt = Date.parse(expense.updated_at)
  const edited = updatedAt !== Date.parse(expense.created_at)
    && (!settlement || updatedAt !== Date.parse(settlement.settled_at))

  const effect = settlement ? 'Saldata: non pesa più sul saldo.'
    : contribution === null ? null
      : contribution === 0 ? 'Non sposta il saldo.'
        : `${contribution > 0 ? (waiting ? 'Riceverai' : 'Ricevi') : waiting ? 'Dovrai' : 'Devi'} ${formatEur(Math.abs(contribution))}${waiting ? `, dal ${formatDate(expense.expense_date).replace(/\s\d{4}$/, '')}` : ''}.`

  return (
    <div className="flex flex-col gap-5 px-4 lg:mx-auto lg:w-full lg:max-w-2xl">
      <BackHeader title="Spesa" href={returnHref} />

      <section className="flex flex-col gap-3 px-1">
        <div className="flex items-center gap-3">
          <CategoryIcon category={expense.category} color={colors[expense.paid_by]} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="break-words text-lg leading-6 font-extrabold">{expense.description}</h2>
            <p className="text-sm text-muted">{formatDate(expense.expense_date)}</p>
          </div>
        </div>
        <p className="font-display text-display font-bold tracking-[-.035em] whitespace-nowrap tabular-nums" style={{ fontSize: `min(3.375rem, calc((100vw - 3rem) / ${Math.max(4, formatEur(expense.amount).length * 0.52)}))` }}>{formatEur(expense.amount)}</p>
      </section>

      {mine !== null && theirs !== null && (
        <section aria-labelledby="spesa-quote">
          <Card className="p-4">
            <h3 id="spesa-quote" className="sr-only">Come la dividete</h3>
            <ShareBar mine={mine} theirs={theirs} otherName={other?.display_name ?? 'L’altra persona'} otherColor={other && colors[other.id]} />
            {effect && <p className="mt-1 text-sm text-muted">{effect}</p>}
          </Card>
        </section>
      )}

      <Panel>
        <Fact label="Ha pagato" value={expense.paid_by === user.id ? 'Tu' : payer?.display_name ?? '—'} />
        <Fact label="Divisione" value={splitPhrase(expense.split_rule, expense.paid_by, user.id, profiles)} />
        <Fact label="Categoria" value={CATEGORY_LABELS[expense.category]} />
      </Panel>

      {attachments.length > 0 && (
        <section aria-labelledby="spesa-allegati" className="flex flex-col gap-2">
          <SectionTitle id="spesa-allegati" as="h3" title="Allegati" />
          <AttachmentList attachments={attachments} readOnly={expense.settlement_id !== null} />
        </section>
      )}

      {settlement && (
        <Panel>
          <ListRow
            wrap
            href={`/spese?conguaglio=${settlement.id}`}
            leading={<span className="flex size-10.5 shrink-0 items-center justify-center rounded-xl bg-surface-raised"><ArrowLeftRight className="size-5" aria-hidden /></span>}
            title={`Saldata il ${formatDate(settlement.settled_at)}`}
            subtitle={`${settlement.from_user?.display_name ?? '—'} ha versato ${formatEur(settlement.amount)} a ${settlement.to_user?.display_name ?? '—'}`}
            trailing={<ChevronRight className="size-5 text-muted" aria-hidden />}
          />
        </Panel>
      )}

      <p className="px-1 text-detail text-muted">
        Aggiunta{expense.created_by_profile ? ` da ${expense.created_by_profile.display_name}` : ''} il {formatDateTime(expense.created_at)}
        {edited && <> · modificata il {formatDateTime(expense.updated_at)}</>}
        {settlement && '. Una spesa saldata non si può più modificare.'}
      </p>

      {!settlement && (
        <EditExpenseSheet
          expense={expense}
          profiles={profiles}
          currentUserId={user.id}
          attachmentCount={attachments.length}
          returnHref={returnHref}
          net={net === null || contribution === null ? null : Math.round((net - (waiting ? 0 : contribution)) * 100) / 100}
        />
      )}
    </div>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-h-13 items-center justify-between gap-4 px-3.5 py-2">
      <span className="text-row text-muted">{label}</span>
      <span className="min-w-0 text-right text-row font-bold break-words">{value}</span>
    </div>
  )
}
