'use client'

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { updateItemAction } from '@/app/actions/shopping'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Sheet } from '@/components/ui/Sheet'
import { SHOPPING_CATEGORY_LABELS, SHOPPING_CATEGORY_ORDER, SHOPPING_URGENCY_LABELS } from '@/lib/fmt'
import type { ShoppingItem } from '@/lib/queries'
import { toast } from '@/lib/toast'
import { Constants } from '@/types/database'

const URGENCIES = Constants.public.Enums.shopping_urgency

/**
 * Correggere una cosa già in lista. Per aggiungerne c'è la riga in fondo alla
 * schermata, che si legge da sola: qui si arriva quando ha capito male, o per
 * mettere una nota.
 *
 * I campi partono dai valori dell'articolo e non vengono risincronizzati da un
 * effetto: chi apre il foglio gli cambia la `key` (vedi ShoppingShell).
 */
export function ItemFormSheet({ open, onOpenChange, item, onDelete }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: ShoppingItem | null
  /** Chiede conferma ed elimina: lo fa la schermata, che chiude questo foglio. */
  onDelete: (item: ShoppingItem) => void
}) {
  const [name, setName] = useState(item?.name ?? '')
  const [quantity, setQuantity] = useState(item?.quantity ?? '')
  const [category, setCategory] = useState<string>(item?.category ?? 'cibo')
  const [urgency, setUrgency] = useState<string>(item?.urgency ?? 'media')
  const [note, setNote] = useState(item?.note ?? '')
  const [error, setError] = useState<string>()
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (pending || !item) return
    if (!name.trim()) return setError('Scrivi il nome del prodotto.')
    setPending(true)
    const result = await updateItemAction(item.id, { name: name.trim(), category, quantity, urgency, note })
      .catch(() => ({ error: 'Connessione interrotta. Riprova tra un momento.' }))
    setPending(false)
    if (result.error) return void toast.error(result.error)
    toast.success('Modifiche salvate')
    onOpenChange(false)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => { if (!pending) onOpenChange(next) }}
      title="Modifica"
      footer={
        <div className="flex gap-2.5">
          <Button type="button" variant="destructive" size="lg" className="w-14 shrink-0 px-0" aria-label={`Elimina “${item?.name ?? ''}”`} disabled={pending} onClick={() => item && onDelete(item)}>
            <Trash2 className="size-5" aria-hidden />
          </Button>
          <Button type="submit" form="shopping-item" size="lg" className="flex-1" loading={pending}>Salva</Button>
        </div>
      }
    >
      <form id="shopping-item" onSubmit={submit} noValidate className="flex flex-col gap-4 px-4 pt-1 pb-4">
        <Input id="item-name" label="Prodotto" value={name} disabled={pending} error={error} autoComplete="off" autoCapitalize="sentences" enterKeyHint="done"
          onChange={(e) => { setName(e.target.value); setError(undefined) }} />
        <Input id="item-quantity" label="Quantità, se serve" value={quantity} disabled={pending} placeholder="2 confezioni" autoComplete="off" enterKeyHint="done"
          onChange={(e) => setQuantity(e.target.value)} />
        <div className="flex flex-col gap-1.5">
          <p aria-hidden className="px-1 text-detail font-semibold text-muted">Quando serve</p>
          <SegmentedControl groupId="shopping-urgency" disabled={pending} label="Quando serve" value={urgency} onChange={setUrgency}
            options={URGENCIES.map((u) => ({ value: u, label: SHOPPING_URGENCY_LABELS[u] }))} />
        </div>
        <div className="flex flex-col gap-1.5">
          <p aria-hidden className="px-1 text-detail font-semibold text-muted">Tipo di prodotto</p>
          <div role="group" aria-label="Tipo di prodotto" className="flex flex-wrap gap-1.5">
            {SHOPPING_CATEGORY_ORDER.map((c) => (
              <Chip key={c} disabled={pending} active={category === c} onClick={() => setCategory(c)}>{SHOPPING_CATEGORY_LABELS[c]}</Chip>
            ))}
          </div>
        </div>
        <Input id="item-note" label="Nota, se serve" value={note} disabled={pending} placeholder="Quella senza lattosio" autoComplete="off" autoCapitalize="sentences" enterKeyHint="done"
          onChange={(e) => setNote(e.target.value)} />
      </form>
    </Sheet>
  )
}
