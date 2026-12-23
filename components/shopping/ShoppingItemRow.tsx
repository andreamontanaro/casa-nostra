'use client'

import { RotateCcw, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Checkbox } from '@/components/ui/Checkbox'
import { cn } from '@/lib/utils'

/**
 * Una cosa da prendere: la casella la spunta con un tocco, senza conferma (si
 * annulla dal toast), il resto della riga apre la modifica, dove si elimina.
 */
export function ShoppingItemRow({ name, quantity, note, urgent = false, done = false, onToggle, onEdit }: {
  name: string
  quantity?: string | null
  note?: string | null
  urgent?: boolean
  /** Appena spuntata: resta barrata finché la lista non torna aggiornata. */
  done?: boolean
  onToggle: () => void
  onEdit: () => void
}) {
  return (
    <div className="flex min-h-12 items-center">
      <Checkbox checked={done} disabled={done} onChange={onToggle} aria-label={`Segna “${name}” come comprato`} className="disabled:cursor-default" />
      <button type="button" onClick={onEdit} disabled={done} aria-label={`Modifica ${[name, quantity, note, urgent && 'urgente'].filter(Boolean).join(', ')}`}
        className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 py-2 pr-3.5 text-left focus-visible:-outline-offset-3">
        <span className="min-w-0 flex-1">
          <span className={cn('block text-base leading-5.5 font-bold break-words', done && 'text-muted line-through')}>{name}</span>
          {note && <span className="block text-detail break-words text-muted">{note}</span>}
        </span>
        {urgent && !done && <Badge variant="warning" className="shrink-0">Urgente</Badge>}
        {quantity && <span className="max-w-[40%] shrink-0 text-right text-sm break-words text-muted">{quantity}</span>}
      </button>
    </div>
  )
}

/** Una cosa già comprata: si rimette in lista o si elimina. */
export function BoughtItemRow({ name, subtitle, pending, onRestore, onDelete }: {
  name: string
  subtitle: string
  pending: boolean
  onRestore: () => void
  onDelete: () => void
}) {
  const button = 'flex size-11 shrink-0 items-center justify-center rounded-full active:bg-surface-raised disabled:opacity-50'
  return (
    <div className={cn('flex min-h-13 items-center gap-1 py-1 pr-1.5 pl-3.5', pending && 'opacity-50')}>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-row font-bold">{name}</span>
        <span className="block truncate text-detail text-muted">{subtitle}</span>
      </span>
      <button type="button" onClick={onRestore} disabled={pending} aria-label={`Rimetti “${name}” in lista`} className={button}><RotateCcw className="size-5" aria-hidden /></button>
      <button type="button" onClick={onDelete} disabled={pending} aria-label={`Elimina “${name}”`} className={button}><Trash2 className="size-5" aria-hidden /></button>
    </div>
  )
}
