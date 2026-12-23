import { formatEur } from '@/lib/fmt'
import { cn } from '@/lib/utils'

/**
 * La cifra della schermata: ce n'è una sola. Si stringe quanto basta perché
 * anche un importo lungo resti su una riga a 320 px.
 */
export function BigAmount({ value, max = 3.375, className }: {
  value: number
  /** Dimensione massima, in rem. */
  max?: number
  className?: string
}) {
  const text = formatEur(value)
  return (
    <p className={cn('font-display leading-[1.08] font-bold tracking-[-.035em] whitespace-nowrap tabular-nums', className)}
      style={{ fontSize: `min(${max}rem, calc((100vw - 3rem) / ${(text.length * 0.54).toFixed(2)}))` }}>
      {text}
    </p>
  )
}
