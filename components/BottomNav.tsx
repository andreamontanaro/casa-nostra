'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion } from 'motion/react'
import { BOTTOM_NAV_ITEMS, BOTTOM_NAV_LABELS, activeNavHref } from '@/lib/nav'
import { springLayout, springSnappy } from '@/lib/motion'
import { cn } from '@/lib/utils'

/**
 * Accesso rapido alle cinque schermate che si aprono più volte al giorno.
 * L'elenco completo delle sezioni sta nel menu (`AppMenu`): la barra riflette
 * la frequenza d'uso, non la mappa dell'app — quindi non cresce da sola
 * quando arriva un modulo nuovo. Voci e ordine in `lib/nav.ts`.
 */
export function BottomNav() {
  const pathname = usePathname()
  const activeHref = activeNavHref(pathname, BOTTOM_NAV_ITEMS)

  return (
    <nav
      aria-label="Accesso rapido"
      className="dock glass fixed inset-x-0 z-40 mx-auto rounded-full hide-on-keyboard lg:hidden"
    >
      <ul className="mx-auto flex h-16 w-full p-1.5">
        {BOTTOM_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === activeHref
          return (
            <li key={href} className="relative min-w-0 flex-1">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex h-full flex-col items-center justify-center gap-1 rounded-full font-semibold leading-none focus-visible:outline-offset-0',
                  'transition-[color,scale] duration-200',
                  active ? 'text-accent-soft' : 'text-foreground',
                )}
              >
                {active && <motion.span aria-hidden layoutId="nav-pill" transition={springLayout}
                  className="glass-lens absolute inset-0 rounded-full" />}
                <motion.span className="relative" animate={{ scale: active ? 1.06 : 1 }} transition={springSnappy}>
                  <Icon aria-hidden className="size-[1.35rem]" strokeWidth={active ? 2.45 : 1.85} />
                </motion.span>
                <span className="relative">{BOTTOM_NAV_LABELS[href] ?? label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
