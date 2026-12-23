import { cn } from '@/lib/utils'

/** Un campo di testo. 16 px di carattere: sotto, iOS ingrandisce la pagina al fuoco. */
export const FIELD_CLASS = cn(
  'h-12.5 w-full min-w-0 rounded-field bg-surface px-3.5 text-base font-medium text-foreground',
  'placeholder:text-muted placeholder:opacity-100',
  'outline-none focus-visible:outline-3 focus-visible:outline-accent focus-visible:-outline-offset-1',
  'disabled:cursor-not-allowed disabled:opacity-50',
)

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  ref?: React.Ref<HTMLInputElement>
  label?: string
  error?: string
}

export function Input({ ref, label, error, className, id, ...props }: InputProps) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-')

  return (
    <div className="flex flex-col gap-1.5">
      {label && <label htmlFor={inputId} className="px-1 text-detail font-semibold text-muted">{label}</label>}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? inputId + '-error' : undefined}
        className={cn(FIELD_CLASS, error && 'outline-2 outline-destructive -outline-offset-1', className)}
        {...props}
      />
      {error && <p id={inputId + '-error'} role="alert" className="px-1 text-detail font-semibold text-destructive">{error}</p>}
    </div>
  )
}
