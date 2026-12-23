import type { Accent } from '@/lib/theme'
import { cn } from '@/lib/utils'

const sizes = { sm: 'size-7 text-xs', md: 'size-9 text-base', lg: 'size-12 text-[1.3125rem]' }

/** Il cerchio con l'iniziale, nel colore della persona. È decorativo: il nome sta accanto. */
export function Avatar({ name, color, size = 'md', className }: {
  name: string | null | undefined
  /** Il colore di quella persona; senza, quello di chi guarda. */
  color?: Accent
  size?: keyof typeof sizes
  className?: string
}) {
  return (
    <span aria-hidden data-accent={color}
      className={cn('flex shrink-0 items-center justify-center rounded-full bg-accent font-display font-bold leading-none text-accent-foreground', sizes[size], className)}>
      {name?.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}
