'use client'

import { cn } from '@/lib/utils'

interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** `filter` si accende e si spegne; `suggestion` è un'azione leggera. */
  variant?: 'filter' | 'suggestion'
  active?: boolean
}

export function Chip({ variant = 'filter', active = false, className, children, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={variant === 'filter' ? active : undefined}
      className={cn(
        'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors duration-150',
        'disabled:opacity-50',
        variant === 'filter' && active
          ? 'bg-accent-muted font-bold text-accent-soft'
          : 'bg-surface text-foreground active:bg-surface-raised',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
