'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { House } from 'lucide-react'
import { NAV_PRIMARY, NAV_SECONDARY, activeNavHref } from '@/lib/nav'
import { ThemeToggle } from '@/components/ThemeToggle'
import { AccentPicker } from '@/components/AccentPicker'
import { cn } from '@/lib/utils'

export function DesktopNav() {
  const pathname = usePathname()
  const items = [...NAV_PRIMARY, ...NAV_SECONDARY]
  const active = activeNavHref(pathname, items)
  return (
    <aside className="glass no-scrollbar fixed top-[max(1rem,env(safe-area-inset-top))] bottom-[max(1rem,var(--safe-bottom))] left-[max(1rem,calc((100vw-72rem)/2+1rem))] hidden w-56 flex-col gap-4 overflow-y-auto rounded-[2rem] p-3 lg:flex">
      {/* Senza top bar il nome dell'app sta qui, in cima alla colonna. */}
      <Link href="/" className="flex min-h-12 items-center gap-2.5 px-2">
        <span className="flex size-9 items-center justify-center rounded-full glass-icon bg-accent-muted text-accent"><House className="size-5" aria-hidden /></span>
        <span className="font-display text-xl font-semibold tracking-tight text-foreground">Casa Nostra<span className="text-accent">.</span></span>
      </Link>
      <nav aria-label="Navigazione principale" className="flex flex-col gap-1">
        {items.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={active === href ? 'page' : undefined}
            className={cn('flex min-h-12 items-center gap-3 rounded-full px-4 text-sm font-medium transition-colors',
              active === href ? 'glass-lens font-semibold text-accent-soft' : 'text-muted hover:bg-surface')}>
            <Icon className="size-5" aria-hidden />{label}
          </Link>
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-2"><ThemeToggle /><AccentPicker /></div>
    </aside>
  )
}
