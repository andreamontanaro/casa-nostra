import { createClient } from '@/lib/supabase/server'
import { getCurrentUser, getOpenBalance, getProfiles } from '@/lib/queries'
import { todayISO } from '@/lib/fmt'
import { isTelegramConfigured } from '@/lib/telegram/config'
import { getSubscriptionsOverview, type SubscriptionsOverview } from '@/lib/subscriptions/service'
import { SpeseTabs } from '@/components/SpeseTabs'
import { Card } from '@/components/ui/Card'
import { AbbonamentiShell } from './AbbonamentiShell'

export default async function AbbonamentiPage() {
  const today = todayISO()
  const [user, overview, profiles, balance] = await Promise.all([
    getCurrentUser(),
    createClient().then((db) => getSubscriptionsOverview(db, today)).catch((error): SubscriptionsOverview | null => {
      // Di solito: codice pubblicato prima della migrazione.
      console.error('[abbonamenti] lettura non riuscita:', error)
      return null
    }),
    getProfiles(),
    getOpenBalance().catch(() => []),
  ])
  if (!user) return null

  return (
    <div className="flex flex-col gap-3 px-4">
      <SpeseTabs active="/abbonamenti" />
      {overview ? (
        <AbbonamentiShell
          subscriptions={overview.subscriptions}
          notifyHour={overview.notifyHour}
          profiles={profiles}
          currentUserId={user.id}
          today={today}
          net={balance.find((r) => r.user_id === user.id)?.net_position ?? null}
          telegramConfigured={isTelegramConfigured()}
        />
      ) : (
        <Card role="alert" className="p-4 text-sm text-muted">
          Non riesco a leggere gli abbonamenti. Se la funzione è appena arrivata, va eseguita la migrazione{' '}
          <code className="rounded bg-surface-raised px-1 py-0.5 text-foreground">2026-11-05_abbonamenti.sql</code> su Supabase.
        </Card>
      )}
    </div>
  )
}
