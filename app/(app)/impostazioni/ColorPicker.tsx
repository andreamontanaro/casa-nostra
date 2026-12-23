'use client'

import { useTransition } from 'react'
import { updateColor } from '@/app/actions/profile'
import { applyAccent } from '@/components/People'
import { Avatar } from '@/components/ui/Avatar'
import { ACCENTS, type Accent } from '@/lib/theme'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

/**
 * Il proprio colore, uno dei cinque. L'app si veste subito e il salvataggio
 * arriva dopo; se non riesce, si torna a quello di prima. Il colore
 * dell'altra persona si vede, con la sua iniziale, ma non si può prendere.
 */
export function ColorPicker({ value, onChange, taken }: {
  value: Accent
  onChange: (color: Accent) => void
  taken: { color: Accent; name: string } | null
}) {
  const [pending, startTransition] = useTransition()

  function pick(color: Accent) {
    if (color === value) return
    const previous = value
    onChange(color)
    applyAccent(color)
    startTransition(async () => {
      const { error } = await updateColor(color).catch(() => ({ error: 'Connessione interrotta. Riprova tra un momento.' }))
      if (!error) return
      onChange(previous)
      applyAccent(previous)
      toast.error(error)
    })
  }

  return (
    <div role="group" aria-label="Il tuo colore" aria-busy={pending || undefined} className="mt-2 flex justify-between">
      {ACCENTS.map(({ id, label }) => id === taken?.color ? (
        <span key={id} role="img" aria-label={`${label}, è il colore di ${taken.name}`} className="flex size-12 items-center justify-center">
          <Avatar name={taken.name} color={id} className="bg-accent-muted text-accent-soft" />
        </span>
      ) : (
        <button key={id} type="button" data-accent={id} aria-pressed={id === value} aria-label={label} disabled={pending} onClick={() => pick(id)}
          className="flex size-12 items-center justify-center rounded-full">
          <span className={cn('size-9 rounded-full bg-accent transition-shadow', id === value && 'ring-3 ring-accent ring-offset-3 ring-offset-surface')} />
        </button>
      ))}
    </div>
  )
}
