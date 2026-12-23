/**
 * L'importo mentre lo si scrive, dal tastierino disegnato, da una tastiera
 * vera o incollato. È un testo italiano senza migliaia — «1234,5» — e queste
 * funzioni pure lo tengono sempre valido: `tests/amount-keypad.test.mjs`.
 */

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'back'

/** I tasti nell'ordine del disegno; «Cancella» chiude la griglia. */
export const KEYPAD_KEYS: KeypadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'back']

/** Sei cifre intere: di più non servono, e la cifra grande non ci starebbe. */
const MAX_DIGITS = 6
const VALID = new RegExp(`^\\d{0,${MAX_DIGITS}}(?:,\\d{0,2})?$`)

export function pressKey(raw: string, key: KeypadKey): string {
  if (key === 'back') return raw.slice(0, -1)
  if (key === ',') return raw.includes(',') ? raw : `${raw || '0'},`
  const next = raw === '0' ? key : raw + key
  return VALID.test(next) ? next : raw
}

/**
 * Un testo scritto o incollato, portato alla nostra forma: via il simbolo e
 * gli spazi, via i punti delle migliaia, il punto decimale diventa virgola.
 * Se non è un importo resta quello di prima.
 */
export function readAmountText(text: string, previous: string): string {
  let value = text.replace(/[€\s\u00a0]/g, '')
  if (value.includes(',')) value = value.replace(/\.(?=\d{3}(?:\D|$))/g, '')
  else if (/^\d{1,3}(?:\.\d{3})+$/.test(value)) value = value.replaceAll('.', '')
  value = value.replace('.', ',').replace(/^0+(?=\d)/, '')
  if (value.startsWith(',')) value = `0${value}`
  return VALID.test(value) ? value : previous
}

/** Il tasto di una tastiera fisica, se è uno dei nostri. */
export function keyFromKeyboard(key: string): KeypadKey | null {
  if (/^\d$/.test(key)) return key as KeypadKey
  if (key === ',' || key === '.') return ','
  return key === 'Backspace' ? 'back' : null
}
