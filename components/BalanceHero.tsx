'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'
import Link from 'next/link'
import { HeaderActions } from '@/components/HeaderActions'
import { formatEur, formatWeekdayDate } from '@/lib/fmt'
import { balanceParts } from '@/lib/spending'
import { HERO_FULL, HERO_PLAIN, heroProgress, textWidth } from '@/lib/balance-hero'
import { syncThemeColor } from '@/lib/theme'
import type { OpenExpenseWithContribution } from '@/lib/queries'
import type { Tables } from '@/types/database'

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * Il saldo in cima a Oggi: chi deve quanto a chi, il bottone per regolare e la
 * barra che lo spiega in due blocchi — a righe quello che devi, pieno quello
 * che ricevi, larghi quanto pesano. Scorrendo la fascia si accorcia e la barra
 * ne diventa il bordo inferiore, così il saldo resta sempre a vista.
 *
 * L'importo è `net_position` della vista; i due blocchi sommano i contributi
 * già calcolati dal database (`balanceParts`). Lo scorrimento non passa da
 * React: scrive solo `--p`, e tutte le misure ne derivano in `globals.css`.
 */
export function BalanceHero({ rows, currentUserId, expenses, today }: {
  rows: Tables<'v_user_open_balance'>[]
  currentUserId: string
  expenses: OpenExpenseWithContribution[]
  today: string
}) {
  const ref = useRef<HTMLElement>(null)
  const net = rows.find((r) => r.user_id === currentUserId)?.net_position
  const otherName = rows.find((r) => r.user_id !== currentUserId)?.display_name
  const known = net != null && otherName != null
  const even = !net
  const { owed, credit } = balanceParts(expenses)
  const withBar = known && expenses.length > 0 && owed + credit > 0
  const size = withBar ? HERO_FULL : HERO_PLAIN

  const label = !known ? 'Saldo non disponibile'
    : even ? (withBar ? 'Le spese si compensano' : 'Niente da regolare')
      : net < 0 ? `Devi a ${otherName}` : `${otherName} ti deve`
  const amount = !known ? '—' : even ? 'Siete in pari' : formatEur(Math.abs(net))
  const date = formatWeekdayDate(today)

  useBrowserLayoutEffect(() => {
    const hero = ref.current
    if (!hero) return
    let frame = 0
    const update = () => {
      frame = 0
      const p = heroProgress(window.scrollY, size)
      hero.style.setProperty('--p', p.toFixed(4))
      // Data, assistente e profilo sono già invisibili: non si toccano più.
      hero.toggleAttribute('data-shut', p > 0.29)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    return () => {
      window.removeEventListener('scroll', schedule)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [size])

  // La barra di sistema prende il colore della fascia finché si è su Oggi.
  useEffect(() => {
    const phone = window.matchMedia('(max-width: 63.99rem)')
    const paint = () => {
      if (phone.matches) document.documentElement.dataset.top = 'hero'
      else delete document.documentElement.dataset.top
      syncThemeColor()
    }
    paint()
    phone.addEventListener('change', paint)
    return () => {
      phone.removeEventListener('change', paint)
      delete document.documentElement.dataset.top
      syncThemeColor()
    }
  }, [])

  return (
    <>
      <section ref={ref} aria-label="Saldo" className="balance-hero"
        style={{ '--open': `${size.open}px`, '--shut': `${size.shut}px`, '--digits': textWidth(amount) } as React.CSSProperties}>
        <div className="balance-hero-head flex items-center justify-between">
          <span className="text-sm font-semibold text-hero-muted">{date.charAt(0).toUpperCase() + date.slice(1)}</span>
          <HeaderActions onHero />
        </div>
        <h1 className="contents">
          <span className="balance-hero-label absolute">{label} </span>
          <span className="balance-hero-amount absolute font-display tabular-nums">{amount}</span>
        </h1>
        {known && !even && (
          <Link href="/conguaglio" className="balance-hero-action flex h-11 items-center justify-center rounded-field bg-hero-button px-5 text-row font-extrabold text-hero focus-visible:outline-white">
            Regola
          </Link>
        )}
        {withBar && (
          <>
            <div aria-hidden className="balance-hero-bar flex gap-1">
              {owed > 0 && <div className="hatch" style={{ flex: `${owed} 1 0` }} />}
              {credit > 0 && <div className="bg-hero-bar" style={{ flex: `${credit} 1 0` }} />}
            </div>
            <dl className="balance-hero-legend flex justify-between gap-3 text-sm font-bold tabular-nums">
              <LegendItem swatch="hatch" label="Devi" value={owed} />
              <LegendItem swatch="bg-hero-bar" label="Ricevi" value={credit} />
            </dl>
          </>
        )}
      </section>
      <div aria-hidden className="balance-hero-space" style={{ '--open': `${size.open}px` } as React.CSSProperties} />
    </>
  )
}

function LegendItem({ swatch, label, value }: { swatch: string; label: string; value: number }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden className={`size-3.5 shrink-0 rounded ${swatch}`} />
      <dt>{label}</dt><dd>{formatEur(value)}</dd>
    </div>
  )
}
