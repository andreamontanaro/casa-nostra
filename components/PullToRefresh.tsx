'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'motion/react'
import { RefreshCw } from 'lucide-react'

const THRESHOLD = 70
const MAX_PULL = 110

function isInsideHorizontalScroller(target: EventTarget | null): boolean {
  let el = target as HTMLElement | null
  while (el && el !== document.body) {
    if (el.scrollWidth > el.clientWidth) {
      const overflowX = getComputedStyle(el).overflowX
      if (overflowX === 'auto' || overflowX === 'scroll') return true
    }
    el = el.parentElement
  }
  return false
}

/**
 * Trascina giù dalla cima della pagina per ricaricare i dati. L'indicatore
 * gira finché il refresh non è davvero finito (`useTransition`), non per un
 * tempo fisso. I listener si registrano una volta sola: la distanza del gesto
 * vive nella chiusura dell'effetto, non nelle sue dipendenze — prima ogni
 * fotogramma del trascinamento li staccava e riattaccava tutti e quattro.
 */
export function PullToRefresh({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [pull, setPull] = useState(0)
  const [refreshing, startRefresh] = useTransition()

  useEffect(() => {
    // Solo su touch device
    if (!window.matchMedia('(pointer: coarse)').matches) return

    let startY: number | null = null
    let distance = 0

    function onTouchStart(e: TouchEvent) {
      startY = null
      if (window.scrollY > 0 || !navigator.onLine || e.touches.length !== 1) return
      // Con una sheet o un dialog aperti il gesto è loro (scorrere, chiudere):
      // la pagina sotto non deve muoversi né ricaricarsi.
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return
      // Se il tocco parte dentro uno scroller orizzontale (es. chip filtri),
      // non intercettare: lasciamo che il browser gestisca lo scroll laterale.
      if (isInsideHorizontalScroller(e.target)) return
      startY = e.touches[0].clientY
    }

    function onTouchMove(e: TouchEvent) {
      if (startY === null) return
      const dy = e.touches[0].clientY - startY
      const next = dy > 0 && window.scrollY <= 0 ? Math.min(MAX_PULL, dy * 0.5) : 0
      if (next === distance) return
      distance = next
      setPull(next)
    }

    function onTouchEnd(event: TouchEvent) {
      const shouldRefresh = event.type === 'touchend' && navigator.onLine && startY !== null && distance >= THRESHOLD
      startY = null
      distance = 0
      setPull(0)
      if (shouldRefresh) startRefresh(() => router.refresh())
    }

    document.addEventListener('touchstart', onTouchStart, { passive: true })
    document.addEventListener('touchmove', onTouchMove, { passive: true })
    document.addEventListener('touchend', onTouchEnd, { passive: true })
    document.addEventListener('touchcancel', onTouchEnd, { passive: true })

    return () => {
      document.removeEventListener('touchstart', onTouchStart)
      document.removeEventListener('touchmove', onTouchMove)
      document.removeEventListener('touchend', onTouchEnd)
      document.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [router])

  const progress = refreshing ? 1 : Math.min(1, pull / THRESHOLD)
  const showIndicator = pull > 4 || refreshing
  const offset = refreshing ? THRESHOLD : pull

  return (
    <>
      {showIndicator && (
        // Parte da sotto la barra di stato, non dal bordo dello schermo:
        // dietro la tacca non si vedrebbe.
        <div
          aria-hidden
          className="pointer-events-none fixed inset-x-0 top-0 z-30 flex justify-center"
          style={{ paddingTop: `calc(env(safe-area-inset-top) + 0.5rem + ${offset * 0.5}px)` }}
        >
          <motion.div
            initial={false}
            animate={{ scale: 0.6 + progress * 0.4, opacity: 0.4 + progress * 0.6 }}
            className="flex h-9 w-9 items-center justify-center rounded-full glass"
          >
            <RefreshCw
              className={refreshing ? 'size-4 animate-spin text-accent' : 'size-4 text-muted'}
              style={!refreshing ? { transform: `rotate(${progress * 270}deg)` } : undefined}
              strokeWidth={2.5}
            />
          </motion.div>
        </div>
      )}
      <motion.div
        animate={{ y: refreshing ? 24 : pull * 0.4 }}
        transition={{ type: 'spring', stiffness: 320, damping: 30 }}
      >
        {children}
      </motion.div>
    </>
  )
}
