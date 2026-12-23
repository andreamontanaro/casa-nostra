'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { Bell, Check, ChevronRight, Copy } from 'lucide-react'
import { isRedirectError } from 'next/dist/client/components/redirect-error'
import { registerSettlement } from '@/app/actions/settlement'
import { requestSettlementOnTelegram } from '@/app/actions/telegram'
import { CategoryIcon } from '@/components/CategoryIcon'
import { Effect } from '@/components/ExpenseRow'
import { BigAmount } from '@/components/ui/BigAmount'
import { Button } from '@/components/ui/Button'
import { Card, Panel } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { Dialog } from '@/components/ui/Dialog'
import { FIELD_CLASS } from '@/components/ui/Input'
import { ListRow } from '@/components/ui/ListRow'
import { Sheet } from '@/components/ui/Sheet'
import { SETTLEMENT_NOTES_MAX } from '@/lib/balance'
import { formatDay, formatEur, formatPlain, todayISO } from '@/lib/fmt'
import { monthTitle } from '@/lib/history-groups'
import type { OpenExpenseWithContribution } from '@/lib/queries'
import { balanceParts, selectionContribution } from '@/lib/spending'
import { personColors } from '@/lib/theme'
import { toast } from '@/lib/toast'
import type { Tables } from '@/types/database'

interface Props {
  expenses: OpenExpenseWithContribution[]
  profiles: Tables<'profiles'>[]
  userId: string
  telegramEnabled: boolean
  /** Posizione ufficiale dalla vista SQL, usata per la selezione completa. */
  officialNet: number
}
interface Confirmation { fingerprint: string; amount: number }

const count = (n: number) => `${n} ${n === 1 ? 'spesa' : 'spese'}`

/**
 * Chi deve fa il bonifico e poi lo segna; chi riceve lo segna quando arriva.
 * L'app non sposta soldi: aiuta a farlo (importo e causale da copiare) e poi
 * chiude le spese con `register_settlement`.
 */
export function ConguaglioClient({ expenses, profiles, userId, telegramEnabled, officialNet }: Props) {
  const [excluded, setExcluded] = useState<Set<string>>(new Set())
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [sheet, setSheet] = useState<'spese' | 'nota' | null>(null)
  // Facoltativa: finisce nello storico accanto al conguaglio e nel gruppo Telegram.
  const [notes, setNotes] = useState('')
  const [isPending, startTransition] = useTransition()
  const [isRequesting, startRequest] = useTransition()

  const other = profiles.find((p) => p.id !== userId)
  const otherName = other?.display_name ?? 'l’altra persona'
  const colors = personColors(profiles)
  const selected = expenses.filter((e) => !excluded.has(e.id))
  const allSelected = selected.length === expenses.length
  const net = allSelected ? officialNet : selectionContribution(selected)
  const amount = Math.abs(net)
  const paying = net < 0
  const { owed, credit } = balanceParts(selected)
  const fingerprint = selected.map((e) => e.id + ':' + e.updated_at + ':' + e.my_contribution).join('|')
  const stale = Boolean(confirmation && (confirmation.fingerprint !== fingerprint || confirmation.amount !== net))
  const today = todayISO()

  function toggle(id: string) {
    setExcluded((previous) => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  function remind() {
    startRequest(async () => {
      const result = await requestSettlementOnTelegram().catch(() => ({ ok: false as const, error: 'Non riesco a confermare l’invio. Controlla il gruppo prima di riprovare.' }))
      if (result.ok) toast.success('Promemoria inviato nel gruppo')
      else toast.error(result.error)
    })
  }
  function confirm() {
    if (!confirmation || stale || net === 0 || isPending) return
    startTransition(async () => {
      try {
        const result = await registerSettlement(notes.trim() || undefined, selected.map((e) => e.id))
        if (result?.error) { toast.error(result.error); setConfirmation(null) }
      } catch (error) {
        if (isRedirectError(error)) throw error
        toast.error('Non riesco a confermare la registrazione. Aggiorna il saldo prima di riprovare.')
        setConfirmation(null)
      }
    })
  }

  return (
    <>
      <section className="px-1" aria-live="polite">
        <h2 className="text-title leading-6 font-semibold">
          {expenses.length === 0 ? 'Niente da regolare'
            : selected.length === 0 ? 'Nessuna spesa scelta'
              : net === 0 ? 'Queste spese si compensano'
                : paying ? `Fai un bonifico a ${otherName} di` : `${otherName} deve farti un bonifico di`}
        </h2>
        {net !== 0 && selected.length > 0
          ? <BigAmount value={amount} max={3.625} />
          : <p className="mt-1 text-row text-muted">{expenses.length === 0 ? 'Siete in pari e non ci sono spese aperte.' : selected.length === 0 ? 'Rimettine almeno una qui sotto.' : 'Nessuno dei due deve versare qualcosa.'}</p>}
      </section>

      {selected.length > 0 && (
        <dl className="flex flex-col gap-1.5 px-1 text-row tabular-nums">
          <Part label={`Devi, perché ha pagato ${otherName}`} value={owed} hatched />
          <Part label="Ricevi, perché hai pagato tu" value={credit} />
        </dl>
      )}

      {net !== 0 && selected.length > 0 && (
        <Card className="flex flex-col gap-4.5 px-3.5 py-4">
          {paying ? (
            <Step n={1} title="Fai il bonifico dalla tua banca">
              <div className="mt-2.5 flex flex-wrap gap-2">
                <CopyButton label="Copia importo" text={formatPlain(amount).replace(/\./g, '')} />
                <CopyButton label="Copia causale" text={`Spese di casa, ${monthTitle(today.slice(0, 7)).toLowerCase()}`} />
              </div>
            </Step>
          ) : (
            <Step n={1} title={`Aspetta il bonifico di ${otherName}`}>
              {telegramEnabled && officialNet !== 0 && (
                <>
                  <Button variant="secondary" className="mt-2.5 flex w-full" disabled={!allSelected} loading={isRequesting} onClick={remind}><Bell className="size-4.5" aria-hidden />Manda un promemoria su Telegram</Button>
                  {!allSelected && <p className="mt-1.5 text-detail text-muted">Il promemoria riguarda il saldo intero.</p>}
                </>
              )}
            </Step>
          )}
          <Step n={2} title={paying ? 'Torna qui e segnalo' : 'Quando arriva, segnalo qui'}>
            <p className="mt-0.5 text-sm text-muted">
              {selected.length === 1 ? 'La spesa diventa saldata' : `Le ${selected.length} spese diventano saldate`}{allSelected ? ' e si riparte da zero' : ', le altre restano nel saldo'}. L’app non sposta soldi.
            </p>
          </Step>
        </Card>
      )}

      <Panel>
        {expenses.length > 0 && (
          <ListRow onClick={() => setSheet('spese')}
            title={allSelected ? `${count(expenses.length)} ${expenses.length === 1 ? 'compresa' : 'comprese'}` : `${selected.length} spese su ${expenses.length}`}
            subtitle={allSelected ? 'Tutte quelle nel saldo. Togline qualcuna' : 'Le altre restano nel saldo'}
            trailing={<ChevronRight className="size-5 text-muted" aria-hidden />} />
        )}
        {net !== 0 && (
          <ListRow onClick={() => setSheet('nota')} title={notes.trim() ? 'Nota' : 'Aggiungi una nota'} subtitle={notes.trim() || 'Resta nello storico'}
            trailing={<ChevronRight className="size-5 text-muted" aria-hidden />} />
        )}
        <ListRow href="/saldo" title="Come si forma il saldo" subtitle="Chi ha anticipato e per che cosa" trailing={<ChevronRight className="size-5 text-muted" aria-hidden />} />
      </Panel>

      {net !== 0 && selected.length > 0 && (
        <div className="action-strip hide-on-keyboard">
          <Button size="lg" className="flex w-full" onClick={() => setConfirmation({ fingerprint, amount: net })}>
            <Check className="size-5" strokeWidth={2.6} aria-hidden />{paying ? 'Ho fatto il bonifico' : 'Ho ricevuto il bonifico'}
          </Button>
        </div>
      )}

      <Sheet open={sheet === 'spese'} onOpenChange={(open) => !open && setSheet(null)} title="Spese comprese"
        footer={<Button size="lg" className="w-full" onClick={() => setSheet(null)}>{selected.length === 0 ? 'Chiudi' : net === 0 ? 'Fatto, si compensano' : `Fatto, ${formatEur(amount)}`}</Button>}>
        <div className="flex flex-col gap-2 px-4 pb-2">
          <button type="button" className="min-h-11 self-end px-1 text-sm font-bold text-accent"
            onClick={() => setExcluded(allSelected ? new Set(expenses.map((e) => e.id)) : new Set())}>
            {allSelected ? 'Togli tutte' : 'Rimetti tutte'}
          </button>
          <Panel>
            {expenses.map((e) => (
              <label key={e.id} className="flex min-h-15.5 cursor-pointer items-center gap-1 py-2 pr-3.5 active:bg-surface-raised">
                <Checkbox checked={!excluded.has(e.id)} onChange={() => toggle(e.id)} />
                <CategoryIcon category={e.category} color={colors[e.paid_by]} size="sm" />
                <span className="ml-2 min-w-0 flex-1">
                  <span className="block truncate text-row font-bold">{e.description}</span>
                  <span className="block truncate text-detail text-muted">{formatDay(e.expense_date, today)} · {e.paid_by === userId ? 'hai pagato tu' : `ha pagato ${otherName}`}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end tabular-nums">
                  <span className="text-row font-bold">{formatEur(e.amount)}</span>
                  <Effect value={e.my_contribution} />
                </span>
              </label>
            ))}
          </Panel>
        </div>
      </Sheet>

      <Sheet open={sheet === 'nota'} onOpenChange={(open) => !open && setSheet(null)} title="Nota"
        footer={<Button size="lg" className="w-full" onClick={() => setSheet(null)}>Fatto</Button>}>
        <div className="px-4 pb-2">
          <input aria-label="Nota" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={SETTLEMENT_NOTES_MAX} data-autofocus=""
            placeholder="Per esempio: bonifico di dicembre" autoComplete="off" autoCapitalize="sentences" enterKeyHint="done"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) setSheet(null) }} className={FIELD_CLASS} />
          <p className="mt-2 px-1 text-detail text-muted">Resta nello storico accanto al saldo regolato{telegramEnabled ? ' e nel messaggio su Telegram' : ''}.</p>
        </div>
      </Sheet>

      <Dialog
        open={Boolean(confirmation)}
        onClose={() => setConfirmation(null)}
        title={stale ? 'Le spese sono cambiate' : paying ? `Hai già versato ${formatEur(amount)}?` : `Hai ricevuto ${formatEur(amount)}?`}
        description={stale
          ? 'Nel frattempo il saldo è cambiato. Torna indietro e controlla l’importo.'
          : `Segno ${selected.length === 1 ? 'la spesa come saldata' : `${selected.length} spese come saldate`}. ${otherName} lo vede subito.`}
        cancelLabel={stale ? 'Controlla' : 'Non ancora'}
        confirmLabel={paying ? 'Sì, è fatto' : 'Sì, è arrivato'}
        onConfirm={stale ? undefined : confirm}
        loading={isPending}
      />
    </>
  )
}

function Part({ label, value, hatched = false }: { label: string; value: number; hatched?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span aria-hidden className={hatched ? 'hatch size-3.5 shrink-0 rounded-sm [--hatch-a:var(--accent)] [--hatch-b:var(--accent-muted)]' : 'size-3.5 shrink-0 rounded-sm bg-accent'} />
      <dt className="min-w-0 flex-1">{label}</dt>
      <dd className="shrink-0 font-bold">{formatEur(value)}</dd>
    </div>
  )
}

function Step({ n, title, children }: { n: number; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex gap-3.5">
      <span aria-hidden className="flex size-7.5 shrink-0 items-center justify-center rounded-full bg-surface-raised font-display font-bold">{n}</span>
      <div className="min-w-0 flex-1 pt-1"><h3 className="text-base leading-5.5 font-bold">{title}</h3>{children}</div>
    </div>
  )
}

/** Copia negli appunti e lo dice per due secondi, al posto dell'etichetta. */
function CopyButton({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error(`Non riesco a copiare. Il testo è: ${text}`)
    }
  }
  return (
    <button type="button" onClick={copy} className="flex min-h-11.5 min-w-34 flex-1 items-center justify-center gap-1.5 rounded-[.8125rem] bg-accent-muted px-2 text-sm font-bold text-accent-soft">
      {copied ? <Check className="size-4.5" strokeWidth={2.6} aria-hidden /> : <Copy className="size-4.5" aria-hidden />}
      <span aria-live="polite">{copied ? 'Copiato' : label}</span>
    </button>
  )
}
