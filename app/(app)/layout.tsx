import { Suspense } from 'react'
import { AssistantChat } from '@/components/AssistantChat'
import { BottomNav } from '@/components/BottomNav'
import { DesktopNav } from '@/components/DesktopNav'
import { FlashToast } from '@/components/FlashToast'
import { PageTransition } from '@/components/PageTransition'
import { PeopleProvider } from '@/components/People'
import { PullToRefresh } from '@/components/PullToRefresh'
import { SharedDataRefresh } from '@/components/SharedDataRefresh'
import { getPeople } from '@/lib/queries'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  // Senza `await`: nomi e colori arrivano quando arrivano.
  const people = getPeople()
  return (
    <PeopleProvider people={people}>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-4 focus:z-[100] focus:rounded-xl focus:bg-surface focus:p-3">Vai al contenuto</a>
      {/* Niente top bar: il titolo sta in cima a ogni pagina e scorre via.
          Resta solo una fascia piena sotto la barra di stato, dove c'è la
          tacca, perché il contenuto non ci passi dietro scoperto. */}
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-10 h-[env(safe-area-inset-top)] bg-background" />
      <DesktopNav />
      <div className="lg:pl-60">
        <main id="main-content" className="app-main mx-auto w-full max-w-lg md:max-w-3xl lg:max-w-5xl">
          <SharedDataRefresh />
          <PullToRefresh />
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
      <BottomNav />
      <AssistantChat />
      <Suspense fallback={null}>
        <FlashToast />
      </Suspense>
    </PeopleProvider>
  )
}
