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
  const [user, people, settings] = await Promise.all([
    getCurrentUser(),
    getPeople(),
    supabase.from('subscription_settings').select('notify_hour').eq('id', 1).maybeSingle(),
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
