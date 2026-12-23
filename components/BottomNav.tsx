'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { NAV_ITEMS, activeNavHref, isInnerScreen } from '@/lib/nav'
import { cn } from '@/lib/utils'

/**
 * La barra in basso: le cinque sezioni, a tutta larghezza e attaccata al
 * bordo. Non c'è nelle schermate interne, dove il fondo è della loro azione.
 * Le misure (`--dock-clearance`) stanno in `app/globals.css`.
 */
export function BottomNav() {
  const pathname = usePathname()
  if (isInnerScreen(pathname)) return null
  const activeHref = activeNavHref(pathname)

  return (
    <nav aria-label="Sezioni" className="bottom-nav hide-on-keyboard fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === activeHref
          return (
            <li key={href} className="min-w-0">
              <Link href={href} aria-current={active ? 'page' : undefined}
                className={cn('flex h-13 flex-col items-center justify-center gap-[3px] rounded-xl text-[.71875rem] leading-none focus-visible:-outline-offset-2',
                  active ? 'font-extrabold text-foreground' : 'font-semibold text-muted')}>
                <span className={cn('flex h-7 w-13.5 items-center justify-center rounded-[.875rem] transition-colors',
                  active ? 'bg-accent-muted text-accent-soft' : 'text-muted')}>
                  <Icon className="size-[1.3125rem]" strokeWidth={active ? 2.3 : 1.9} aria-hidden />
                </span>
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
