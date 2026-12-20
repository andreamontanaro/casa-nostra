import { InstallControl } from '@/components/AppInstall'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader } from '@/components/ui/Card'
import { ThemeToggle } from '@/components/ThemeToggle'
import { AccentPicker } from '@/components/AccentPicker'
import { isTelegramConfigured } from '@/lib/telegram/config'
import { ProfileForm } from './ProfileForm'
import { PasswordForm } from './PasswordForm'
import { TelegramForm } from './TelegramForm'
import { LogoutButton } from './LogoutButton'
import { HeaderActions } from '@/components/HeaderActions'

export default async function ImpostazioniPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, telegram_user_id')
    .eq('id', user.id)
    .single()

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pt-6 pb-8">
      <header className="flex items-center gap-3">
        <h1 className="min-w-0 flex-1 font-display text-3xl font-semibold tracking-tight">Impostazioni</h1>
        <HeaderActions />
      </header>

      <Section title="Profilo">
        <ProfileForm
          currentDisplayName={profile?.display_name ?? ''}
          email={user.email ?? ''}
        />
      </Section>

      <Section title="Telegram">
        <TelegramForm
          currentTelegramId={profile?.telegram_user_id ?? null}
          configured={isTelegramConfigured()}
        />
      </Section>

      <Section title="Sicurezza">
        <PasswordForm />
      </Section>

      <Section title="Aspetto">
        <div className="flex flex-col gap-2">
          <ThemeToggle />
          <AccentPicker />
          <InstallControl />
        </div>
      </Section>

      <Section title="Sessione">
        <LogoutButton />
      </Section>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
            {title}
          </h2>
        </CardHeader>
        <CardContent className="pb-4">{children}</CardContent>
      </Card>
    </section>
  )
}
