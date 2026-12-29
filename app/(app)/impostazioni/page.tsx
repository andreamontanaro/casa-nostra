import { redirect } from 'next/navigation'
import { InstallControl } from '@/components/AppInstall'
import { BackHeader } from '@/components/HeaderActions'
import { ThemeToggle } from '@/components/ThemeToggle'
import { SectionTitle } from '@/components/ui/Card'
import { getCurrentUser, getPeople } from '@/lib/queries'
import { createClient } from '@/lib/supabase/server'
import { isTelegramConfigured } from '@/lib/telegram/config'
import { ImpostazioniClient } from './ImpostazioniClient'

export default async function ImpostazioniPage() {
  const supabase = await createClient()
  const [user, people, settings, agentKeys] = await Promise.all([
    getCurrentUser(),
    getPeople(),
    supabase.from('subscription_settings').select('notify_hour').eq('id', 1).maybeSingle(),
    // La RLS restituisce solo le proprie. Senza la tabella la voce non compare.
    supabase.from('mcp_api_keys').select('id, name, key_hint, can_write, last_used_at').order('created_at'),
  ])
  if (!user) redirect('/login')

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4">
      <BackHeader title="Impostazioni" href="/" fromAnywhere />
      <ImpostazioniClient
        meId={user.id}
        email={user.email ?? ''}
        profiles={people?.profiles ?? []}
        colors={people?.colors ?? {}}
        notifyHour={settings.data?.notify_hour ?? null}
        agentKeys={agentKeys.data}
        telegramConfigured={isTelegramConfigured()}
        device={(
          <section aria-labelledby="telefono" className="flex flex-col gap-2">
            <SectionTitle id="telefono" title="Solo su questo telefono" />
            <ThemeToggle />
            <InstallControl />
          </section>
        )}
      />
    </div>
  )
}
