import { previewExpenseShares, type SplitProfile } from '@/lib/expense-input'
import { expenseContribution } from '@/lib/spending'
import type { SubscriptionView } from '@/lib/subscriptions/service'
import type { Tables } from '@/types/database'

/**
 * Ciò che sta per arrivare, in un elenco solo: le spese datate dopo oggi e gli
 * abbonamenti con l'addebito vicino. Per chi guarda sono la stessa cosa —
 * soldi che si muoveranno fra qualche giorno — anche se una spesa futura è già
 * registrata e un abbonamento no.
 */
export interface Arrival {
  kind: 'expense' | 'subscription'
  id: string
  description: string
  category: string
  amount: number
  /** Quando entra nel saldo da sola (YYYY-MM-DD). */
  date: string
  paidBy: string
  splitRule: string
  /** Solo spese: è già nel saldo (`count_early`). */
  countEarly: boolean
  /** Solo spese: era nel saldo ed è già stata chiusa da un conguaglio. */
  settled: boolean
  /** Effetto sul saldo di chi guarda, adesso o quando arriverà. */
  contribution?: number
}

export function expenseArrival(expense: Tables<'expenses'>, contribution: number | undefined): Arrival {
  return {
    kind: 'expense',
    id: expense.id,
    description: expense.description,
    category: expense.category,
    amount: expense.amount,
    date: expense.expense_date,
    paidBy: expense.paid_by,
    splitRule: expense.split_rule,
    countEarly: expense.count_early,
    settled: expense.settlement_id !== null,
    contribution,
  }
}

/**
 * Un abbonamento non è ancora una spesa e non ha quote sul database: l'effetto
 * è l'anteprima, la stessa del form di inserimento.
 */
export function subscriptionArrival(sub: SubscriptionView, userId: string, profiles: readonly SplitProfile[]): Arrival {
  const amount = Number(sub.amount)
  const share = previewExpenseShares(amount, sub.split_rule, sub.paid_by, sub.custom_other_share, profiles)
    .find((p) => p.id === userId)?.share
  return {
    kind: 'subscription',
    id: sub.id,
    description: sub.description,
    category: sub.category,
    amount,
    date: sub.nextDue,
    paidBy: sub.paid_by,
    splitRule: sub.split_rule,
    countEarly: false,
    settled: false,
    contribution: share == null ? undefined : expenseContribution({ amount, paid_by: sub.paid_by }, share, userId),
  }
}

/** Dal più vicino; a pari data prima quello che è già registrato. */
export function sortArrivals(arrivals: Arrival[]): Arrival[] {
  return [...arrivals].sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind) || a.description.localeCompare(b.description))
}
