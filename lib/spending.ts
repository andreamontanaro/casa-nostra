/** Aggregazioni di presentazione: il saldo ufficiale resta nella vista SQL. */
export interface SpendingItem { category: string; amount: number; my_contribution?: number }
export interface CategoryTotal { category: string; total: number; contribution: number; count: number }

export function categoryTotals(items: readonly SpendingItem[]): CategoryTotal[] {
  const groups = new Map<string, { amount: number; contribution: number; count: number }>()
  for (const item of items) {
    const group = groups.get(item.category) ?? { amount: 0, contribution: 0, count: 0 }
    group.amount += Math.round(item.amount * 100)
    group.contribution += Math.round((item.my_contribution ?? 0) * 100)
    group.count++
    groups.set(item.category, group)
  }
  return Array.from(groups, ([category, value]) => ({
    category, total: value.amount / 100, contribution: value.contribution / 100, count: value.count,
  })).sort((a, b) => b.total - a.total || a.category.localeCompare(b.category))
}

/** Anteprima della selezione: somma delle quote già calcolate dal database. */
export function selectionContribution(items: readonly SpendingItem[]): number {
  return items.reduce((sum, item) => sum + Math.round((item.my_contribution ?? 0) * 100), 0) / 100
}

/**
 * Le due parti del saldo, in euro: quanto devi perché ha pagato l'altra
 * persona, quanto ricevi perché hai pagato tu. Somma i contributi già
 * calcolati dal database, quindi `credit - owed` è sempre la `net_position`
 * della vista: la barra in cima a Oggi la spiega, non la ricalcola.
 */
export function balanceParts(items: readonly { my_contribution?: number }[]): { owed: number; credit: number } {
  let owed = 0
  let credit = 0
  for (const { my_contribution = 0 } of items) {
    const cents = Math.round(my_contribution * 100)
    if (cents < 0) owed -= cents
    else credit += cents
  }
  return { owed: owed / 100, credit: credit / 100 }
}

// ------------------------------------------------------------
// Effetto di una spesa sul saldo di chi guarda
// ------------------------------------------------------------
// Le quote arrivano da `v_expense_shares`: qui si fa solo la differenza fra
// quanto uno ha anticipato e la sua quota, in centesimi, come la vista del
// saldo. Nessuna regola di divisione ricalcolata lato client.

export interface ShareRow { expense_id: string | null; user_id: string | null; user_share: number | null }

/** Le quote di `userId`, per id della spesa. */
export function sharesOf(shares: readonly ShareRow[], userId: string): Map<string | null, number | null> {
  return new Map(shares.filter((s) => s.user_id === userId).map((s) => [s.expense_id, s.user_share]))
}

/** Anticipato meno quota: positivo se la spesa è a favore di `userId`. */
export function expenseContribution(expense: { amount: number; paid_by: string }, share: number, userId: string): number {
  const anticipated = expense.paid_by === userId ? expense.amount : 0
  return (Math.round(anticipated * 100) - Math.round(share * 100)) / 100
}

/**
 * Effetto sul saldo di `userId` di ogni spesa aperta, per id. Le saldate non
 * pesano più e restano fuori; resta fuori anche una spesa arrivata fra la
 * lettura delle spese e quella delle quote: la sua riga mostra solo lo stato,
 * fino al prossimo aggiornamento.
 */
export function contributionsById(
  expenses: readonly { id: string; amount: number; paid_by: string; settlement_id: string | null }[],
  shares: readonly ShareRow[],
  userId: string,
): Record<string, number> {
  const mine = sharesOf(shares, userId)
  const result: Record<string, number> = {}
  for (const expense of expenses) {
    if (expense.settlement_id !== null) continue
    const share = mine.get(expense.id)
    if (share != null) result[expense.id] = expenseContribution(expense, share, userId)
  }
  return result
}
