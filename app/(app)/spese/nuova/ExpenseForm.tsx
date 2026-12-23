'use client'

import { useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { isRedirectError } from 'next/dist/client/components/redirect-error'
import { createExpense, type ExpenseFormState } from '@/app/actions/expenses'
import { uploadAttachments } from '@/lib/attachments'
import { AttachmentUploader } from '@/components/AttachmentUploader'
import { ExpenseComposer, type ExpenseDraft } from '@/components/expense/ExpenseComposer'
import { ExpenseDraftNotice, saveDraft, clearDraft } from '@/components/expense/ExpenseDraftNotice'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/Button'
import { DEFAULT_SPLIT, formatEur, todayISO } from '@/lib/fmt'
import { parseEuroInput } from '@/lib/expense-input'
import type { Tables } from '@/types/database'
import { Constants } from '@/types/database'
import type { ExpenseSuggestion } from '@/lib/queries'

type Category = ExpenseDraft['category']

interface Props {
  profiles: Tables<'profiles'>[]
  currentUserId: string
  suggestions?: ExpenseSuggestion[]
  /** `net_position` di chi guarda, per dire come cambia il saldo. */
  net?: number | null
  /** L'intestazione, con il posto per il bottone degli allegati. */
  header: (action: React.ReactNode) => React.ReactNode
  /** Un avviso in cima (es. la spesa arriva da uno scontrino). */
  notice?: React.ReactNode
  redirectTo?: string
  onSuccess?: () => void
  initialDraft?: Partial<ExpenseDraft>
  sourceReceiptId?: string
  onPendingChange?: (pending: boolean) => void
}

export function ExpenseForm({ profiles, currentUserId, suggestions = [], net = null, header, notice, redirectTo, onSuccess, initialDraft, sourceReceiptId, onPendingChange }: Props) {
  const router = useRouter()
  const [draft, setDraft] = useState<ExpenseDraft>({
    amount: '', description: '', category: 'spesa_alimentare', splitRule: 'sixty_forty',
    paidBy: currentUserId, customOtherShare: '', expenseDate: todayISO(), countEarly: false, ...initialDraft,
  })
  const [touched, setTouched] = useState(Boolean(initialDraft))
  const [state, setState] = useState<ExpenseFormState>({})
  const [files, setFiles] = useState<File[]>([])
  const [savedId, setSavedId] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const submitting = useRef(false)

  function update(next: ExpenseDraft) {
    setTouched(true); setDraft(next); saveDraft(currentUserId, next)
    // L'errore di un campo sparisce appena lo si corregge.
    if (state.fieldErrors) setState({ ...state, fieldErrors: undefined })
  }
  // Un suggerimento è "come l'ultima volta": descrizione, categoria e divisione
  // insieme. Una divisione personalizzata non si ricopia (la quota cambia ogni
  // volta), e nemmeno «tutta a carico di»: il suggerimento non porta chi aveva
  // pagato, e con un altro pagante finirebbe a carico della persona sbagliata.
  // Resta il default della categoria.
  function pickSuggestion(suggestion: ExpenseSuggestion) {
    const next = withCategory({ ...draft, description: suggestion.description }, suggestion.category)
    if (suggestion.splitRule !== 'custom' && suggestion.splitRule !== 'full_other') next.splitRule = suggestion.splitRule
    update(next)
  }
  function restore(value: unknown) {
    if (!value || typeof value !== 'object') return
    const d = value as Record<string, unknown>
    if (typeof d.amount !== 'string' || typeof d.description !== 'string'
      || !Constants.public.Enums.expense_category.includes(d.category as Category)
      || !Constants.public.Enums.split_rule.includes(d.splitRule as ExpenseDraft['splitRule'])
      || typeof d.paidBy !== 'string' || !profiles.some((p) => p.id === d.paidBy)
      || typeof d.customOtherShare !== 'string' || typeof d.expenseDate !== 'string') return
    // Le bozze salvate prima della spunta non hanno countEarly.
    setDraft({ ...(d as unknown as ExpenseDraft), countEarly: d.countEarly === true }); setTouched(true)
  }
  const warningRef = useRef<string | undefined>(undefined)
  function finish() {
    clearDraft(currentUserId)
    if (warningRef.current) toast.warning(warningRef.current, { duration: 8000 })
    else toast.success('Spesa salvata')
    onSuccess?.()
    // Niente router.refresh(): `createExpense` chiama già revalidatePath, e la
    // risposta della Server Action porta con sé la pagina aggiornata.
    if (redirectTo) router.push(redirectTo)
  }

  const amount = parseEuroInput(draft.amount)
  const custom = parseEuroInput(draft.customOtherShare)
  const missing = amount === null ? 'amount' : !draft.description.trim() ? 'description'
    : draft.splitRule === 'custom' && (custom === null || custom >= amount) ? 'custom_other_share' : null

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    const form = event.currentTarget
    if (missing && !savedId) {
      // Il bottone dice cosa manca; toccandolo ci si va.
      const field = form.elements.namedItem(missing)
      if (field instanceof HTMLElement) { field.focus({ preventScroll: true }); field.scrollIntoView({ block: 'center' }) }
      const errors: Record<string, string> = {}
      if (missing === 'amount' && draft.amount) errors.amount = 'Usa un importo positivo, con al massimo due decimali.'
      if (missing === 'custom_other_share') errors.custom_other_share = 'La quota deve essere positiva e inferiore al totale.'
      setState({ fieldErrors: Object.keys(errors).length ? errors : undefined })
      return
    }
    if (!navigator.onLine) {
      setState({ error: 'Sei offline. I campi restano qui. Riprova quando torna la connessione.' })
      return
    }
    const data = new FormData(form)
    submitting.current = true
    onPendingChange?.(true)
    startTransition(async () => {
      try {
        let expenseId = savedId
        if (!expenseId) {
          const result = await createExpense({}, data)
          setState(result)
          if (!result.ok || !result.expenseId) return
          warningRef.current = result.warning
          expenseId = result.expenseId
          setSavedId(expenseId)
          clearDraft(currentUserId)
        }
        if (files.length) {
          const results = await uploadAttachments(expenseId, files, currentUserId)
          const remaining = files.filter((_, i) => !results[i]?.ok)
          setFiles(remaining)
          if (remaining.length) {
            setState({ error: 'La spesa è salvata. Alcuni allegati non sono stati caricati: riprova senza creare una seconda spesa.' })
            return
          }
        }
        finish()
      } catch (error) {
        if (isRedirectError(error)) throw error
        setState({ error: 'Non riesco a completare il salvataggio. I campi sono conservati: riprova.' })
      } finally { submitting.current = false; onPendingChange?.(false) }
    })
  }

  const saveLabel = savedId ? 'Riprova a caricare gli allegati'
    : missing === 'amount' ? 'Scrivi l’importo'
      : missing === 'description' ? 'Scrivi per cosa'
        : missing === 'custom_other_share' ? 'Scrivi la quota'
          : `Salva ${formatEur(amount ?? 0)}`

  return (
    <form onSubmit={submit} noValidate className="composer flex min-h-0 flex-1 flex-col">
      <ExpenseComposer
        draft={draft}
        onPatch={(patch) => update({ ...draft, ...patch })}
        onCategory={(category) => update(withCategory(draft, category))}
        profiles={profiles}
        currentUserId={currentUserId}
        disabled={pending || Boolean(savedId)}
        fieldErrors={state.fieldErrors}
        suggestions={suggestions}
        onSuggestion={pickSuggestion}
        net={net}
        header={header}
        notice={<>{notice}{!touched && <ExpenseDraftNotice userId={currentUserId} onRestore={restore} />}</>}
        photos={<AttachmentUploader mode="deferred" files={files} onFilesChange={setFiles} disabled={pending} />}
        photoCount={files.length}
        footer={
          <>
            {state.existingExpenseId && <Link className="mb-2 flex min-h-12 items-center justify-center rounded-field bg-accent-muted p-3 text-row font-bold text-accent-soft" href={`/spese/${state.existingExpenseId}`}>Controlla la spesa già presente</Link>}
            {state.error && <p role="alert" className="mb-2 rounded-field bg-warning-muted px-3.5 py-2.5 text-sm font-semibold text-warning-soft">{state.error}</p>}
            <Button type="submit" size="lg" loading={pending}
              className={missing && !savedId ? 'w-full bg-surface-raised text-muted active:bg-surface-sunken' : 'w-full'}>{saveLabel}</Button>
            {savedId && <Button type="button" variant="ghost" className="mt-1 w-full" disabled={pending} onClick={finish}>Finisci senza gli allegati mancanti</Button>}
          </>
        }
      />
      {sourceReceiptId && <input type="hidden" name="source_receipt_id" value={sourceReceiptId} />}
      <input type="hidden" name="has_attachments" value={files.length ? '1' : '0'} />
    </form>
  )
}

/**
 * Cambio di categoria: la divisione segue il default della nuova categoria
 * solo se era ancora quello della precedente (una scelta a mano resta), e
 * l'affitto propone importo e descrizione del mese se mancano.
 */
function withCategory(draft: ExpenseDraft, category: Category): ExpenseDraft {
  const next = { ...draft, category, splitRule: draft.splitRule === DEFAULT_SPLIT[draft.category] ? DEFAULT_SPLIT[category] : draft.splitRule }
  if (category === 'affitto') {
    if (!next.amount.trim()) next.amount = '530,00'
    if (!next.description.trim()) next.description = 'Affitto ' + new Date().toLocaleString('it-IT', { month: 'long', year: 'numeric', timeZone: 'Europe/Rome' })
  }
  return next
}
