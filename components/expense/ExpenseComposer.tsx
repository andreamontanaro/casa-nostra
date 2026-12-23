'use client'

import { useId, useRef, useState } from 'react'
import { Camera, ChevronDown } from 'lucide-react'
import type { ExpenseFormState } from '@/app/actions/expenses'
import { CategoryGrid } from '@/components/CategoryGrid'
import { AmountKeypad, KeypadInput } from '@/components/expense/AmountKeypad'
import { Checkbox } from '@/components/ui/Checkbox'
import { parseEuroInput, previewExpenseShares } from '@/lib/expense-input'
import { CATEGORY_LABELS, formatDate, formatDay, formatEur, formatWeekdayShort, splitPhrase, todayISO } from '@/lib/fmt'
import type { ExpenseSuggestion } from '@/lib/queries'
import { expenseContribution } from '@/lib/spending'
import { addDays } from '@/lib/subscriptions/schedule'
import { personColors } from '@/lib/theme'
import { isUpcoming } from '@/lib/upcoming-expenses'
import { cn } from '@/lib/utils'
import { Constants, type Tables } from '@/types/database'

type Category = (typeof Constants.public.Enums.expense_category)[number]
type SplitRule = (typeof Constants.public.Enums.split_rule)[number]

export interface ExpenseDraft {
  amount: string
  description: string
  category: Category
  splitRule: SplitRule
  paidBy: string
  /** Solo «Quote a mano»: la quota di chi non ha pagato. */
  customOtherShare: string
  expenseDate: string
  /** Solo per le spese future: conta subito nel saldo invece che dalla data. */
  countEarly: boolean
}

type PanelName = 'keys' | 'category' | 'payer' | 'split' | 'share' | 'date' | 'photos'

/**
 * La spesa che si sta scrivendo, nuova o da correggere: importo grande, per
 * cosa, e quattro riquadri già compilati da toccare solo se serve. In fondo
 * c'è sempre un pannello solo: il tastierino, o le scelte del riquadro aperto.
 * Quando si scrive con la tastiera del telefono il pannello si toglie.
 *
 * Non salva niente: tiene solo l'aspetto. I campi arrivano al form come input
 * nascosti, con gli stessi nomi di sempre.
 */
export function ExpenseComposer({
  draft, onPatch, onCategory, profiles, currentUserId, disabled = false, fieldErrors, suggestions = [], onSuggestion,
  net = null, header, notice, photos, photoCount = 0, footer,
}: {
  draft: ExpenseDraft
  onPatch: (patch: Partial<ExpenseDraft>) => void
  onCategory: (category: Category) => void
  profiles: Tables<'profiles'>[]
  currentUserId: string
  disabled?: boolean
  fieldErrors?: ExpenseFormState['fieldErrors']
  suggestions?: ExpenseSuggestion[]
  onSuggestion?: (suggestion: ExpenseSuggestion) => void
  /** Il saldo di chi guarda senza questa spesa, per dire come cambia. */
  net?: number | null
  /** L'intestazione, che riceve il bottone degli allegati da mettere a destra. */
  header: (action: React.ReactNode) => React.ReactNode
  notice?: React.ReactNode
  photos: React.ReactNode
  photoCount?: number
  footer: React.ReactNode
}) {
  const [panel, setPanel] = useState<PanelName>('keys')
  const panelId = useId()
  const tiles = useRef<Partial<Record<PanelName, HTMLButtonElement | null>>>({})
  const amountRef = useRef<HTMLInputElement>(null)

  const today = todayISO()
  const me = profiles.find((p) => p.id === currentUserId)
  const other = profiles.find((p) => p.id !== currentUserId)
  const otherName = other?.display_name ?? 'L’altra persona'
  const payer = profiles.find((p) => p.id === draft.paidBy)
  const sharer = profiles.find((p) => p.id !== draft.paidBy)
  const colors = personColors(profiles)
  const future = isUpcoming(draft.expenseDate, today)

  const amount = parseEuroInput(draft.amount)
  const custom = parseEuroInput(draft.customOtherShare)
  const validCustom = draft.splitRule !== 'custom' || (amount !== null && custom !== null && custom < amount)
  const sharesFor = (rule: string) => {
    const shares = previewExpenseShares(amount ?? 0, rule, draft.paidBy, custom, profiles)
    return { mine: shares.find((p) => p.id === currentUserId)?.share ?? 0, theirs: shares.find((p) => p.id !== currentUserId)?.share ?? 0 }
  }
  const shares = amount !== null && validCustom ? sharesFor(draft.splitRule) : null

  function toggle(name: PanelName) { setPanel(panel === name ? 'keys' : name) }
  /** Una scelta fatta: il pannello torna al tastierino e il fuoco al suo riquadro. */
  function choose(from: PanelName, patch: () => void, next: PanelName = 'keys') {
    patch()
    setPanel(next)
    tiles.current[from]?.focus({ preventScroll: true })
  }

  function effect(): string {
    if (amount === null) return 'Scrivi l’importo per vedere le quote.'
    if (!shares) return `Scrivi la quota di ${sharer?.id === currentUserId ? 'chi non ha pagato, cioè la tua' : sharer?.display_name ?? 'chi non ha pagato'}.`
    if (future && !draft.countEarly) return `Entra nel saldo il ${dayMonth(draft.expenseDate)}.`
    if (net === null) return ''
    const next = Math.round((net + expenseContribution({ amount, paid_by: draft.paidBy }, shares.mine, currentUserId)) * 100) / 100
    const who = next < 0 ? `devi ${formatEur(-next)} a ${otherName}` : next > 0 ? `${otherName} ti deve ${formatEur(next)}` : 'siete in pari'
    return `Dopo questa spesa ${who}.`
  }

  const tile = (name: PanelName, label: string, value: string, error?: string) => (
    <button type="button" ref={(el) => { tiles.current[name] = el }} disabled={disabled} onClick={() => toggle(name)}
      aria-expanded={panel === name} aria-controls={panelId}
      className={cn('flex h-13.5 min-w-0 items-center gap-2 rounded-field border-2 px-2.5 text-left transition-colors disabled:opacity-50',
        panel === name ? 'border-accent bg-accent-muted' : error ? 'border-destructive bg-surface' : 'border-transparent bg-surface')}>
      <span className="min-w-0 flex-1">
        <span className="block text-xs leading-4 text-muted">{label}</span>
        <span className="block truncate text-row leading-5 font-bold">{value}</span>
      </span>
      <ChevronDown className="size-4.5 shrink-0 text-muted" strokeWidth={2.2} aria-hidden />
    </button>
  )

  const splitOption = (rule: SplitRule) => {
    const parts = amount !== null && rule !== 'custom' ? sharesFor(rule) : null
    return (
      <Option key={rule} active={draft.splitRule === rule} label={splitPhrase(rule, draft.paidBy, currentUserId, profiles)}
        hint={rule === 'custom' ? 'scrivi gli importi' : parts ? `tu ${formatEur(parts.mine)}, ${otherName} ${formatEur(parts.theirs)}` : undefined}
        onPick={() => choose('split', () => onPatch({ splitRule: rule }), rule === 'custom' ? 'share' : 'keys')} />
    )
  }

  return (
    <>
      {header(
        <button type="button" onClick={() => toggle('photos')} disabled={disabled} aria-expanded={panel === 'photos'} aria-controls={panelId}
          aria-label={photoCount > 0 ? `Scontrini e allegati: ${photoCount}` : 'Allega lo scontrino'}
          className={cn('relative flex size-11 shrink-0 items-center justify-center rounded-full active:bg-surface-raised disabled:opacity-50', panel === 'photos' && 'bg-accent-muted text-accent-soft')}>
          <Camera className="size-5.5" aria-hidden />
          {photoCount > 0 && <span aria-hidden className="absolute top-0.5 right-0.5 flex size-4.5 items-center justify-center rounded-full bg-accent text-[.6875rem] font-extrabold text-accent-foreground">{photoCount}</span>}
        </button>,
      )}

      <div className="composer-fields flex min-h-0 flex-auto flex-col gap-2.5 overflow-y-auto overscroll-contain px-4 pb-2.5">
        {notice}
        {/* Tutta la fascia porta al campo: la cifra da sola è un bersaglio stretto. */}
        <div className="flex h-18.5 shrink-0 cursor-text items-center justify-center" onClick={() => { setPanel('keys'); amountRef.current?.focus({ preventScroll: true }) }}>
          <KeypadInput inputRef={amountRef} name="amount" label="Importo in euro" value={draft.amount} disabled={disabled}
            invalid={Boolean(fieldErrors?.amount)} describedBy={fieldErrors?.amount ? 'amount-error' : undefined}
            onFocus={() => setPanel('keys')} onChange={(value) => onPatch({ amount: value })} />
        </div>
        {fieldErrors?.amount && <FieldError id="amount-error">{fieldErrors.amount}</FieldError>}

        <label className={cn('flex h-12.5 shrink-0 items-center gap-2.5 rounded-field bg-surface px-3.5 has-focus-visible:outline-3 has-focus-visible:outline-accent', fieldErrors?.description && 'outline-2 outline-destructive')}>
          <span className="shrink-0 text-sm text-muted">Per cosa?</span>
          <input name="description" type="text" autoComplete="off" autoCapitalize="sentences" enterKeyHint="done"
            value={draft.description} disabled={disabled} onChange={(event) => onPatch({ description: event.target.value })}
            aria-invalid={Boolean(fieldErrors?.description) || undefined} aria-describedby={fieldErrors?.description ? 'description-error' : undefined}
            className="h-11.5 min-w-0 flex-1 bg-transparent text-base font-bold outline-none disabled:opacity-50" />
        </label>
        {fieldErrors?.description && <FieldError id="description-error">{fieldErrors.description}</FieldError>}

        {suggestions.length > 0 && onSuggestion && (
          <div className="no-scrollbar -mx-4 flex shrink-0 gap-1.5 overflow-x-auto px-4">
            {suggestions.map((s) => (
              <button key={s.description} type="button" disabled={disabled} onClick={() => onSuggestion(s)}
                className="h-11 max-w-48 shrink-0 truncate rounded-xl bg-surface-raised px-3.5 text-sm font-semibold active:bg-surface-sunken disabled:opacity-50">
                {s.description}
              </button>
            ))}
          </div>
        )}

        <div className="grid shrink-0 grid-cols-2 gap-2">
          {tile('category', 'Categoria', CATEGORY_LABELS[draft.category])}
          {tile('payer', 'Ha pagato', draft.paidBy === currentUserId ? 'Tu' : payer?.display_name ?? '—')}
          {tile('split', 'Divisione', splitPhrase(draft.splitRule, draft.paidBy, currentUserId, profiles), fieldErrors?.custom_other_share)}
          {tile('date', 'Data', capital(formatDay(draft.expenseDate, today)))}
        </div>

        {draft.splitRule === 'custom' && (
          <div className="shrink-0">
            <div className={cn('flex min-h-12.5 cursor-text items-center justify-between gap-3 rounded-field border-2 bg-surface px-3', panel === 'share' ? 'border-accent' : fieldErrors?.custom_other_share ? 'border-destructive' : 'border-transparent')}
              onClick={(event) => event.currentTarget.querySelector('input')?.focus({ preventScroll: true })}>
              <span className="min-w-0 text-sm text-muted">{sharer?.id === currentUserId ? 'La tua quota' : `Quota di ${sharer?.display_name ?? 'chi non ha pagato'}`}</span>
              <KeypadInput size="sm" name="custom_other_share" label={sharer?.id === currentUserId ? 'La tua quota in euro' : `Quota di ${sharer?.display_name ?? 'chi non ha pagato'} in euro`}
                value={draft.customOtherShare} disabled={disabled} invalid={Boolean(fieldErrors?.custom_other_share)}
                describedBy={fieldErrors?.custom_other_share ? 'share-error' : undefined}
                onFocus={() => setPanel('share')} onChange={(value) => onPatch({ customOtherShare: value })} />
            </div>
            {fieldErrors?.custom_other_share && <FieldError id="share-error">{fieldErrors.custom_other_share}</FieldError>}
          </div>
        )}

        <div aria-live="polite" className="shrink-0 px-0.5">
          <div aria-hidden className="flex h-4 gap-0.5 overflow-hidden rounded-md bg-surface-raised">
            <div className="bg-accent transition-[width] duration-200" style={{ width: shares && amount ? `${shares.mine / amount * 100}%` : `${me?.higher_income ? 60 : 40}%`, opacity: shares ? 1 : 0.35 }} />
            <div data-accent={other && colors[other.id]} className="flex-1 bg-accent-mid" style={{ opacity: shares ? 1 : 0.35 }} />
          </div>
          {shares && (
            <p className="mt-1.5 flex justify-between gap-3 text-sm font-bold tabular-nums">
              <span>Tu {formatEur(shares.mine)}</span><span>{otherName} {formatEur(shares.theirs)}</span>
            </p>
          )}
          <p className={cn('text-detail text-muted', !shares && 'mt-1.5')}>{effect()}</p>
        </div>
      </div>

      {/* Se lo spazio non basta si accorciano prima i tasti (mai sotto i 44 px), poi scorre il resto. */}
      <div id={panelId} className="composer-panel hide-on-keyboard h-[clamp(12.125rem,31dvh,17rem)] min-h-[12.125rem] shrink-[100] px-4">
        {panel === 'keys' && (
          <AmountKeypad className="h-full" label="importo" value={draft.amount} disabled={disabled} onChange={(value) => onPatch({ amount: value })} />
        )}
        {panel === 'share' && (
          <AmountKeypad className="h-full" label="quota" value={draft.customOtherShare} disabled={disabled} onChange={(value) => onPatch({ customOtherShare: value })} />
        )}
        {panel === 'category' && (
          <CategoryGrid className="h-full" value={draft.category} onChange={(category) => choose('category', () => onCategory(category))} />
        )}
        {panel === 'split' && (
          <Options label="Divisione">{(['sixty_forty', 'fifty_fifty', 'full_other', 'custom'] as const).map(splitOption)}</Options>
        )}
        {panel === 'payer' && (
          <Options label="Ha pagato">
            {[me, other].map((person) => person && (
              <Option key={person.id} active={draft.paidBy === person.id} label={person.id === currentUserId ? 'Tu' : person.display_name}
                onPick={() => choose('payer', () => onPatch({ paidBy: person.id }))} />
            ))}
          </Options>
        )}
        {panel === 'date' && (
          <Options label="Data">
            {[today, addDays(today, -1)].map((day) => (
              <Option key={day} active={draft.expenseDate === day} label={capital(formatDay(day, today))} hint={formatWeekdayShort(day)}
                onPick={() => choose('date', () => onPatch({ expenseDate: day }))} />
            ))}
            <div className="relative flex max-h-15.5 min-h-12 flex-1">
              <Option active={![today, addDays(today, -1)].includes(draft.expenseDate)} label="Un altro giorno" decorative
                hint={[today, addDays(today, -1)].includes(draft.expenseDate) ? 'scegli' : formatDay(draft.expenseDate, today)} />
              {/* Il selettore di data del telefono, steso sopra tutta la riga. */}
              <input type="date" aria-label="Un altro giorno" value={draft.expenseDate} className="date-overlay"
                onChange={(event) => {
                  const day = event.target.value
                  if (!day) return
                  onPatch({ expenseDate: day })
                }} />
            </div>
            {future && (
              <label className="flex min-h-12 shrink-0 cursor-pointer items-center rounded-field bg-surface pr-3.5">
                <Checkbox checked={draft.countEarly} onChange={(event) => onPatch({ countEarly: event.target.checked })} />
                <span className="text-row font-bold">Conta subito nel saldo</span>
              </label>
            )}
          </Options>
        )}
        {panel === 'photos' && <div className="h-full overflow-y-auto overscroll-contain">{photos}</div>}
      </div>

      <div className="composer-footer shrink-0 px-4 pt-2.5 pb-[max(.75rem,var(--safe-bottom))]">{footer}</div>

      <input type="hidden" name="category" value={draft.category} />
      <input type="hidden" name="split_rule" value={draft.splitRule} />
      <input type="hidden" name="paid_by" value={draft.paidBy} />
      <input type="hidden" name="expense_date" value={draft.expenseDate} />
      <input type="hidden" name="count_early" value={draft.countEarly ? '1' : '0'} />
      {draft.splitRule !== 'custom' && <input type="hidden" name="custom_other_share" value="" />}
    </>
  )
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
const dayMonth = (date: string) => formatDate(date).replace(/\s\d{4}$/, '')

function FieldError({ id, children }: { id: string; children: React.ReactNode }) {
  return <p id={id} role="alert" className="shrink-0 px-1 text-detail font-semibold text-destructive">{children}</p>
}

function Options({ label, children }: { label: string; children: React.ReactNode }) {
  return <div role="group" aria-label={label} className="flex h-full flex-col gap-1.5 overflow-y-auto overscroll-contain">{children}</div>
}

function Option({ active, label, hint, onPick, decorative = false }: {
  active: boolean
  label: string
  hint?: string
  onPick?: () => void
  /** Solo il disegno: sopra c'è un campo vero. */
  decorative?: boolean
}) {
  const className = cn('flex max-h-15.5 min-h-12 w-full flex-1 items-center gap-3 rounded-field border-2 px-3 text-left transition-colors',
    active ? 'border-accent bg-accent-muted' : 'border-transparent bg-surface active:bg-surface-raised')
  const content = (
    <>
      <span className="min-w-0 flex-1 truncate text-row font-bold">{label}</span>
      {hint && <span className={cn('shrink-0 text-detail tabular-nums', active ? 'text-accent-soft' : 'text-muted')}>{hint}</span>}
    </>
  )
  if (decorative) return <div aria-hidden className={className}>{content}</div>
  return <button type="button" aria-pressed={active} onClick={onPick} className={className}>{content}</button>
}
