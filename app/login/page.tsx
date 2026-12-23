import { InstallControl } from '@/components/AppInstall'
import { LoginForm } from './LoginForm'

export default function LoginPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-5 pt-[max(3rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))]">
      <div className="w-full max-w-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon-192.png" width="64" height="64" className="rounded-card" alt="" />
        <h1 className="mt-5 font-display text-4xl leading-11 font-bold tracking-[-.03em]">Casa Nostra</h1>
        <p className="mt-1 mb-7 text-base text-muted">Entra con il tuo account.</p>
        <LoginForm />
        <div className="not-empty:mt-3"><InstallControl /></div>
      </div>
    </main>
  )
}
