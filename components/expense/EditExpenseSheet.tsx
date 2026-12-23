'use client'

import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { EditExpenseForm } from '@/app/(app)/spese/[id]/EditExpenseForm'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import type { Tables } from '@/types/database'

/** La fascia in fondo al dettaglio di una spesa aperta, e il foglio che apre. */
export function EditExpenseSheet(props: {
  expense: Tables<'expenses'>
  profiles: Tables<'profiles'>[]
  currentUserId: string
  attachmentCount: number
  returnHref?: string
  /** Il saldo di chi guarda senza questa spesa. */
  net: number | null
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <div className="action-strip hide-on-keyboard">
        <Button size="lg" className="flex w-full" onClick={() => setOpen(true)}><Pencil className="size-5" aria-hidden />Modifica</Button>
      </div>
      <Sheet open={open} onOpenChange={setOpen} title="Modifica spesa" size="full">
        <EditExpenseForm {...props} onSaved={() => setOpen(false)} />
      </Sheet>
    </>
  )
}
