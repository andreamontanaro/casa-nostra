import { Suspense } from 'react'
import {
  getAllExpenses,
  getAllSettlements,
  getCurrentUser,
  getFrequentDescriptions,
  getOpenBalance,
  getOpenShares,
  getProfiles,
} from '@/lib/queries'
import { NuovaSpesaFab } from '@/components/NuovaSpesaFab'
import { SpeseTabs } from '@/components/SpeseTabs'
import { contributionsById } from '@/lib/spending'
import { SpeseFiltri } from './SpeseFiltri'

export default async function SpesePage() {
  const [expenses, user, profiles, suggestions, openShares, settlements, balance] = await Promise.all([
    getAllExpenses(),
    getCurrentUser(),
    getProfiles(),
    getFrequentDescriptions(5),
    getOpenShares(),
    getAllSettlements(),
    getOpenBalance(),
  ])

  if (!user) return null
  const net = balance.find((r) => r.user_id === user.id)?.net_position ?? null

  return (
    <div className="flex flex-col gap-3 px-4">
      <SpeseTabs active="/spese" />
      <Suspense>
        <SpeseFiltri
          expenses={expenses}
          settlements={settlements}
          contributions={contributionsById(expenses, openShares, user.id)}
          profiles={profiles}
          userId={user.id}
          net={net}
        />
      </Suspense>
      <NuovaSpesaFab profiles={profiles} currentUserId={user.id} suggestions={suggestions} net={net} />
    </div>
  )
}
