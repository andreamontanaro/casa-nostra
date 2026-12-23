'use client'

import { useState } from 'react'
import { Check, Pencil, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Chip } from '@/components/ui/Chip'
import { Dialog } from '@/components/ui/Dialog'
import { FIELD_CLASS } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { FullSheetHeader, Sheet } from '@/components/ui/Sheet'
import { Spinner } from '@/components/ui/Spinner'
import { CHORE_NAME_MAX } from '@/lib/chores/bottle'
import {
  CHORE_PRESET_GROUPS,
  normalize,
  searchChoreNames,
  type CustomChorePreset,
} from '@/lib/chores/presets'
import { cn } from '@/lib/utils'

export type AddChoreMode = 'fatto' | 'suggerisci'

export interface AddChoreValues {
  /** `fatto` riempie una tacca; `suggerisci` manda il nome all'altra persona. */
  mode: AddChoreMode
  name: string
  doneBy: string
  day: 'oggi' | 'ieri'
  /** Se valorizzato, il nome scritto a mano diventa anche un'azione di quell'ambito. */
  saveToGroup?: string
}

interface Person {
  id: string
  label: string
  /** La bottiglia di oggi è piena: si può ancora segnare per ieri. */
  fullToday: boolean
  /** Tacche di oggi ancora libere anche dai suggerimenti. */
  hintRoom: number
}

interface AddChoreSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  people: Person[]
  viewerId: string
  mode: AddChoreMode
  initialDoneBy: string
  /** I nomi delle ultime faccende segnate, per la scheda "Recenti". */
  recent: string[]
  custom: CustomChorePreset[]
  onSubmit: (values: AddChoreValues) => void
  /** Crea un'azione; `true` se è andata, così il campo si svuota. */
  onCreatePreset: (name: string, groupId: string) => Promise<boolean>
  onDeletePreset: (preset: CustomChorePreset) => Promise<void>
  /** Toglie un nome dai recenti: nasconde, non cancella faccende. */
  onDismissRecent: (name: string) => void
}

const RECENT_TAB = 'recenti'

/**
 * «Ho fatto…» e «Suggerisci»: la stessa schermata con due domande diverse in
 * cima. Chi e quando hanno già il valore giusto (io, oggi) e stanno in cima
 * perché valgono per qualunque tocco sotto. Poi un campo solo, che cerca tra
 * le azioni o ne accetta una nuova, e le azioni per ambito: **un tocco su
 * un'azione riempie subito la tacca**, senza un secondo bottone — l'errore si
 * annulla dal toast. Per questo la tastiera non si apre da sola: coprirebbe
 * proprio le azioni.
 *
 * Non ci sono azioni predefinite: gli ambiti partono vuoti e le azioni le
 * create voi man mano, quindi il campo "Nuova azione" è sempre in vista
 * nell'ambito aperto. "Modifica" serve solo a eliminarle.
 *
 * Il form si rimonta a ogni apertura (key del chiamante): lo stato parte pulito.
 */
export function AddChoreSheet({
  open,
  onOpenChange,
  people,
  viewerId,
  mode,
  initialDoneBy,
  recent,
  custom,
  onSubmit,
  onCreatePreset,
  onDeletePreset,
  onDismissRecent,
}: AddChoreSheetProps) {
  const [query, setQuery] = useState('')
  const [doneBy, setDoneBy] = useState(initialDoneBy)
  const [day, setDay] = useState<'oggi' | 'ieri'>('oggi')
  // Si apre sui recenti; senza storia, sul primo ambito che ha già azioni.
  const [tab, setTab] = useState(
    recent.length > 0
      ? RECENT_TAB
      : (CHORE_PRESET_GROUPS.find((g) => custom.some((c) => c.groupId === g.id)) ?? CHORE_PRESET_GROUPS[0]).id,
  )
  const [saveToGroup, setSaveToGroup] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [newPreset, setNewPreset] = useState('')
  const [creating, setCreating] = useState(false)
  const [toDelete, setToDelete] = useState<CustomChorePreset | null>(null)
  const [deleting, setDeleting] = useState(false)

  const other = people.find((p) => p.id !== viewerId)
  const suggesting = mode === 'suggerisci' && !!other
  const person = people.find((p) => p.id === doneBy)
  const blocked = suggesting ? (other?.hintRoom ?? 0) <= 0 : day === 'oggi' && !!person?.fullToday
  const typed = query.trim()
  const customNames = custom.map((c) => c.name)
  const results = searchChoreNames(typed, [...recent, ...customNames])
  const exactMatch = results.some((r) => normalize(r) === normalize(typed))

  function selectTab(id: string) {
    setTab(id)
    setEditing(false)
  }

  function save(name: string, group?: string) {
    if (blocked || !name.trim() || name.trim().length > CHORE_NAME_MAX) return
    onSubmit(
      suggesting
        ? { mode: 'suggerisci', name: name.trim(), doneBy: other!.id, day: 'oggi', saveToGroup: group }
        : { mode: 'fatto', name: name.trim(), doneBy, day, saveToGroup: group },
    )
  }

  function submitTyped(event: React.FormEvent) {
    event.preventDefault()
    save(typed, !exactMatch && saveToGroup ? saveToGroup : undefined)
  }

  async function createPreset(event: React.FormEvent) {
    event.preventDefault()
    const name = newPreset.trim()
    if (!name || tab === RECENT_TAB) return
    setCreating(true)
    const ok = await onCreatePreset(name, tab)
    setCreating(false)
    if (ok) setNewPreset('')
  }

  async function confirmDelete() {
    if (!toDelete) return
    setDeleting(true)
    await onDeletePreset(toDelete)
    setDeleting(false)
    setToDelete(null)
  }

  const group = CHORE_PRESET_GROUPS.find((g) => g.id === tab)
  const tabCustom = custom.filter((c) => c.groupId === tab)

  return (
    <Sheet open={open} onOpenChange={onOpenChange} size="full">
      <FullSheetHeader title={suggesting ? `Suggerisci a ${other!.label}` : 'Ho fatto…'} />
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-4 pt-3 pb-[max(1.5rem,var(--safe-bottom))]">
        {suggesting ? (
          <p className="px-1 text-sm text-muted">
            Compare nella prima tacca libera di {other!.label}, che lo conferma quando l’ha fatto.
            Vale per oggi e non conta finché non è confermato.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <SegmentedControl
              label="Chi l’ha fatta"
              value={doneBy}
              onChange={setDoneBy}
              options={people.map((p) => ({ value: p.id, label: p.label }))}
            />
            <SegmentedControl
              label="Quando"
              value={day}
              onChange={(v) => setDay(v as 'oggi' | 'ieri')}
              options={[
                { value: 'oggi', label: 'Oggi' },
                { value: 'ieri', label: 'Ieri' },
              ]}
            />
          </div>
        )}

        {blocked && (
          <p className="rounded-field bg-surface-raised px-4 py-3 text-sm" role="status">
            {suggesting
              ? `La bottiglia di ${other!.label} è già piena per oggi, suggerimenti compresi.`
              : 'La bottiglia di oggi è piena. Puoi ancora segnare una faccenda di ieri.'}
          </p>
        )}

        <form onSubmit={submitTyped} className="flex h-13 shrink-0 items-center rounded-2xl bg-surface pr-1 pl-4 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-accent">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={CHORE_NAME_MAX}
            aria-label="Cerca o scrivi una faccenda"
            placeholder="Cerca o scrivi una faccenda"
            autoComplete="off"
            autoCapitalize="sentences"
            enterKeyHint="done"
            className="h-12 min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-medium placeholder:text-muted placeholder:opacity-100"
          />
          <button
            type="submit"
            aria-label={suggesting ? 'Suggerisci questa faccenda' : 'Riempi una tacca con questa faccenda'}
            disabled={!typed || blocked}
            className="flex size-11 shrink-0 items-center justify-center rounded-[.8125rem] bg-accent text-accent-foreground disabled:bg-surface-raised disabled:text-muted"
          >
            <Check className="size-5.5" strokeWidth={2.5} aria-hidden />
          </button>
        </form>

        {typed ? (
          <div className="flex flex-col gap-4">
            {results.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {results.map((name) => (
                  <Chip key={name} variant="suggestion" disabled={blocked} onClick={() => save(name)}>
                    {name}
                  </Chip>
                ))}
              </div>
            )}

            {!exactMatch && (
              <div className="flex flex-col gap-2 rounded-card bg-surface p-3">
                <label className="flex min-h-12 items-center text-row font-semibold">
                  <Checkbox
                    checked={saveToGroup !== null}
                    onChange={(e) => setSaveToGroup(e.target.checked ? (group?.id ?? CHORE_PRESET_GROUPS[0].id) : null)}
                  />
                  <span className="min-w-0 [overflow-wrap:anywhere]">Salva «{typed}» tra le vostre azioni</span>
                </label>
                {saveToGroup !== null && (
                  <div className="flex flex-wrap gap-2" role="group" aria-label="In quale ambito">
                    {CHORE_PRESET_GROUPS.map((g) => (
                      <Chip key={g.id} active={saveToGroup === g.id} onClick={() => setSaveToGroup(g.id)} className={saveToGroup === g.id ? '' : 'bg-surface-raised'}>
                        {g.icon} {g.label}
                      </Chip>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="no-scrollbar -mx-4 overflow-x-auto px-4">
              <div className="flex w-max gap-2" role="group" aria-label="Ambiti">
                <Chip active={tab === RECENT_TAB} onClick={() => selectTab(RECENT_TAB)}>Recenti</Chip>
                {CHORE_PRESET_GROUPS.map((g) => (
                  <Chip key={g.id} active={tab === g.id} onClick={() => selectTab(g.id)}>
                    {g.icon} {g.label}
                  </Chip>
                ))}
              </div>
            </div>

            {tab === RECENT_TAB && recent.length === 0 ? (
              <p className="px-1 text-sm text-muted">Qui compaiono le ultime faccende segnate.</p>
            ) : tab === RECENT_TAB ? (
              <div className="flex flex-col gap-2">
                <NameList
                  items={recent.map((name) => ({ id: name, name }))}
                  editing={editing}
                  disabled={blocked}
                  removeLabel={(name) => `Togli ${name} dai recenti`}
                  onPick={save}
                  onRemove={({ name }) => onDismissRecent(name)}
                />
                {editing && (
                  <p className="px-1 text-detail text-muted">
                    Togliere un nome non cancella le faccende già segnate: torna tra i recenti quando la rifate.
                  </p>
                )}
                <EditButton editing={editing} onClick={() => setEditing((e) => !e)}>Togli dai recenti</EditButton>
              </div>
            ) : (
              group && (
                <div className="flex flex-col gap-3">
                  {tabCustom.length > 0 ? (
                    <NameList
                      items={tabCustom}
                      editing={editing}
                      disabled={blocked}
                      removeLabel={(name) => `Elimina l’azione ${name}`}
                      onPick={save}
                      onRemove={(item) => setToDelete(tabCustom.find((p) => p.id === item.id) ?? null)}
                    />
                  ) : (
                    <p className="px-1 text-sm text-muted">
                      Ancora nessuna azione in {group.label}. Aggiungi quelle che fate più spesso.
                    </p>
                  )}

                  <form onSubmit={createPreset} className="flex items-center gap-2">
                    <input
                      value={newPreset}
                      onChange={(e) => setNewPreset(e.target.value)}
                      maxLength={CHORE_NAME_MAX}
                      aria-label={`Nuova azione in ${group.label}`}
                      placeholder={`Nuova azione in ${group.label}`}
                      autoComplete="off"
                      autoCapitalize="sentences"
                      enterKeyHint="done"
                      className={cn(FIELD_CLASS, 'flex-1')}
                    />
                    <Button type="submit" variant="secondary" aria-label="Aggiungi l’azione" disabled={!newPreset.trim() || creating} className="size-12.5 shrink-0 px-0">
                      {creating ? <Spinner size="sm" /> : <Plus className="size-5.5" aria-hidden />}
                    </Button>
                  </form>

                  {tabCustom.length > 0 && (
                    <EditButton editing={editing} onClick={() => setEditing((e) => !e)}>Elimina azioni</EditButton>
                  )}
                </div>
              )
            )}
          </div>
        )}
      </div>

      <Dialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title={`Eliminare «${toDelete?.name ?? ''}»?`}
        description="L’azione sparisce per tutti e due. Le faccende già segnate con questo nome restano nelle bottiglie."
        confirmLabel="Elimina"
        confirmVariant="destructive"
        onConfirm={confirmDelete}
        loading={deleting}
      />
    </Sheet>
  )
}

/** I nomi da toccare; in modifica, lo stesso tocco li toglie. */
function NameList({ items, editing, disabled, removeLabel, onPick, onRemove }: {
  items: { id: string; name: string }[]
  editing: boolean
  disabled: boolean
  removeLabel: (name: string) => string
  onPick: (name: string) => void
  onRemove: (item: { id: string; name: string }) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) =>
        editing ? (
          <Chip key={item.id} variant="suggestion" onClick={() => onRemove(item)} aria-label={removeLabel(item.name)} className="bg-surface-raised">
            {item.name}
            <X className="size-4" aria-hidden />
          </Chip>
        ) : (
          <Chip key={item.id} variant="suggestion" disabled={disabled} onClick={() => onPick(item.name)}>
            {item.name}
          </Chip>
        ),
      )}
    </div>
  )
}

function EditButton({ editing, onClick, children }: { editing: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={editing}
      className="inline-flex min-h-11 items-center gap-2 self-start px-1 text-sm font-bold text-muted">
      <Pencil className="size-4" aria-hidden />
      {editing ? 'Fine' : children}
    </button>
  )
}
