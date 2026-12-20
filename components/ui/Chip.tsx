'use client'

import { cn } from '@/lib/utils'

type ChipVariant = 'filter' | 'suggestion'

interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  // `filter` = chip di filtro selezionabile (stato attivo tonale);
  // `suggestion` = chip d'azione leggera (es. suggerimenti descrizione).
  variant?: ChipVariant
  active?: boolean
}

export function Chip({
  variant = 'filter',
  active = false,
  className,
  children,
  ...props
}: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={variant === 'filter' ? active : undefined}
      className={cn(
        'min-h-11 shrink-0 rounded-full px-3.5 py-2 text-sm font-medium',
        'transition-[border-color,background-color,color,transform] duration-150',
        'active:scale-[0.97]',
        'disabled:opacity-50 disabled:pointer-events-none',
        variant === 'filter' && active
          ? 'glass-tint bg-accent text-accent-foreground'
          : 'glass-control text-foreground hover:bg-accent-muted',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
