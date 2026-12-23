import { cn } from '@/lib/utils'

/** Una scelta fra poche, alta e tutta da toccare. Dentro è un vero radio: frecce e lettori di schermo funzionano. */
export function RadioRow({ name, checked, onSelect, title, hint, disabled, compact = false }: {
  name: string
  checked: boolean
  onSelect: () => void
  title: React.ReactNode
  hint?: React.ReactNode
  disabled?: boolean
  compact?: boolean
}) {
  return (
    <label className={cn('flex cursor-pointer items-center gap-3.5 rounded-2xl border-2 px-3.5 py-2 transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent has-disabled:cursor-not-allowed has-disabled:opacity-50',
      compact ? 'min-h-12' : 'min-h-17',
      checked ? 'border-accent bg-accent-muted' : 'border-transparent bg-surface')}>
      <input type="radio" name={name} checked={checked} onChange={onSelect} disabled={disabled} className="sr-only" />
      <span aria-hidden className={cn('size-6 shrink-0 rounded-full bg-surface', checked ? 'border-[7px] border-accent' : 'border-2 border-border-strong')} />
      <span className="min-w-0">
        <span className="block text-base leading-5.5 font-bold">{title}</span>
        {hint && <span className={cn('block text-detail', checked ? 'text-accent-soft' : 'text-muted')}>{hint}</span>}
      </span>
    </label>
  )
}
