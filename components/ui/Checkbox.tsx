'use client'

import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  ref?: React.Ref<HTMLInputElement>
}

/** Casella da 26 px dentro un'area da toccare più grande (52×48). */
export function Checkbox({ ref, className, ...props }: CheckboxProps) {
  return (
    <span className="relative inline-flex h-12 w-13 shrink-0 items-center justify-center">
      <input
        ref={ref}
        type="checkbox"
        className={cn(
          'peer absolute inset-0 z-10 size-full cursor-pointer appearance-none rounded-xl focus-visible:-outline-offset-2',
          'disabled:cursor-not-allowed',
          className,
        )}
        {...props}
      />
      <span aria-hidden className="flex size-6.5 items-center justify-center rounded-[.5625rem] border-2 border-border-strong bg-surface text-transparent transition-colors peer-checked:border-accent peer-checked:bg-accent peer-checked:text-accent-foreground peer-disabled:opacity-50">
        <Check className="size-4" strokeWidth={3.2} />
      </span>
    </span>
  )
}
