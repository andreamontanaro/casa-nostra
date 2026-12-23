import {
  getChoreBalance,
  getCurrentUser,
  getFrequentDescriptions,
  getOpenBalance,
  getOpenExpensesWithShares,
  getOpenShoppingItems,
  getProfiles,
  getRecentExpenses,
  getUpcomingExpenses,
  withContribution,
} from '@/lib/queries'
import { HomeShell } from '@/components/HomeShell'
import type { HomeTilesData } from '@/components/HomeTiles'
import { todayISO } from '@/lib/fmt'
import { contributionsById } from '@/lib/spending'
import { DEFAULT_LIMIT_KW } from '@/lib/energy/readings'
import { getCachedEnergySnapshot } from '@/lib/energy/service'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { getUpcomingSubscriptions } from '@/lib/subscriptions/service'

/** Quante spese passate mostra Oggi: abbastanza da scorrerle senza aprire Spese. */
const RECENT_EXPENSES = 20

/** Oltre due minuti la potenza non è più «adesso»: il riquadro dice quando è stata letta. */
const ENERGY_FRESH_MS = 2 * 60_000

export default async function HomePage() {
  const today = todayISO()
  // Tutte in parallelo: le spese aperte non aspettano l'utente, il contributo
  // di ognuna si calcola dopo sulle quote già lette.
  const [user, balanceRows, recentExpenses, upcomingExpenses, profiles, suggestions, open, upcomingSubs, tiles] =
    await Promise.all([
      getCurrentUser(),
      getOpenBalance(),
      getRecentExpenses(today, RECENT_EXPENSES),
      getUpcomingExpenses(today),
      getProfiles(),
      getFrequentDescriptions(5),
      getOpenExpensesWithShares(),
      createClient().then((db) => getUpcomingSubscriptions(db, today)),
      getTiles(),
    ])

  if (!user) return null

  return (
    <HomeShell
      userId={user.id}
      balanceRows={balanceRows}
      openExpenses={withContribution(open, user.id)}
      recentExpenses={recentExpenses}
      upcomingExpenses={upcomingExpenses}
      upcomingSubscriptions={upcomingSubs.subscriptions}
      contributions={contributionsById([...recentExpenses, ...upcomingExpenses], open.shares, user.id)}
      tiles={tiles}
      profiles={profiles}
      suggestions={suggestions}
      today={today}
    />
  )
}

/**
 * I tre riquadri: nessuno dei tre può far fallire la home. Quello
 * dell'energia mostra l'ultima lettura salvata, senza mai chiamare Fastweb.
 */
async function getTiles(): Promise<HomeTilesData> {
  const [list, chores, energy] = await Promise.all([
    getOpenShoppingItems()
      .then((items) => ({ open: items.length, urgent: items.filter((i) => i.urgency === 'alta').length }))
      .catch(() => null),
    getChoreBalance().catch(() => null),
    getEnergyTile().catch(() => null),
  ])
  return { list, chores, energy }
}

async function getEnergyTile(): Promise<HomeTilesData['energy']> {
  // Il client service role nasce solo dopo aver verificato la sessione.
  if (!(await getCurrentUser())) return null
  const { status, realtime, realtimeAt } = await getCachedEnergySnapshot(createServiceClient())
  if (status === 'spento' || !realtime || !realtimeAt) return null
  return {
    watts: realtime.watts,
    limitKw: realtime.limitKw ?? DEFAULT_LIMIT_KW,
    at: realtimeAt,
    fresh: Date.now() - Date.parse(realtimeAt) < ENERGY_FRESH_MS,
  }
}
