'use client'

import Link from 'next/link'
import { BalanceHero } from '@/components/BalanceHero'
import { ExpenseRow } from '@/components/ExpenseRow'
import { HomeTiles, type HomeTilesData } from '@/components/HomeTiles'
import { NuovaSpesaFab } from '@/components/NuovaSpesaFab'
import { UpcomingList } from '@/components/UpcomingList'
import { Card, Panel, SectionTitle } from '@/components/ui/Card'
import { expenseArrival, sortArrivals, subscriptionArrival } from '@/lib/arrivals'
import { formatDay, splitNote } from '@/lib/fmt'
import type { ExpenseSuggestion, OpenExpenseWithContribution } from '@/lib/queries'
import type { SubscriptionView } from '@/lib/subscriptions/service'
import { personColors } from '@/lib/theme'
import type { Tables } from '@/types/database'

type Expense = Tables<'expenses'>

interface HomeShellProps {
  userId: string
  balanceRows: Tables<'v_user_open_balance'>[]
  /** Le spese nel saldo, con il contributo di chi guarda. */
  openExpenses: OpenExpenseWithContribution[]
  recentExpenses: Expense[]
  /** Spese datate dopo oggi, dalla più vicina. */
  upcomingExpenses: Expense[]
  /** Abbonamenti con l'addebito nei prossimi giorni, non ancora registrati. */
  upcomingSubscriptions: SubscriptionView[]
  /** Effetto sul saldo di ogni spesa aperta mostrata, per id. */
  contributions: Record<string, number>
  tiles: HomeTilesData
  profiles: Tables<'profiles'>[]
  suggestions: ExpenseSuggestion[]
  /** Oggi nel fuso della casa (`todayISO()`). */
  today: string
}

export function HomeShell({
  userId, balanceRows, openExpenses, recentExpenses, upcomingExpenses, upcomingSubscriptions,
  contributions, tiles, profiles, suggestions, today,
}: HomeShellProps) {
  const colors = personColors(profiles)
  const net = balanceRows.find((r) => r.user_id === userId)?.net_position ?? null
  const arrivals = sortArrivals([
    ...upcomingExpenses.map((e) => expenseArrival(e, contributions[e.id])),
    ...upcomingSubscriptions.map((s) => subscriptionArrival(s, userId, profiles)),
  ])

  return (
    <div className="lg:px-6">
      <BalanceHero rows={balanceRows} currentUserId={userId} expenses={openExpenses} today={today} />
      <div className="flex flex-col gap-4 px-4 pt-3.5 lg:px-0">
        <HomeTiles data={tiles} userId={userId} colors={colors} today={today} />

        <UpcomingList arrivals={arrivals} today={today} userId={userId} profiles={profiles} colors={colors} net={net} />

        <section aria-labelledby="ultime-spese" className="flex flex-col gap-2">
          <SectionTitle id="ultime-spese" title="Ultime spese"
            aside={<Link href="/spese" className="-my-3 -mr-1 inline-flex min-h-11 items-center px-1 font-bold text-accent">Vedi tutte</Link>} />
          {recentExpenses.length === 0 ? (
            <Card className="px-4 py-8 text-center text-sm text-muted">
              {upcomingExpenses.length > 0 ? 'Nessuna spesa fino a oggi.' : 'Nessuna spesa ancora. Tocca + per aggiungere la prima.'}
            </Card>
          ) : (
            <Panel>
              {recentExpenses.map((expense) => (
                <ExpenseRow key={expense.id} expense={expense} color={colors[expense.paid_by]} returnHref="/"
                  subtitle={[formatDay(expense.expense_date, today), splitNote(expense.split_rule, expense.paid_by, userId, profiles)].filter(Boolean).join(' · ')}
                  contribution={contributions[expense.id]} />
              ))}
            </Panel>
          )}
        </section>
      </div>
      <NuovaSpesaFab profiles={profiles} currentUserId={userId} suggestions={suggestions} net={net} />
    </div>
  )
}
