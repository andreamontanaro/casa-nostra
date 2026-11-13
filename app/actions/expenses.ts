'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { parseEuroInput } from '@/lib/expense-input'
import { todayISO } from '@/lib/fmt'
import { waitsForDate } from '@/lib/upcoming-expenses'
import type { Database } from '@/types/database'
import { attachReceipt } from '@/lib/shopping/receipt-expense'
import { RECEIPTS_BUCKET } from '@/lib/shopping/receipts'
import { ATTACHMENTS_BUCKET } from '@/lib/attachments'
import { isTelegramConfigured } from '@/lib/telegram/config'
import {
  expenseCreatedMessage,
  expenseDeletedMessage,
  expenseUpdatedMessage,
  notifyTelegram,
} from '@/lib/telegram/notify'

type ExpenseCategory = Database['public']['Enums']['expense_category']
type SplitRule = Database['public']['Enums']['split_rule']

export type ExpenseFormState = {
  error?: string
  fieldErrors?: Partial<Record<string, string>>
  ok?: boolean
  expenseId?: string
  warning?: string
  existingExpenseId?: string
}

export async function createExpense(
  _prev: ExpenseFormState,
  formData: FormData
): Promise<ExpenseFormState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Non autenticato.' }

  const rawAmount = formData.get('amount') as string
  const description = (formData.get('description') as string).trim()
  const category = formData.get('category') as ExpenseCategory
  const splitRule = formData.get('split_rule') as SplitRule
  const paidBy = formData.get('paid_by') as string
  const expenseDate = formData.get('expense_date') as string
  const rawCustomOtherShare = formData.get('custom_other_share') as string
  // Conta solo per le spese future; il campo lo manda sempre il form.
  const countEarly = formData.get('count_early') === '1'

  const fieldErrors: Record<string, string> = {}

  const amount = parseEuroInput(rawAmount ?? '') ?? NaN
  if (!rawAmount || isNaN(amount) || amount <= 0) {
    fieldErrors.amount = 'Inserisci un importo valido maggiore di zero.'
  }
  if (!description) fieldErrors.description = 'La descrizione è obbligatoria.'
  if (!category) fieldErrors.category = 'Scegli una categoria.'
  if (!splitRule) fieldErrors.split_rule = 'Scegli la regola di divisione.'
  if (!paidBy) fieldErrors.paid_by = 'Indica chi ha pagato.'
  if (!expenseDate) fieldErrors.expense_date = 'Inserisci la data.'

  let customOtherShare: number | null = null
  if (splitRule === 'custom') {
    customOtherShare = parseEuroInput(rawCustomOtherShare ?? '') ?? NaN
    if (isNaN(customOtherShare) || customOtherShare <= 0) {
      fieldErrors.custom_other_share = "Inserisci la quota dell'altra persona."
    } else if (!isNaN(amount) && customOtherShare >= amount) {
      fieldErrors.custom_other_share = "La quota dell'altra persona deve essere inferiore all'importo totale."
    }
  }

  if (Object.keys(fieldErrors).length > 0) return { fieldErrors }

  const sourceReceiptId = String(formData.get('source_receipt_id') ?? '')
  let sourceReceipt: { storage_path: string; mime_type: string } | null = null
  if (sourceReceiptId) {
    if (!/^[0-9a-f-]{36}$/i.test(sourceReceiptId)) return { error: 'Scontrino non valido.' }
    const { data, error: receiptError } = await supabase.from('shopping_receipt_checks')
      .select('storage_path, mime_type').eq('id', sourceReceiptId).maybeSingle()
    if (receiptError || !data) return { error: 'Non riesco a recuperare lo scontrino. Riprova dalla lista.' }
    sourceReceipt = data
    const { data: existing, error: duplicateError } = await supabase.from('expenses')
      .select('id').eq('expense_date', expenseDate).eq('amount', amount).limit(1).maybeSingle()
    if (duplicateError) return { error: 'Non riesco a verificare se lo scontrino è già registrato. Riprova.' }
    if (existing) return { error: 'Esiste già una spesa con lo stesso importo e la stessa data. Controllala prima di registrare di nuovo questo scontrino.', existingExpenseId: existing.id }
  }
  const hasAttachments = formData.get('has_attachments') === '1'
  // Se impostato (form a schermo intero) la action fa redirect alla pagina
  // d'origine; se assente (bottom-sheet) resta in pagina e il client gestisce
  // feedback e chiusura. Consentiamo solo path interni per evitare open redirect.
  const rawRedirect = (formData.get('redirect_to') as string | null)?.trim() ?? ''
  const redirectTo =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : ''

  const { data: inserted, error } = await supabase
    .from('expenses')
    .insert({
      amount,
      description,
      category,
      split_rule: splitRule,
      paid_by: paidBy,
      expense_date: expenseDate,
      count_early: countEarly,
      created_by: user.id,
      custom_other_share: customOtherShare,
    })
    .select('id')
    .single()

  if (error || !inserted) {
    return { error: 'Errore durante il salvataggio. Riprova.' }
  }

  revalidatePath('/')
  revalidatePath('/spese')

  await notifyExpenseChange(supabase, 'created', {
    actorId: user.id,
    expenseId: inserted.id,
    amount,
    description,
    category,
    splitRule,
    paidBy,
    expenseDate,
    countEarly,
  })

  let warning: string | undefined
  if (sourceReceipt) {
    try {
      const { data: file } = await supabase.storage.from(RECEIPTS_BUCKET).download(sourceReceipt.storage_path)
      const attached = file && await attachReceipt(supabase, inserted.id, user.id, new Uint8Array(await file.arrayBuffer()), sourceReceipt.mime_type)
      if (!attached) warning = 'Spesa salvata, ma non riesco ad allegare lo scontrino. Puoi aggiungerlo dal dettaglio.'
    } catch { warning = 'Spesa salvata, ma il caricamento dello scontrino non è riuscito. Puoi aggiungerlo dal dettaglio.' }
    return { ok: true, expenseId: inserted.id, warning }
  }

  // Con allegati: niente redirect, il client carica i file e poi naviga.
  if (hasAttachments) {
    return { ok: true, expenseId: inserted.id }
  }

  // Form a schermo intero: redirect alla pagina d'origine. Bottom-sheet: nessun
  // redirect, il client mostra il toast e chiude il sheet restando in pagina.
  if (redirectTo) {
    redirect(`${redirectTo}?ok=expense-created`)
  }
  return { ok: true, expenseId: inserted.id }
}

export async function updateExpense(
  id: string,
  _prev: ExpenseFormState,
  formData: FormData
): Promise<ExpenseFormState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Non autenticato.' }

  const rawAmount = formData.get('amount') as string
  const description = (formData.get('description') as string).trim()
  const category = formData.get('category') as ExpenseCategory
  const splitRule = formData.get('split_rule') as SplitRule
  const paidBy = formData.get('paid_by') as string
  const expenseDate = formData.get('expense_date') as string
  const rawCustomOtherShare = formData.get('custom_other_share') as string
  // Conta solo per le spese future; il campo lo manda sempre il form.
  const countEarly = formData.get('count_early') === '1'

  const fieldErrors: Record<string, string> = {}

  const amount = parseEuroInput(rawAmount ?? '') ?? NaN
  if (!rawAmount || isNaN(amount) || amount <= 0) {
    fieldErrors.amount = 'Inserisci un importo valido maggiore di zero.'
  }
  if (!description) fieldErrors.description = 'La descrizione è obbligatoria.'

  let customOtherShare: number | null = null
  if (splitRule === 'custom') {
    customOtherShare = parseEuroInput(rawCustomOtherShare ?? '') ?? NaN
    if (isNaN(customOtherShare) || customOtherShare <= 0) {
      fieldErrors.custom_other_share = "Inserisci la quota dell'altra persona."
    } else if (!isNaN(amount) && customOtherShare >= amount) {
      fieldErrors.custom_other_share = "La quota dell'altra persona deve essere inferiore all'importo totale."
    }
  }

  if (Object.keys(fieldErrors).length > 0) return { fieldErrors }

  const { error } = await supabase
    .from('expenses')
    .update({
      amount,
      description,
      category,
      split_rule: splitRule,
      paid_by: paidBy,
      expense_date: expenseDate,
      count_early: countEarly,
      custom_other_share: customOtherShare,
    })
    .eq('id', id)

  if (error) return { error: 'Errore durante il salvataggio. Riprova.' }

  revalidatePath('/')
  revalidatePath('/spese')
  revalidatePath(`/spese/${id}`)

  await notifyExpenseChange(supabase, 'updated', {
    actorId: user.id,
    expenseId: id,
    amount,
    description,
    category,
    splitRule,
    paidBy,
    expenseDate,
    countEarly,
  })

  // Si resta sul dettaglio: revalidatePath qui sopra porta già la pagina
  // aggiornata nella risposta, e il form chiude la sheet con il suo toast.
  return { ok: true }
}

/**
 * Dove tornare dopo l'eliminazione: la schermata da cui si era aperto il
 * dettaglio (home o storico con i suoi filtri). Solo percorsi interni noti,
 * per non diventare un open redirect.
 */
function deleteRedirect(returnTo: string | undefined) {
  const target = returnTo === '/' || returnTo === '/spese' || returnTo?.startsWith('/spese?') ? returnTo : '/spese'
  return `${target}${target.includes('?') ? '&' : '?'}ok=expense-deleted`
}

export async function deleteExpense(id: string, returnTo?: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // I dati della spesa servono per la notifica: vanno letti finché esiste.
  const { data: expense } = await supabase
    .from('expenses')
    .select('amount, description, category, split_rule, paid_by, expense_date, count_early')
    .eq('id', id)
    .single()

  // La FK ON DELETE CASCADE rimuove le righe expense_attachments, ma non i
  // file su Storage: vanno rimossi a mano prima di eliminare la spesa.
  const { data: attachments } = await supabase
    .from('expense_attachments')
    .select('storage_path')
    .eq('expense_id', id)
  if (attachments && attachments.length > 0) {
    await supabase.storage
      .from(ATTACHMENTS_BUCKET)
      .remove(attachments.map((a) => a.storage_path))
  }

  const { error } = await supabase.from('expenses').delete().eq('id', id)
  if (error) throw new Error("Errore durante l'eliminazione.")

  revalidatePath('/')
  revalidatePath('/spese')

  if (user && expense) {
    await notifyExpenseChange(supabase, 'deleted', {
      actorId: user.id,
      expenseId: id,
      amount: expense.amount,
      description: expense.description,
      category: expense.category,
      splitRule: expense.split_rule,
      paidBy: expense.paid_by,
      expenseDate: expense.expense_date,
      countEarly: expense.count_early,
    })
  }

  redirect(deleteRedirect(returnTo))
}

/**
 * La spunta «Conta subito nel saldo» di una spesa futura, dalla sezione
 * «Spese future» di home e storico. Solo su una spesa aperta: una saldata è
 * chiusa e resta com'è. Sposta il saldo, quindi notifica come ogni modifica.
 */
export async function setExpenseCountEarly(
  id: string,
  countEarly: boolean,
): Promise<{ ok: true } | { error: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Non autenticato.' }

  const { data: expense, error } = await supabase
    .from('expenses')
    .update({ count_early: countEarly })
    .eq('id', id)
    .is('settlement_id', null)
    .select('amount, description, category, split_rule, paid_by, expense_date, count_early')
    .maybeSingle()

  if (error) return { error: 'Non riesco a salvare la scelta. Riprova.' }
  if (!expense) return { error: 'Questa spesa è già saldata o non esiste più.' }

  revalidatePath('/')
  revalidatePath('/spese')
  revalidatePath(`/spese/${id}`)
  revalidatePath('/conguaglio')
  revalidatePath('/saldo')

  await notifyExpenseChange(supabase, 'updated', {
    actorId: user.id,
    expenseId: id,
    amount: expense.amount,
    description: expense.description,
    category: expense.category,
    splitRule: expense.split_rule,
    paidBy: expense.paid_by,
    expenseDate: expense.expense_date,
    countEarly: expense.count_early,
  })

  return { ok: true }
}

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>

interface ExpenseSnapshot {
  actorId: string
  expenseId: string
  amount: number
  description: string
  category: string
  splitRule: string
  paidBy: string
  expenseDate: string
  countEarly: boolean
}

/**
 * Avvisa il gruppo Telegram di un movimento sulle spese. Il saldo aggiornato e i
 * nomi vengono letti prima di rispondere (dentro `after()` la sessione non è più
 * garantita), mentre la chiamata a Telegram parte dopo la risposta.
 * Non solleva mai: una notifica persa non deve far fallire il salvataggio.
 */
async function notifyExpenseChange(
  supabase: SupabaseServerClient,
  kind: 'created' | 'updated' | 'deleted',
  data: ExpenseSnapshot,
) {
  if (!isTelegramConfigured()) return

  try {
    const [profilesRes, balanceRes] = await Promise.all([
      supabase.from('profiles').select('id, display_name'),
      supabase.from('v_user_open_balance').select('*'),
    ])

    const profiles = profilesRes.data ?? []
    const nameOf = (id: string) =>
      profiles.find((p) => p.id === id)?.display_name ?? 'Qualcuno'

    const payload = {
      actorName: nameOf(data.actorId),
      expenseId: data.expenseId,
      amount: data.amount,
      description: data.description,
      category: data.category,
      splitRule: data.splitRule,
      payerName: nameOf(data.paidBy),
      chargedToName: profiles.find((p) => p.id !== data.paidBy)?.display_name,
      expenseDate: data.expenseDate,
      // Una spesa eliminata non aspetta più niente.
      waitsForDate: kind !== 'deleted'
        && waitsForDate({ expense_date: data.expenseDate, count_early: data.countEarly, settlement_id: null }, todayISO()),
      balance: balanceRes.data ?? [],
    }

    const html =
      kind === 'created'
        ? expenseCreatedMessage(payload)
        : kind === 'updated'
          ? expenseUpdatedMessage(payload)
          : expenseDeletedMessage(payload)

    notifyTelegram(html)
  } catch (e) {
    console.error('[telegram] notifica spesa non preparata:', e)
  }
}
