'use client'

import { useEffect, useEffectEvent } from 'react'
import { Delete } from 'lucide-react'
import { KEYPAD_KEYS, keyFromKeyboard, pressKey, readAmountText, type KeypadKey } from '@/lib/amount-keypad'
import { cn } from '@/lib/utils'

const isTyping = () => !!document.activeElement?.matches('input, textarea, select, [contenteditable="true"]')

/**
 * Il tastierino disegnato. Scrive in coda al valore e non ruba il fuoco. Con
 * una tastiera vera (o incollando) funziona anche senza aver toccato il campo:
 * ascolta la finestra finché è in vista e nessun altro campo sta ricevendo.
 */
export function AmountKeypad({ value, onChange, disabled = false, label, className }: {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  /** Che cosa si sta scrivendo, per chi usa uno screen reader. */
  label: string
  className?: string
}) {
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (disabled || event.ctrlKey || event.metaKey || event.altKey || isTyping()) return
    const key = keyFromKeyboard(event.key)
    if (!key) return
    event.preventDefault()
    onChange(pressKey(value, key))
  })
  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    if (disabled || isTyping()) return
    const next = readAmountText(event.clipboardData?.getData('text') ?? '', value)
    if (next === value) return
    event.preventDefault()
    onChange(next)
  })
  useEffect(() => {
    const key = (event: KeyboardEvent) => onKey(event)
    const paste = (event: ClipboardEvent) => onPaste(event)
    window.addEventListener('keydown', key)
    window.addEventListener('paste', paste)
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('paste', paste) }
  }, [])

  return (
    <div role="group" aria-label={`Tastierino: ${label}`} className={cn('grid auto-rows-fr grid-cols-3 gap-1.5', className)}>
      {KEYPAD_KEYS.map((key) => (
        <Key key={key} name={key} disabled={disabled} onPress={() => onChange(pressKey(value, key))} />
      ))}
    </div>
  )
}

function Key({ name, disabled, onPress }: { name: KeypadKey; disabled: boolean; onPress: () => void }) {
  const back = name === 'back'
  return (
    <button type="button" disabled={disabled} onClick={onPress}
      // Il campo importo resta a fuoco (e il suo cursore a vista) mentre si preme.
      onPointerDown={(event) => event.preventDefault()}
      aria-label={back ? 'Cancella l’ultima cifra' : name === ',' ? 'virgola' : undefined}
      className={cn('flex min-h-11 select-none items-center justify-center rounded-field font-display text-[1.4375rem] leading-7 font-bold transition-colors duration-75 disabled:opacity-50',
        back ? 'bg-surface-raised active:bg-surface-sunken' : 'bg-surface active:bg-accent-muted')}>
      {back ? <Delete className="size-[1.4375rem]" aria-hidden /> : name}
    </button>
  )
}

/**
 * Il campo che il tastierino riempie. È un input vero, con `inputMode="none"`:
 * il telefono non apre la sua tastiera, ma cursore, incolla, tastiera fisica e
 * screen reader funzionano come in ogni campo.
 */
export function KeypadInput({ value, onChange, onFocus, name, label, invalid, describedBy, disabled, size = 'lg', inputRef }: {
  value: string
  onChange: (value: string) => void
  onFocus?: () => void
  name: string
  label: string
  invalid?: boolean
  describedBy?: string
  disabled?: boolean
  size?: 'lg' | 'sm'
  inputRef?: React.Ref<HTMLInputElement>
}) {
  const large = size === 'lg'
  const face = large ? 'font-display font-bold leading-none tracking-[-.03em]' : 'text-lg font-bold'
  // 64 px finché ci sta, poi quanto basta perché cifre ed € restino in una riga.
  const fontSize = large ? `min(4rem, calc((min(100vw, 36rem) - 6rem) / ${Math.max(3, value.length * 0.58)}))` : undefined
  return (
    <span className={cn('inline-flex items-baseline tabular-nums', large ? 'gap-2' : 'gap-1')}>
      <span className="relative inline-block min-w-[1ch]" style={{ fontSize }}>
        <span aria-hidden className={cn('invisible whitespace-pre', face)}>{value || '0'}</span>
        <input
          ref={inputRef}
          name={name}
          type="text"
          inputMode="none"
          autoComplete="off"
          placeholder="0"
          aria-label={label}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          disabled={disabled}
          value={value}
          onFocus={onFocus}
          onChange={(event) => onChange(readAmountText(event.target.value, value))}
          className={cn('absolute inset-0 w-full min-w-0 bg-transparent p-0 text-center caret-accent outline-none placeholder:text-muted placeholder:opacity-100', face, invalid && 'text-destructive')}
          style={{ fontSize: 'inherit' }}
        />
      </span>
      <span aria-hidden className={cn('font-bold text-muted', large && 'font-display text-3xl')}>€</span>
    </span>
  )
}
