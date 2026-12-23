'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Sparkles, UserRound } from 'lucide-react'
import { openAssistant } from '@/lib/assistant/ui'
import { usePeople } from '@/components/People'
import { cn } from '@/lib/utils'

/**
 * In cima a ogni sezione, a destra del titolo: l'assistente e il cerchio con
 * l'iniziale, che porta alle impostazioni. Scorrono via con la pagina. Sul
 * saldo di Oggi (`onHero`) prendono i toni del fondo scuro.
 */
export function HeaderActions({ onHero = false, className }: { onHero?: boolean; className?: string }) {
  return (
    <div className={cn('-mr-1 flex shrink-0 items-center gap-1', className)}>
      <button type="button" onClick={() => openAssistant()} aria-label="Chiedi all’assistente"
        className={cn('flex size-11 items-center justify-center rounded-full transition-colors',
          onHero ? 'text-white active:bg-white/15' : 'text-foreground active:bg-surface-raised')}>
        <Sparkles className="size-[1.375rem]" aria-hidden />
      </button>
      <Link href="/impostazioni" aria-label="Profilo e impostazioni" className="flex size-11 items-center justify-center rounded-full">
        <span className={cn('flex size-9 items-center justify-center rounded-full',
          onHero ? 'bg-hero-bar text-hero' : 'bg-accent text-accent-foreground')}>
          <Suspense fallback={<UserRound className="size-5" aria-hidden />}><Initial /></Suspense>
        </span>
      </Link>
    </div>
  )
}

function Initial() {
  const people = usePeople()
  const name = people?.profiles.find((p) => p.id === people.meId)?.display_name
  const initial = name?.trim().charAt(0).toUpperCase()
  if (!initial) return <UserRound className="size-5" aria-hidden />
  return <span aria-hidden className="font-display text-base font-bold leading-none">{initial}</span>
}

/** L'intestazione di una sezione. Lo scheletro la usa uguale, con il titolo vero. */
export function PageHeader({ title, subtitle, className }: {
  title: string
  subtitle?: React.ReactNode
  className?: string
}) {
  return (
    <header className={cn('flex items-center gap-3 pt-1.5 pl-1', className)}>
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-page font-bold tracking-[-.02em] [overflow-wrap:anywhere]">{title}</h1>
        {subtitle && <div className="mt-0.5 text-sm text-muted">{subtitle}</div>}
      </div>
      <HeaderActions />
    </header>
  )
}

/**
 * L'intestazione di una schermata interna: freccia per tornare e titolo
 * piccolo. `fromAnywhere` è per le schermate che si aprono da tutte le sezioni
 * (le impostazioni): la freccia torna da dove si è venuti, e a `href` solo se
 * la schermata è la prima aperta.
 */
export function BackHeader({ title, href, fromAnywhere = false, children }: {
  title: string
  href: string
  fromAnywhere?: boolean
  children?: React.ReactNode
}) {
  const router = useRouter()
  function goBack(event: React.MouseEvent) {
    if (!fromAnywhere || window.history.length < 2 || event.metaKey || event.ctrlKey) return
    event.preventDefault()
    router.back()
  }
  return (
    <header className="-ml-2 flex min-h-11 items-center gap-1 pt-1.5">
      <Link href={href} onClick={goBack} aria-label="Indietro" className="flex size-11 shrink-0 items-center justify-center rounded-full active:bg-surface-raised">
        <ArrowLeft className="size-6" aria-hidden />
      </Link>
      <h1 className="min-w-0 flex-1 text-title font-bold [overflow-wrap:anywhere]">{title}</h1>
      {children}
    </header>
  )
}
