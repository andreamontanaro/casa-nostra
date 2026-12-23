import { SpeseTabs } from '@/components/SpeseTabs'
import { getAllExpenses, getAllSettlements } from '@/lib/queries'
import { StatisticheClient } from './StatisticheClient'

/** La scheda «Andamento» di Spese. */
export default async function StatistichePage() {
  const [expenses, settlements] = await Promise.all([
    getAllExpenses(),
    getAllSettlements(),
  ])

  return (
    <div className="flex flex-col gap-3 px-4">
      <SpeseTabs active="/statistiche" />
      <StatisticheClient expenses={expenses} settlements={settlements} />
    </div>
  )
}
