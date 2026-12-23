'use client'

import { cn } from '@/lib/utils'

/**
 * Un importo dentro un form che non è quello della spesa (là c'è il
 * tastierino, `components/expense/AmountKeypad.tsx`): campo normale, con la
 * tastiera numerica del telefono.
 */
export function AmountInput({ value, onChange, name = 'amount', label, placeholder = '0,00', disabled = false, error, id }: {
  value: string
  onChange: (value: string) => void
  name?: string
  label: string
  placeholder?: string
  disabled?: boolean
  error?: string
  id?: string
}) {
  const inputId = id ?? name
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="px-1 text-detail font-semibold text-muted">{label}</label>
      <div className={cn('flex h-12.5 items-center gap-2 rounded-field bg-surface px-3.5 has-focus-visible:outline-3 has-focus-visible:-outline-offset-1 has-focus-visible:outline-accent',
        error && 'outline-2 -outline-offset-1 outline-destructive', disabled && 'opacity-50')}>
        <input
          id={inputId}
          name={name}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          placeholder={placeholder}
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-lg font-bold tabular-nums outline-none placeholder:font-medium placeholder:text-muted placeholder:opacity-100"
        />
        <span aria-hidden className="font-bold text-muted">€</span>
      </div>
      {error && <p id={`${inputId}-error`} role="alert" className="px-1 text-detail font-semibold text-destructive">{error}</p>}
    </div>
  )
}
