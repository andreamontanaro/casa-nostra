import {
  getOpenBalance,
  getCurrentUser,
  getOpenExpensesWithShares,
  getProfiles,
  withContribution,
} from '@/lib/queries'
import { BackHeader } from '@/components/HeaderActions'
import { isTelegramConfigured } from '@/lib/telegram/config'
import { ConguaglioClient } from './ConguaglioClient'

export default async function ConguaglioPage() {
  const [user, profiles, open, balances] = await Promise.all([
    getCurrentUser(),
    getProfiles(),
    getOpenExpensesWithShares(),
    getOpenBalance(),
  ])
  if (!user) return null

  return (
    <div className="flex flex-col gap-4.5 px-4 lg:mx-auto lg:w-full lg:max-w-2xl">
      <BackHeader title="Regola il saldo" href="/" />
      <ConguaglioClient
        expenses={withContribution(open, user.id)}
        profiles={profiles}
        userId={user.id}
        officialNet={balances.find((b) => b.user_id === user.id)?.net_position ?? 0}
        telegramEnabled={isTelegramConfigured()}
      />
    </div>
  )
}
