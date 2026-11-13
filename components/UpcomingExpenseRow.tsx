import { ExpenseRow } from '@/components/ExpenseRow'
import { CountEarlyToggle } from '@/components/expense/CountEarlyToggle'
import { formatDateShort } from '@/lib/fmt'
import { waitsForDate } from '@/lib/upcoming-expenses'
import type { Tables } from '@/types/database'

type Expense = Tables<'expenses'> & { paid_by_profile: { display_name: string } | null }

/**
 * Una riga della sezione «Spese future» (home e storico): la spesa con la sua
 * data e, se è ancora aperta, la spunta «Conta subito nel saldo». La spunta
 * sta fuori dalla riga, che è un link al dettaglio.
 */
export function UpcomingExpenseRow({ expense, today, returnHref, contribution, profiles }: {
  expense: Expense
  /** Oggi nel fuso della casa (`todayISO()`). */
  today: string
  returnHref: string
  contribution?: number
  profiles: { id: string; display_name: string }[]
}) {
  return (
    <div>
      <ExpenseRow
        expense={expense}
        dateLabel={formatDateShort(expense.expense_date)}
        returnHref={returnHref}
        contribution={contribution}
        profiles={profiles}
        waiting={waitsForDate(expense, today)}
      />
      {expense.settlement_id === null && (
        <CountEarlyToggle expenseId={expense.id} expenseDate={expense.expense_date} countEarly={expense.count_early} />
      )}
    </div>
  )
}
