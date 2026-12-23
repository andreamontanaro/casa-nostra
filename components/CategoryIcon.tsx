import { Fuel, House, Package, Plane, ReceiptText, Repeat, ShoppingBasket, Sofa, Utensils, type LucideIcon } from 'lucide-react'
import type { Accent } from '@/lib/theme'
import { cn } from '@/lib/utils'

const ICONS: Record<string, LucideIcon> = {
  affitto: House,
  bolletta: ReceiptText,
  spesa_alimentare: ShoppingBasket,
  ristorazione: Utensils,
  abbonamento: Repeat,
  casa_arredo: Sofa,
  trasporti: Fuel,
  viaggi: Plane,
  altro: Package,
}

const sizes = {
  sm: 'size-8 rounded-[.625rem] [&>svg]:size-4',
  md: 'size-10.5 rounded-xl [&>svg]:size-5',
  lg: 'size-11.5 rounded-[.8125rem] [&>svg]:size-5.5',
}

/**
 * L'icona dice la categoria, il colore del riquadro dice chi ha pagato
 * (`color`, da `personColors`). Senza colore resta neutro.
 */
export function CategoryIcon({ category, color, size = 'md', className }: {
  category: string
  color?: Accent
  size?: keyof typeof sizes
  className?: string
}) {
  const Icon = ICONS[category] ?? Package
  return (
    <span aria-hidden data-accent={color}
      className={cn('flex shrink-0 items-center justify-center', sizes[size], color ? 'bg-accent-muted text-accent-soft' : 'bg-surface-raised text-foreground', className)}>
      <Icon strokeWidth={2} />
    </span>
  )
}
