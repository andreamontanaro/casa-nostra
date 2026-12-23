'use client'

import { useState, useTransition } from 'react'
import { isRedirectError } from 'next/dist/client/components/redirect-error'
import { Trash2 } from 'lucide-react'
import { updateExpense, deleteExpense, type ExpenseFormState } from '@/app/actions/expenses'
import { AttachmentUploader } from '@/components/AttachmentUploader'
import { ExpenseComposer, type ExpenseDraft } from '@/components/expense/ExpenseComposer'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FullSheetHeader } from '@/components/ui/Sheet'
import { DEFAULT_SPLIT } from '@/lib/fmt'
import { toast } from '@/lib/toast'
import type { Tables } from '@/types/database'

/** Importo nel formato con cui lo si scrive: `12,50`, non `12.5`. */
function amountForInput(value: number) {
  return value.toFixed(2).replace('.', ',')
}

export function EditExpenseForm({ expense, profiles, currentUserId, attachmentCount, returnHref, net, onSaved }: {
  expense: Tables<'expenses'>
  profiles: Tables<'profiles'>[]
  currentUserId: string
  attachmentCount: number
  /** Schermata da cui si è aperto il dettaglio: ci si torna dopo l'eliminazione. */
  returnHref?: string
  net: number | null
  /** Salvataggio riuscito: chi apre la sheet la chiude. */
  onSaved?: () => void
}) {
  const [draft, setDraft] = useState<ExpenseDraft>({
    amount: amountForInput(expense.amount),
    description: expense.description,
    category: expense.category,
    splitRule: expense.split_rule,
    paidBy: expense.paid_by,
    customOtherShare: expense.custom_other_share != null ? amountForInput(expense.custom_other_share) : '',
    expenseDate: expense.expense_date,
    countEarly: expense.count_early,
  })
  const [state, setState] = useState<ExpenseFormState>({})
  const [pending, startTransition] = useTransition()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const data = new FormData(event.currentTarget)
    startTransition(async () => {
      try {
        const result = await updateExpense(expense.id, {}, data)
        setState(result)
        if (!result.ok) return
        toast.success('Modifiche salvate')
        onSaved?.()
      } catch (error) {
        if (isRedirectError(error)) throw error
        setState({ error: 'Non riesco a salvare le modifiche. I campi sono conservati: riprova.' })
      }
    })
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      await deleteExpense(expense.id, returnHref)
    } catch (error) {
      if (isRedirectError(error)) throw error
      toast.error('Non riesco a eliminare la spesa. Riprova.')
      setDeleting(false)
      setDeleteOpen(false)
    }
  }

  return (
    <>
      <form onSubmit={submit} noValidate className="composer flex min-h-0 flex-1 flex-col">
        <ExpenseComposer
          draft={draft}
          onPatch={(patch) => setDraft((d) => ({ ...d, ...patch }))}
          // La divisione segue la nuova categoria SOLO se era ancora quella di
          // partenza della precedente: una scelta a mano resta.
          onCategory={(category) => setDraft((d) => ({ ...d, category, splitRule: d.splitRule === DEFAULT_SPLIT[d.category] ? DEFAULT_SPLIT[category] : d.splitRule }))}
          profiles={profiles}
          currentUserId={currentUserId}
          disabled={pending}
          fieldErrors={state.fieldErrors}
          net={net}
          header={(action) => <FullSheetHeader title="Modifica spesa" action={action} />}
          photos={<AttachmentUploader mode="immediate" expenseId={expense.id} uploadedBy={currentUserId} existingCount={attachmentCount} disabled={pending} />}
          photoCount={attachmentCount}
          footer={
            <>
              {state.error && <p role="alert" className="mb-2 rounded-field bg-warning-muted px-3.5 py-2.5 text-sm font-semibold text-warning-soft">{state.error}</p>}
              <div className="flex gap-2.5">
                <Button type="button" variant="destructive" size="lg" className="w-14 shrink-0 px-0" aria-label="Elimina la spesa" onClick={() => setDeleteOpen(true)} disabled={pending}>
                  <Trash2 className="size-5" aria-hidden />
                </Button>
                <Button type="submit" size="lg" loading={pending} className="flex-1">Salva modifiche</Button>
              </div>
            </>
          }
        />
      </form>

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Eliminare questa spesa?"
        description="Sparisce dal saldo e da Spese, insieme ai suoi allegati. Non si può annullare."
        confirmLabel="Elimina"
        confirmVariant="destructive"
        onConfirm={handleDelete}
        loading={deleting}
      />
    </>
  )
}
