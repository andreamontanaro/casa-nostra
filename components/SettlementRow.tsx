import { ArrowLeftRight } from 'lucide-react'
import { ListRow } from '@/components/ui/ListRow'
import { formatEur } from '@/lib/fmt'
import type { SettlementWithNames } from '@/lib/queries'

/**
 * Un conguaglio fra le spese, al suo posto nel tempo. Non è una spesa: il
 * riquadro dell'icona è neutro, senza il colore di nessuno, e l'importo non
 * entra nei totali del gruppo.
 */
export function SettlementRow({ settlement, day, expenseCount, href }: {
  settlement: SettlementWithNames
  /** Il giorno, quando il titolo del gruppo non lo dice. */
  day?: string
  /** Spese chiuse da questo conguaglio, contate su quelle già caricate. */
  expenseCount: number
  /** Senza `href` la riga è solo informativa: l'elenco è già filtrato su di lei. */
  href?: string
}) {
  const from = settlement.from_user?.display_name ?? '—'
  const to = settlement.to_user?.display_name ?? '—'
  return (
    <ListRow
      wrap
      href={href}
      leading={<span className="flex size-10.5 shrink-0 items-center justify-center rounded-xl bg-surface-raised"><ArrowLeftRight className="size-5" aria-hidden /></span>}
      title="Saldo regolato"
      subtitle={
        <>
          {[day, `${from} a ${to}`, `${expenseCount} ${expenseCount === 1 ? 'spesa chiusa' : 'spese chiuse'}`].filter(Boolean).join(' · ')}
          {settlement.notes && <span className="block">«{settlement.notes}»</span>}
        </>
      }
      trailing={<span className="text-row font-bold">{formatEur(settlement.amount)}</span>}
    />
  )
}
