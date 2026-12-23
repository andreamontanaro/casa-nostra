import { cn } from '@/lib/utils'

const variants = {
  default: 'bg-surface-raised text-foreground',
  accent: 'bg-accent-muted text-accent-soft',
  warning: 'bg-warning-muted text-warning-soft',
  muted: 'bg-surface-raised text-muted',
} as const

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: keyof typeof variants
}

export function Badge({ variant = 'default', className, children, ...props }: BadgeProps) {
  return (
    <span className={cn('inline-flex items-center whitespace-nowrap rounded-lg px-2 py-0.5 text-xs font-bold', variants[variant], className)} {...props}>
      {children}
    </span>
  )
}
