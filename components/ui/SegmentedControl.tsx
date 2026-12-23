import { cn } from '@/lib/utils'

export interface SegmentedOption { value: string; label: React.ReactNode; ariaLabel?: string; className?: string }

/** Le classi condivise con le schede di «Spese», che sono link e non bottoni. */
export const SEGMENTED_TRACK = 'flex gap-1 rounded-field bg-surface-raised p-1'
export function segmentClass(active: boolean) {
  return cn('flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-[.6875rem] px-2 py-1.5 text-center text-sm transition-colors [overflow-wrap:anywhere]',
    active ? 'bg-surface font-bold text-foreground' : 'font-semibold text-muted active:text-foreground')
}

export function SegmentedControl({ groupId, value, onChange, options, className, disabled, label = 'Scegli un’opzione' }: {
  groupId?: string
  value: string
  onChange: (value: string) => void
  options: SegmentedOption[]
  className?: string
  disabled?: boolean
  label?: string
}) {
  return (
    <div role="group" aria-label={label} id={groupId} className={cn(SEGMENTED_TRACK, className)}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={value === option.value} aria-label={option.ariaLabel} disabled={disabled}
          onClick={() => onChange(option.value)}
          className={cn(segmentClass(value === option.value), 'disabled:opacity-50', option.className)}>
          {option.label}
        </button>
      ))}
    </div>
  )
}
