import { getCurrentUser, getOpenBalance, getOpenExpensesWithShares, getProfiles, withContribution } from '@/lib/queries'
import { BalanceDetails } from '@/components/BalanceDetails'
import { BackHeader } from '@/components/HeaderActions'

export default async function SaldoPage({ searchParams }: { searchParams: Promise<{ ritorno?: string }> }) {
  const [user, balanceRows, open, profiles, { ritorno }] = await Promise.all([
    getCurrentUser(),
    getOpenBalance(),
    getOpenExpensesWithShares(),
    getProfiles(),
    searchParams,
  ])
  if (!user) return null

  return (
    <div className="flex flex-col gap-5 px-4 lg:mx-auto lg:w-full lg:max-w-2xl">
      <BackHeader title="Come si forma il saldo" href={ritorno === '/statistiche' ? ritorno : '/conguaglio'} />
      <BalanceDetails rows={balanceRows} currentUserId={user.id} expenses={withContribution(open, user.id)} profiles={profiles} />
    </div>
  )
}
