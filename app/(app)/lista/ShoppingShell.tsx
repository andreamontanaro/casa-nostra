'use client'

import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown, Plus, ScanLine } from 'lucide-react'
import {
  addQuickItemAction,
  clearBoughtAction,
  deleteItemAction,
  markBoughtAction,
  restoreItemAction,
} from '@/app/actions/shopping'
import { PageHeader } from '@/components/HeaderActions'
import { ItemFormSheet } from '@/components/shopping/ItemFormSheet'
import { ReceiptCheckSheet } from '@/components/shopping/ReceiptCheckSheet'
import { BoughtItemRow, ShoppingItemRow } from '@/components/shopping/ShoppingItemRow'
import { Card, Panel, SectionTitle } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { Spinner } from '@/components/ui/Spinner'
import { SHOPPING_CATEGORY_LABELS, SHOPPING_CATEGORY_ORDER, formatBoughtWhen, formatDate } from '@/lib/fmt'
import type { ShoppingItem, ShoppingLastCheck, ShoppingMissingItem } from '@/lib/queries'
import { SHARE_ERRORS, takeSharedReceipt, type ShareOutcome } from '@/lib/share-target'
import { toast } from '@/lib/toast'

interface ShoppingShellProps {
  openItems: ShoppingItem[]
  boughtItems: ShoppingItem[]
  lastCheck: ShoppingLastCheck | null
  missingSinceCheck: ShoppingMissingItem[]
}

const OFFLINE = 'Connessione interrotta. Riprova tra un momento.'

/**
 * La lista della spesa. Si aggiunge da una riga sola, ferma in fondo dove
 * arriva il pollice; si spunta con un tocco. In cima, quando c'è, quello che è
 * rimasto fuori dall'ultimo scontrino: è l'unica cosa che merita di stare
 * sopra la lista, perché è l'unica che si scorda.
 */
export function ShoppingShell({ openItems, boughtItems, lastCheck, missingSinceCheck }: ShoppingShellProps) {
  const [quickName, setQuickName] = useState('')
  // Aggiunte rapide in volo: il campo resta libero per scrivere la prossima.
  const [quickPending, setQuickPending] = useState(0)
  const quickInput = useRef<HTMLInputElement>(null)
  const [deleteTarget, setDeleteTarget] = useState<ShoppingItem | null>(null)
  // `key` cambia a ogni apertura: rimonta il form con i campi giusti senza
  // sincronizzarli con un effetto.
  const [form, setForm] = useState<{ open: boolean; item: ShoppingItem | null; key: number }>({ open: false, item: null, key: 0 })
  const [receiptOpen, setReceiptOpen] = useState(false)
  const [sharedReceipt, setSharedReceipt] = useState<File | null>(null)
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set())
  // Spunta ottimistica: la riga si barra al tocco e se ne va quando la Server
  // Action torna con la lista aggiornata. Se la spunta fallisce, alla fine
  // della transizione torna com'era da sola.
  const [, startToggle] = useTransition()
  const [checkedIds, markChecked] = useOptimistic<ReadonlySet<string>, string>(
    new Set<string>(),
    (current, id) => new Set(current).add(id),
  )
  const [confirmClear, setConfirmClear] = useState(false)
  const [clearing, setClearing] = useState(false)

  // Scontrino condiviso da un'altra app: il service worker l'ha parcheggiato
  // e ha mandato qui con `?condiviso=…`. Si legge una volta sola (il ref
  // resiste al doppio effetto dello Strict Mode, che altrimenti prenderebbe
  // il file dalla cache e lo butterebbe) e si toglie il parametro dall'URL.
  const shareHandled = useRef(false)
  useEffect(() => {
    if (shareHandled.current) return
    shareHandled.current = true
    const outcome = new URLSearchParams(window.location.search).get('condiviso') as ShareOutcome | null
    if (!outcome) return
    window.history.replaceState(null, '', '/lista')
    if (outcome !== '1') {
      toast.error(SHARE_ERRORS[outcome] ?? SHARE_ERRORS.errore)
      return
    }
    takeSharedReceipt()
      .then((file) => {
        if (!file) {
          toast.error('Non trovo il file condiviso. Prova a condividerlo di nuovo.')
          return
        }
        setSharedReceipt(file)
        setReceiptOpen(true)
      })
      .catch(() => toast.error(SHARE_ERRORS.errore))
  }, [])

  const left = openItems.filter((i) => !checkedIds.has(i.id))
  const urgent = left.filter((i) => i.urgency === 'alta').length
  const groups = SHOPPING_CATEGORY_ORDER
    .map((category) => ({ category, items: openItems.filter((i) => i.category === category) }))
    .filter(({ items }) => items.length > 0)

  function markPending(id: string, on: boolean) {
    setPendingIds((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function handleToggle(item: ShoppingItem) {
    startToggle(async () => {
      markChecked(item.id)
      const result = await markBoughtAction(item.id).catch(() => ({ error: OFFLINE }))
      if (result.error) return void toast.error(result.error)
      toast.success(`${item.name}: comprato`, {
        action: {
          label: 'Annulla',
          onClick: async () => {
            const undo = await restoreItemAction(item.id).catch(() => ({ error: OFFLINE }))
            if (undo.error) toast.error(undo.error)
          },
        },
      })
    })
  }

  async function handleRestore(item: ShoppingItem) {
    markPending(item.id, true)
    const result = await restoreItemAction(item.id).catch(() => ({ error: OFFLINE }))
    markPending(item.id, false)
    if (result.error) toast.error(result.error)
    else toast.success(`${item.name}: di nuovo in lista`)
  }

  async function handleDelete(item: ShoppingItem) {
    markPending(item.id, true)
    const result = await deleteItemAction(item.id).catch(() => ({ error: OFFLINE }))
    markPending(item.id, false)
    setDeleteTarget(null)
    if (result.error) toast.error(result.error)
    else toast.success(`${item.name}: eliminato`)
  }

  async function handleClearBought() {
    setClearing(true)
    const result = await clearBoughtAction().catch(() => ({ error: 'Non riesco a svuotare l’elenco. Riprova.' }))
    setClearing(false)
    setConfirmClear(false)
    if (result.error) toast.error(result.error)
    else toast.success('Elenco svuotato')
  }

  /**
   * Barra rapida: si scrive una riga sola ("x2 mele") e nome, quantità e
   * categoria li ricava il modello lato server — con ripiego sulla riga così
   * com'è scritta, in "cibo", se non risponde. Il toast dice cos'ha capito,
   * perché campi compilati da altri vanno mostrati: se ha sbagliato, la riga è
   * lì sopra a un tocco.
   */
  async function quickAdd(event: React.FormEvent) {
    event.preventDefault()
    const text = quickName.trim()
    if (!text) return
    // Il campo si svuota subito e non si disabilita mai: disabilitarlo toglie
    // il fuoco, e sul telefono la tastiera si chiudeva a ogni prodotto.
    setQuickName('')
    quickInput.current?.focus()
    setQuickPending((n) => n + 1)
    try {
      const result = await addQuickItemAction(text).catch(() => ({ error: OFFLINE, duplicate: false, reading: undefined }))
      if (result.error) {
        toast.error(result.error)
        // Il testo torna nel campo, se nel frattempo non se ne è scritto un altro.
        if (!result.duplicate) setQuickName((current) => current || text)
      } else {
        const reading = result.reading
        toast.success(reading
          ? `${reading.name}${reading.quantity ? `, ${reading.quantity}` : ''}: in ${SHOPPING_CATEGORY_LABELS[reading.category]}`
          : 'Aggiunto alla lista')
      }
    } finally { setQuickPending((n) => n - 1) }
  }

  return (
    <div className="flex flex-col gap-3 px-4">
      <PageHeader title="Lista" subtitle={left.length === 0 ? 'Non manca niente' : `${left.length} ${left.length === 1 ? 'cosa' : 'cose'} da prendere${urgent > 0 ? `, ${urgent} ${urgent === 1 ? 'urgente' : 'urgenti'}` : ''}`} />

      {missingSinceCheck.length > 0 && lastCheck && (
        <Card className="px-4 py-3.5">
          <h2 className="text-row font-extrabold">Rimaste fuori dall’ultimo scontrino</h2>
          <p className="mt-0.5 text-row">{missingSinceCheck.map((m) => m.name).filter(Boolean).join(', ')}</p>
          <p className="mt-0.5 text-detail text-muted">{[lastCheck.store_name, lastCheck.checked_at && formatDate(lastCheck.checked_at)].filter(Boolean).join(', ')}</p>
        </Card>
      )}

      {groups.length === 0 && (
        <Card className="px-5 py-10 text-center">
          <p className="font-display text-xl font-bold">La lista è vuota</p>
          <p className="mt-1.5 text-sm text-muted">Quando finisce qualcosa, scrivilo qui sotto.</p>
        </Card>
      )}

      {groups.map(({ category, items }) => (
        <section key={category} aria-labelledby={`lista-${category}`} className="flex flex-col gap-2">
          <SectionTitle id={`lista-${category}`} title={SHOPPING_CATEGORY_LABELS[category]} />
          <Panel>
            <AnimatePresence initial={false}>
              {items.map((item) => (
                <motion.div key={item.id} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
                  <ShoppingItemRow name={item.name} quantity={item.quantity} note={item.note} urgent={item.urgency === 'alta'}
                    done={checkedIds.has(item.id)} onToggle={() => handleToggle(item)}
                    onEdit={() => setForm((f) => ({ open: true, item, key: f.key + 1 }))} />
                </motion.div>
              ))}
            </AnimatePresence>
          </Panel>
        </section>
      ))}

      {boughtItems.length > 0 && (
        <details className="group">
          <summary className="flex min-h-11 list-none items-center gap-1.5 px-1 text-sm font-bold text-muted [&::-webkit-details-marker]:hidden">
            Comprati di recente ({boughtItems.length})
            <ChevronDown className="size-4.5 transition-transform group-open:rotate-180" strokeWidth={2.2} aria-hidden />
          </summary>
          <Panel className="mt-1.5">
            {boughtItems.map((item) => (
              <BoughtItemRow key={item.id} name={[item.name, item.quantity].filter(Boolean).join(', ')} pending={pendingIds.has(item.id)}
                subtitle={[formatBoughtWhen(item.bought_at), item.bought_via === 'scontrino' ? 'dallo scontrino' : item.bought_by_profile?.display_name].filter(Boolean).join(' · ')}
                onRestore={() => handleRestore(item)} onDelete={() => setDeleteTarget(item)} />
            ))}
          </Panel>
          <button type="button" onClick={() => setConfirmClear(true)} className="mt-1 min-h-11 px-1 text-sm font-bold text-muted">Svuota l’elenco</button>
        </details>
      )}

      <div className="action-strip">
        <div className="flex gap-2.5">
          <form onSubmit={quickAdd} aria-busy={quickPending > 0 || undefined}
            className="flex h-13 min-w-0 flex-1 items-center rounded-2xl bg-surface-raised pr-1 pl-4 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-accent">
            <input ref={quickInput} aria-label="Cosa serve" placeholder="Cosa serve? Es. 2 latte" value={quickName} onChange={(e) => setQuickName(e.target.value)}
              autoComplete="off" autoCapitalize="sentences" enterKeyHint="send"
              className="h-12 min-w-0 flex-1 bg-transparent text-base font-semibold text-ellipsis outline-none placeholder:text-muted placeholder:opacity-100" />
            {/* Il tasto non ruba il fuoco: la tastiera resta aperta per il prossimo. */}
            <button type="submit" aria-label="Aggiungi alla lista" onPointerDown={(e) => e.preventDefault()}
              className="flex size-11 shrink-0 items-center justify-center rounded-[.8125rem] bg-accent text-accent-foreground">
              {quickPending > 0 ? <Spinner size="sm" /> : <Plus className="size-5.5" strokeWidth={2.5} aria-hidden />}
            </button>
          </form>
          <button type="button" onClick={() => setReceiptOpen(true)} aria-label="Controlla uno scontrino"
            className="hide-on-keyboard flex h-13 w-16.5 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl bg-accent-muted text-[.71875rem] leading-4 font-bold text-accent-soft">
            <ScanLine className="size-5" aria-hidden />Scontrino
          </button>
        </div>
      </div>

      <ItemFormSheet
        key={form.key}
        open={form.open}
        onOpenChange={(open) => setForm((f) => ({ ...f, open }))}
        item={form.item}
        onDelete={(item) => { setForm((f) => ({ ...f, open: false })); setDeleteTarget(item) }}
      />

      <ReceiptCheckSheet
        open={receiptOpen}
        onOpenChange={(open) => {
          setReceiptOpen(open)
          if (!open) setSharedReceipt(null)
        }}
        sharedFile={sharedReceipt}
      />

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Eliminare ${deleteTarget?.name ?? ''}?`}
        description="Se l’hai comprato, basta spuntarlo. Eliminandolo sparisce anche dai comprati."
        confirmLabel="Elimina"
        confirmVariant="destructive"
        loading={deleteTarget ? pendingIds.has(deleteTarget.id) : false}
        onConfirm={() => { if (deleteTarget) void handleDelete(deleteTarget) }}
      />

      <Dialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Svuotare i comprati?"
        description="L’elenco delle cose già comprate si cancella per sempre. Quello che manca resta in lista."
        confirmLabel="Svuota"
        confirmVariant="destructive"
        onConfirm={handleClearBought}
        loading={clearing}
      />
    </div>
  )
}
