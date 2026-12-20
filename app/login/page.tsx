import { InstallControl } from '@/components/AppInstall'
import { LoginForm } from './LoginForm'

export default function LoginPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-192.png" width="72" height="72" className="mx-auto mb-4 rounded-[1.25rem] shadow-dialog" alt="" />
          <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground">
            Casa Nostra
          </h1>
          <p className="mt-1 text-sm text-muted">Accedi per gestire le spese</p>
        </div>

        <div className="rounded-[2rem] glass p-5 sm:p-6">
          <LoginForm />
          <div className="not-empty:mt-3"><InstallControl /></div>
        </div>
      </div>
    </main>
  )
}
