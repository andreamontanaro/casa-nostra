'use client'

import { useState } from 'react'
import { ArrivalSheet } from '@/components/ArrivalSheet'
import { CategoryIcon } from '@/components/CategoryIcon'
import { Effect } from '@/components/ExpenseRow'
import { Panel, SectionTitle } from '@/components/ui/Card'
import { ListRow } from '@/components/ui/ListRow'
import type { Arrival } from '@/lib/arrivals'
import { formatDay, formatEur } from '@/lib/fmt'
import { daysBetween, relativeDays } from '@/lib/subscriptions/schedule'
import type { Accent } from '@/lib/theme'
import type { Tables } from '@/types/database'

/**
 * «In arrivo», in Oggi e in Spese: le spese future e gli abbonamenti dei
 * prossimi giorni, dal più vicino. Un tocco apre `ArrivalSheet`, dove si
 * decide quando entrano nel saldo.
 */
export function UpcomingList({ arrivals, today, userId, profiles, colors, net, returnHref = '/' }: {
  arrivals: Arrival[]
  today: string
  userId: string
  profiles: Tables<'profiles'>[]
  colors: Record<string, Accent>
  net: number | null
  /** Dove si torna dal dettaglio di una spesa aperto da qui. */
  returnHref?: string
}) {
  const [sheet, setSheet] = useState<{ open: boolean; arrival: Arrival | null; key: number }>({ open: false, arrival: null, key: 0 })
  if (arrivals.length === 0) return null
  const allWait = arrivals.every((a) => !a.countEarly && !a.settled)

  return (
    <section aria-labelledby="in-arrivo" className="flex flex-col gap-2">
      <SectionTitle id="in-arrivo" title="In arrivo" aside={allWait ? 'non ancora nel saldo' : undefined} />
      <Panel>
        {arrivals.map((arrival) => {
          const days = daysBetween(today, arrival.date)
          // Una cosa sola dopo la data: a 320 px due non ci stanno.
          const when = [formatDay(arrival.date, today), arrival.settled ? 'già saldata' : arrival.countEarly ? 'già nel saldo' : days > 0 && relativeDays(days)].filter(Boolean).join(' · ')
          return (
            <ListRow
              key={`${arrival.kind}-${arrival.id}`}
              // Una già saldata non ha più niente da decidere: porta al dettaglio.
              {...(arrival.settled
                ? { href: `/spese/${arrival.id}?ritorno=${encodeURIComponent(returnHref)}` }
                : { onClick: () => setSheet((s) => ({ open: true, arrival, key: s.key + 1 })) })}
              leading={<CategoryIcon category={arrival.category} color={colors[arrival.paidBy]} />}
              title={arrival.description}
              subtitle={when}
              trailing={
                <>
                  <span className="text-row font-bold">{formatEur(arrival.amount)}</span>
                  {arrival.contribution !== undefined && <Effect value={arrival.contribution} later={!arrival.countEarly} />}
                </>
              }
            />
          )
        })}
      </Panel>
      <ArrivalSheet
        key={sheet.key}
        open={sheet.open}
        arrival={sheet.arrival}
        onClose={() => setSheet((s) => ({ ...s, open: false }))}
        today={today}
        userId={userId}
        profiles={profiles}
        colors={colors}
        net={net}
        returnHref={returnHref}
      />
    </section>
  )
}
