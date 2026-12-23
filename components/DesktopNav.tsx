'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { NAV_ITEMS, activeNavHref } from '@/lib/nav'
import { cn } from '@/lib/utils'

/** Su desktop le stesse cinque sezioni della barra, in colonna. */
export function DesktopNav() {
  const active = activeNavHref(usePathname())
  return (
    <aside className="no-scrollbar fixed inset-y-0 left-0 z-20 hidden w-60 flex-col gap-6 overflow-y-auto border-r border-border bg-surface px-3 py-6 lg:flex">
      <Link href="/" className="flex min-h-11 items-center px-3 font-display text-xl font-bold tracking-[-.02em]">Casa Nostra</Link>
      <nav aria-label="Sezioni" className="flex flex-col gap-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={active === href ? 'page' : undefined}
            className={cn('flex min-h-12 items-center gap-3 rounded-field px-3 text-row transition-colors',
              active === href ? 'bg-accent-muted font-bold text-accent-soft' : 'font-semibold text-muted hover:bg-surface-raised')}>
            <Icon className="size-5" strokeWidth={active === href ? 2.3 : 1.9} aria-hidden />{label}
          </Link>
        ))}
      </nav>
    </aside>
  )
}
