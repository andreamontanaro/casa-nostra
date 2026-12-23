import { cn } from '@/lib/utils'
import { IntentLink } from './IntentLink'

interface ListRowProps {
  leading?: React.ReactNode
  title: React.ReactNode
  subtitle?: React.ReactNode
  trailing?: React.ReactNode
  // Se `href` è presente rende un Link; altrimenti se `onClick` un button; se
  // nessuno dei due, un semplice contenitore statico.
  href?: string
  onClick?: () => void
  /** Titolo e sottotitolo interi, a capo: per i dettagli, non per gli elenchi. */
  wrap?: boolean
  className?: string
}

const base = 'flex min-h-15.5 w-full items-center gap-3 px-3.5 py-2 text-left'
const interactive = 'transition-colors active:bg-surface-raised focus-visible:-outline-offset-3'

/** La riga di un elenco. Sta dentro un `Panel`, che mette i divisori. */
export function ListRow({ leading, title, subtitle, trailing, href, onClick, wrap = false, className }: ListRowProps) {
  const flow = wrap ? 'break-words' : 'truncate'
  const content = (
    <>
      {leading}
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className={cn('text-row font-bold', flow)}>{title}</span>
        {subtitle && <span className={cn('text-detail text-muted', flow)}>{subtitle}</span>}
      </span>
      {trailing && <span className="flex shrink-0 flex-col items-end gap-px text-right tabular-nums">{trailing}</span>}
    </>
  )

  if (href) return <IntentLink href={href} className={cn(base, interactive, className)}>{content}</IntentLink>
  if (onClick) return <button type="button" onClick={onClick} className={cn(base, interactive, className)}>{content}</button>
  return <div className={cn(base, className)}>{content}</div>
}
