'use client'

import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { Spinner } from './Spinner'

const buttonVariants = cva(
  [
    'relative inline-flex items-center justify-center gap-2 text-center font-bold',
    'transition-[background-color,color,opacity] duration-150',
    'disabled:cursor-not-allowed disabled:bg-surface-raised disabled:text-muted',
    'select-none',
  ].join(' '),
  {
    variants: {
      variant: {
        // Una sola per schermata: è l'azione principale.
        primary:
          'bg-accent text-accent-foreground active:[background-color:color-mix(in_oklab,var(--accent),#000_14%)]',
        secondary: 'bg-accent-muted text-accent-soft active:[background-color:color-mix(in_oklab,var(--accent-muted),var(--accent)_16%)]',
        outline: 'bg-surface-raised text-foreground active:bg-surface-sunken',
        ghost: 'bg-transparent text-foreground active:bg-surface-raised disabled:bg-transparent',
        destructive: 'bg-warning-muted text-warning-soft active:[background-color:color-mix(in_oklab,var(--warning-muted),var(--warning)_16%)]',
      },
      size: {
        sm: 'min-h-11 px-4 py-2 text-sm rounded-field',
        md: 'min-h-12 px-5 py-2 text-row rounded-field',
        lg: 'min-h-13 px-5 py-2 text-base rounded-2xl',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
)

interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  ref?: React.Ref<HTMLButtonElement>
  loading?: boolean
}

export function Button({
  ref,
  variant,
  size,
  loading = false,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      <span className={loading ? 'invisible' : 'inline-flex items-center gap-2'}>
        {children}
      </span>
      {loading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner size="sm" />
        </span>
      )}
    </button>
  )
}

export { buttonVariants }
