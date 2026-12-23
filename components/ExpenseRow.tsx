import { CategoryIcon } from '@/components/CategoryIcon'
import { ListRow } from '@/components/ui/ListRow'
import { formatEur, formatPlain } from '@/lib/fmt'
import type { Accent } from '@/lib/theme'
import type { Tables } from '@/types/database'

interface ExpenseRowProps {
  expense: Pick<Tables<'expenses'>, 'id' | 'description' | 'category' | 'amount' | 'settlement_id'>
  /** Il colore di chi ha pagato. */
  color?: Accent
  /** Sotto la descrizione: di solito il giorno («dom 20 dic»), e chi ha pagato. */
  subtitle: React.ReactNode
  returnHref?: string
  /**
   * Effetto della spesa sul saldo di chi guarda (anticipato meno quota, da
   * `v_expense_shares`). Solo per le spese aperte: una saldata non pesa più.
   */
  contribution?: number
}

/** Una spesa in un elenco. Il riquadro dell'icona ha il colore di chi ha pagato. */
export function ExpenseRow({ expense, color, subtitle, returnHref, contribution }: ExpenseRowProps) {
  return (
    <ListRow
      href={`/spese/${expense.id}${returnHref ? `?ritorno=${encodeURIComponent(returnHref)}` : ''}`}
      leading={<CategoryIcon category={expense.category} color={color} />}
      title={expense.description}
      subtitle={subtitle}
      trailing={
        <>
          <span className="text-row font-bold">{formatEur(expense.amount)}</span>
          <Effect value={expense.settlement_id === null ? contribution : null} />
        </>
      }
    />
  )
}

/**
 * Quanto una spesa sposta il saldo di chi guarda: «devi 41,04» se è a suo
 * carico, «ricevi 16,80» se è a suo favore. Le parole portano il significato,
 * il colore lo accompagna. `later` per ciò che non pesa ancora.
 */
export function Effect({ value, later = false }: {
  /** `null` per una spesa saldata; `undefined` se la quota non è ancora arrivata. */
  value: number | null | undefined
  later?: boolean
}) {
  if (value === undefined) return <span className="text-detail font-semibold text-muted">aperta</span>
  if (value === null) return <span className="text-detail font-semibold text-muted">saldata</span>
  if (Math.round(value * 100) === 0) return <span className="text-detail font-semibold text-muted">in pari</span>
  const credit = value > 0
  const word = credit ? (later ? 'riceverai' : 'ricevi') : later ? 'dovrai' : 'devi'
  return (
    <span className={credit && !later ? 'text-detail font-bold text-positive' : 'text-detail font-semibold text-muted'}>
      {word} {formatPlain(Math.abs(value))}
    </span>
  )
}
