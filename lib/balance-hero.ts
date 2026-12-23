/**
 * La fascia del saldo in cima a Oggi (`components/BalanceHero.tsx`), in
 * funzioni pure e testate (`tests/balance-hero.test.mjs`). Le altre misure
 * derivano dall'avanzamento in `app/globals.css` (`.balance-hero`).
 */

/** Altezze in px sotto la barra di stato: aperta, e chiusa mentre si scorre. */
export interface HeroSize { open: number; shut: number }

/** Con la barra del conto. */
export const HERO_FULL: HeroSize = { open: 224, shut: 62 }
/** Senza spese aperte la barra non c'è e la fascia è più bassa. */
export const HERO_PLAIN: HeroSize = { open: 150, shut: 56 }

/**
 * Quanto è chiusa la fascia, da 0 a 1. Si chiude nello stesso spazio che
 * libera, così il contenuto sotto non corre più veloce del dito. Su iOS lo
 * scorrimento può essere negativo (il rimbalzo in cima): resta aperta.
 */
export function heroProgress(scrollY: number, { open, shut }: HeroSize): number {
  return Math.min(1, Math.max(0, scrollY / (open - shut)))
}

/**
 * Larghezza di un testo in em nel carattere delle cifre grandi, per eccesso:
 * serve a rimpicciolire l'importo quanto basta perché non finisca sotto
 * «Regola», anche a 320 px e con le migliaia.
 */
export function textWidth(text: string): number {
  let width = 0
  for (const char of text) {
    if (/[.,:;'’il ]/.test(char) || char === '\u00a0') width += 0.25
    else if (/[mwMW]/.test(char)) width += 0.85
    else width += 0.56
  }
  return Math.round(width * 100) / 100
}
