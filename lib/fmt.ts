import { Constants } from '@/types/database'

// Formatter creati una volta sola: costruire un Intl.* costa molto più che
// usarlo, e lo storico ne chiedeva diversi per riga a ogni render (anche a
// ogni tasto premuto nella ricerca).
// `useGrouping: 'always'`: le versioni recenti dei dati CLDR (Node 22) non
// separano le migliaia sotto i 10.000 — «1234,50 €» — mentre i browser sì —
// «1.234,50 €». Server e client scrivevano due testi diversi e l'idratazione
// falliva su ogni importo da mille euro in su (storico, statistiche).
const EUR = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', useGrouping: 'always' })
const DATE_LONG = new Intl.DateTimeFormat('it-IT', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Rome',
})
const DATE_SHORT = new Intl.DateTimeFormat('it-IT', {
  day: 'numeric',
  month: 'short',
  timeZone: 'Europe/Rome',
})
const TIME = new Intl.DateTimeFormat('it-IT', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Rome',
})
// La localizzazione svedese scrive le date come YYYY-MM-DD.
const ROME_DATE_KEY = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' })

export function formatEur(amount: number) {
  return EUR.format(amount)
}

// Energia: potenza in W (intera) e kW, consumi in kWh. Spazio non separabile
// tra numero e unità, così «526 W» non va a capo a metà.
const WATTS = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' })
const KW = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1, useGrouping: 'always' })
const KWH = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: 'always' })

export function formatWatts(watts: number) {
  return `${WATTS.format(watts)}\u00a0W`
}

export function formatKw(kw: number) {
  return `${KW.format(kw)}\u00a0kW`
}

export function formatKwh(kwh: number) {
  return `${KWH.format(kwh)}\u00a0kWh`
}

/** Una potenza come la si legge: \u00ab165 W\u00bb sotto il kW, \u00ab1,7 kW\u00bb sopra. */
export function formatPower(watts: number) {
  return watts < 1000 ? formatWatts(watts) : formatKw(watts / 1000)
}

/** \u00ab14:05\u00bb, nel fuso orario della casa. */
export function formatTime(iso: string) {
  return TIME.format(new Date(iso))
}

export function formatDate(dateStr: string) {
  return DATE_LONG.format(new Date(dateStr))
}

/** «20 settembre 2026 alle 14:32», nel fuso orario della casa. */
export function formatDateTime(iso: string) {
  const date = new Date(iso)
  return `${DATE_LONG.format(date)} alle ${TIME.format(date)}`
}

const WEEKDAY_DATE = new Intl.DateTimeFormat('it-IT', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'Europe/Rome',
})

/** «sabato 8 novembre», nel fuso orario della casa. */
export function formatWeekdayDate(dateStr: string) {
  return WEEKDAY_DATE.format(new Date(dateStr))
}

export function formatDateShort(dateStr: string) {
  return DATE_SHORT.format(new Date(dateStr))
}

const WEEKDAY_SHORT = new Intl.DateTimeFormat('it-IT', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'Europe/Rome',
})

/** «dom 20 dic». */
export function formatWeekdayShort(dateStr: string) {
  return WEEKDAY_SHORT.format(new Date(dateStr))
}

/** «oggi», «ieri», o il giorno breve: «dom 20 dic». Le date sono chiavi YYYY-MM-DD. */
export function formatDay(dateStr: string, today: string) {
  if (dateStr === today) return 'oggi'
  const yesterday = new Date(`${today}T12:00:00Z`)
  yesterday.setUTCDate(yesterday.getUTCDate() - 1)
  if (dateStr === yesterday.toISOString().slice(0, 10)) return 'ieri'
  return formatWeekdayShort(dateStr)
}

const PLAIN = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' })

/** Un importo senza simbolo, sotto un altro che ce l'ha già: «devi 41,04». */
export function formatPlain(amount: number) {
  return PLAIN.format(amount)
}

/** Chiave YYYY-MM-DD nel fuso orario della casa. */
export function romeDateKey(iso: string): string {
  return ROME_DATE_KEY.format(new Date(iso))
}

export function todayISO() {
  return romeDateKey(new Date().toISOString())
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(0)} KB`
  return `${(kb / 1024).toFixed(1)} MB`
}

export const CATEGORY_LABELS: Record<string, string> = {
  affitto: 'Affitto',
  bolletta: 'Bolletta',
  spesa_alimentare: 'Spesa',
  ristorazione: 'Fuori casa',
  abbonamento: 'Abbonamento',
  casa_arredo: 'Casa e arredo',
  trasporti: 'Trasporti',
  viaggi: 'Viaggi',
  altro: 'Altro',
}

export const CATEGORY_ICON: Record<string, string> = {
  affitto: '🏠',
  bolletta: '⚡',
  spesa_alimentare: '🛒',
  ristorazione: '🍽️',
  abbonamento: '📺',
  casa_arredo: '🛋️',
  trasporti: '⛽',
  viaggi: '✈️',
  altro: '📦',
}

export const SPLIT_LABELS: Record<string, string> = {
  fifty_fifty: '50 / 50',
  sixty_forty: '60 / 40',
  custom: 'Personalizzato',
  full_other: "A carico dell'altra persona",
}

/**
 * Etichetta della divisione di una spesa. `full_other` è sempre a carico di
 * chi non ha pagato: con il suo nome diventa «A carico di Fede», senza si
 * ripiega su SPLIT_LABELS.
 */
export function splitLabel(rule: string, chargedToName?: string | null): string {
  if (rule === 'full_other' && chargedToName) return `A carico di ${chargedToName}`
  return SPLIT_LABELS[rule] ?? rule
}

interface SplitPerson { id: string; display_name: string; higher_income: boolean }

/** La divisione detta a chi guarda: «60 tu, 40 Fede», «Tutta di Fede», «Metà e metà». */
export function splitPhrase(rule: string, paidBy: string, meId: string, profiles: readonly SplitPerson[]): string {
  const me = profiles.find((p) => p.id === meId)
  const other = profiles.find((p) => p.id !== meId)
  if (rule === 'fifty_fifty') return 'Metà e metà'
  if (rule === 'custom') return 'Quote a mano'
  if (rule === 'full_other') return paidBy === meId ? `Tutta di ${other?.display_name ?? 'chi non paga'}` : 'Tutta tua'
  const mine = me?.higher_income ? 60 : 40
  return `${mine} tu, ${100 - mine} ${other?.display_name ?? 'l’altra persona'}`
}

/**
 * Nelle righe la divisione si dice solo quando non è quella di casa: il 60/40
 * si dà per inteso.
 */
export function splitNote(rule: string, paidBy: string, meId: string, profiles: readonly SplitPerson[]): string | null {
  return rule === 'sixty_forty' ? null : splitPhrase(rule, paidBy, meId, profiles).replace(/^./, (c) => c.toLowerCase()).replace('metà e metà', 'a metà')
}

type Category = (typeof Constants.public.Enums.expense_category)[number]
type SplitRule = (typeof Constants.public.Enums.split_rule)[number]

// Regola di divisione proposta di default in base alla categoria.
// Tarata sulle spese realmente inserite nei primi 5 mesi (vedi
// docs/dev-log-2026-09-08.md): le uscite "a due" — mangiare fuori, benzina,
// caselli, viaggi — vengono divise a meta' nella quasi totalita' dei casi,
// mentre le spese di casa seguono il 60/40. Sempre modificabile prima di salvare.
export const DEFAULT_SPLIT: Record<Category, SplitRule> = {
  affitto: 'fifty_fifty',
  bolletta: 'sixty_forty',
  spesa_alimentare: 'sixty_forty',
  ristorazione: 'fifty_fifty',
  abbonamento: 'sixty_forty',
  casa_arredo: 'sixty_forty',
  trasporti: 'fifty_fifty',
  viaggi: 'fifty_fifty',
  altro: 'sixty_forty',
}


// ------------------------------------------------------------
// Modulo "Lista della spesa"
// ------------------------------------------------------------

export const SHOPPING_CATEGORY_LABELS: Record<string, string> = {
  cibo: 'Cibo',
  bevande: 'Bevande',
  cura_casa: 'Cura della casa',
  igiene_persona: 'Igiene personale',
  farmacia: 'Farmacia',
  casalinghi: 'Casalinghi',
  altro: 'Altro',
}

export const SHOPPING_CATEGORY_ICON: Record<string, string> = {
  cibo: '🍎',
  bevande: '🥤',
  cura_casa: '🧽',
  igiene_persona: '🧴',
  farmacia: '💊',
  casalinghi: '🔌',
  altro: '📦',
}

export const SHOPPING_URGENCY_LABELS: Record<string, string> = {
  bassa: 'Quando capita',
  media: 'Normale',
  alta: 'Urgente',
}

/** Ordine di visualizzazione delle categorie nella lista raggruppata. */
export const SHOPPING_CATEGORY_ORDER = [
  'cibo',
  'bevande',
  'cura_casa',
  'igiene_persona',
  'farmacia',
  'casalinghi',
  'altro',
] as const

/** «Comprato oggi», «ieri», o la data breve: sottotitolo dello storico. */
export function formatBoughtWhen(iso: string | null): string {
  if (!iso) return ''
  const key = romeDateKey(iso)
  const today = romeDateKey(new Date().toISOString())
  const yesterday = romeDateKey(new Date(Date.now() - 86400000).toISOString())
  if (key === today) return 'oggi'
  if (key === yesterday) return 'ieri'
  return formatDateShort(iso)
}
