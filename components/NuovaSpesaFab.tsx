'use client'

import { useRef, useState } from 'react'
import { ExpenseForm } from '@/app/(app)/spese/nuova/ExpenseForm'
import { Fab } from '@/components/ui/Fab'
import { FullSheetHeader, Sheet } from '@/components/ui/Sheet'
import type { ExpenseSuggestion } from '@/lib/queries'
import type { Tables } from '@/types/database'

/** Il + di Oggi e di Spese: apre «Nuova spesa» a schermo intero. */
export function NuovaSpesaFab({ profiles, currentUserId, suggestions = [], net = null }: {
  profiles: Tables<'profiles'>[]
  currentUserId: string
  suggestions?: ExpenseSuggestion[]
  net?: number | null
}) {
  const saving = useRef(false)
  const [open, setOpen] = useState(false)

  return (
    <>
      <Fab label="Nuova spesa" onClick={() => setOpen(true)} />
      <Sheet open={open} onOpenChange={(next) => { if (next || !saving.current) setOpen(next) }} size="full" title="Nuova spesa">
        <ExpenseForm
          profiles={profiles}
          currentUserId={currentUserId}
          suggestions={suggestions}
          net={net}
          header={(action) => <FullSheetHeader title="Nuova spesa" action={action} />}
          onPendingChange={(pending) => { saving.current = pending }}
          onSuccess={() => { saving.current = false; setOpen(false) }}
        />
      </Sheet>
    </>
  )
}
