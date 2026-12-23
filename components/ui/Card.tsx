import { cn } from '@/lib/utils'

type CardTone = 'default' | 'raised'

const toneClass: Record<CardTone, string> = {
  default: 'bg-surface',
  raised: 'bg-surface-raised',
}

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  ref?: React.Ref<HTMLDivElement>
  tone?: CardTone
}

/** Superficie piena, senza bordo né ombra: la stacca lo sfondo. */
export function Card({ ref, tone = 'default', className, children, ...props }: CardProps) {
  return (
    <div ref={ref} className={cn('rounded-card', toneClass[tone], className)} {...props}>
      {children}
    </div>
  )
}

/** Un elenco: righe una sotto l'altra, separate da un filo. */
export function Panel({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('divide-y divide-border overflow-hidden rounded-card bg-surface', className)} {...props}>
      {children}
    </div>
  )
}

/** Titolo di sezione, con a destra un totale, una nota o un link. */
export function SectionTitle({ id, title, aside, as: Heading = 'h2', className }: {
  id?: string
  title: React.ReactNode
  aside?: React.ReactNode
  as?: 'h2' | 'h3'
  className?: string
}) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3 px-1', className)}>
      <Heading id={id} className="min-w-0 text-sm font-extrabold">{title}</Heading>
      {aside && <span className="shrink-0 text-detail tabular-nums text-muted">{aside}</span>}
    </div>
  )
}
