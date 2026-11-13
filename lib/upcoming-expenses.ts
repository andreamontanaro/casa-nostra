/**
 * Spese future: quelle datate dopo oggi. Di solito sono bollette inserite
 * appena se ne conosce l'importo, ma con la data del giorno di addebito.
 * Home e storico le mostrano in una sezione loro, in cima e separate dalle
 * spese già avvenute; oggi non è futuro.
 *
 * Il confronto è tra chiavi YYYY-MM-DD, con `today` nel fuso della casa
 * (`todayISO()` in `lib/fmt.ts`).
 *
 * Dal 13 novembre 2026 una spesa futura entra nel saldo il giorno della sua
 * data, a meno che non sia spuntata «Conta subito» (`count_early`). Chi
 * decide cosa pesa sul saldo è il database (`v_expense_shares.in_balance`):
 * `waitsForDate` serve solo a mostrarlo.
 */
export function isUpcoming(expenseDate: string, today: string): boolean {
  return expenseDate > today
}

/**
 * La spesa è aperta, futura e aspetta la sua data per entrare nel saldo.
 * Una saldata non aspetta niente: è già chiusa.
 */
export function waitsForDate(
  expense: { expense_date: string; count_early: boolean; settlement_id: string | null },
  today: string,
): boolean {
  return expense.settlement_id === null && !expense.count_early && isUpcoming(expense.expense_date, today)
}

/**
 * Divide le spese in future, dalla più vicina, e passate, nell'ordine in cui
 * sono arrivate (lo storico le legge dalla più recente).
 */
export function splitUpcoming<T extends { expense_date: string; created_at: string }>(
  expenses: T[],
  today: string,
): { upcoming: T[]; past: T[] } {
  const upcoming: T[] = []
  const past: T[] = []
  for (const expense of expenses) {
    if (isUpcoming(expense.expense_date, today)) upcoming.push(expense)
    else past.push(expense)
  }
  upcoming.sort((a, b) => a.expense_date.localeCompare(b.expense_date) || a.created_at.localeCompare(b.created_at))
  return { upcoming, past }
}
