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
  className?: string
}

const base =
  'flex w-full items-center gap-2.5 px-3 py-3.5 sm:gap-3 sm:px-4 text-left transition-colors'
const interactive = 'hover:bg-foreground/5 active:bg-foreground/10 focus-visible:-outline-offset-2'

export function ListRow({
  leading,
  title,
  subtitle,
  trailing,
  href,
  onClick,
  className,
}: ListRowProps) {
  const content = (
    <>
      {leading}
      <div className="min-w-0 flex-1">
        <div className="line-clamp-2 break-words text-sm font-semibold text-foreground">
          {title}
        </div>
        {subtitle && (
          <div className="mt-1 break-words text-xs text-muted">{subtitle}</div>
        )}
      </div>
      {trailing && <div className="shrink-0 text-right">{trailing}</div>}
    </>
  )

  if (href) {
    return (
      <IntentLink href={href} className={cn(base, interactive, className)}>
        {content}
      </IntentLink>
    )
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cn(base, interactive, className)}>
        {content}
      </button>
    )
  }
  return <div className={cn(base, className)}>{content}</div>
}
