/**
 * Colori in formato letterale e regole sul colore delle persone.
 * Gli hex servono SOLO dove non si possono leggere le CSS custom properties:
 * metadata/viewport di Next, status bar, campioni di prova nei test. Per lo
 * styling nei componenti usa sempre i token Tailwind (bg-accent, ...).
 */

/** Barra di sistema — chiaro (== --background). */
export const THEME_COLOR_LIGHT = '#f1f4f2'

/** Barra di sistema — scuro (== --dk-background). */
export const THEME_COLOR_DARK = '#0e1512'

/**
 * I colori tra cui ognuno sceglie il suo, in ordine di selettore. La palette
 * completa sta in `app/globals.css` (blocchi `[data-accent="<id>"]`); qui solo
 * il nome e il tono pieno chiaro e scuro (== `--accent` e `--dk-accent`): che
 * combacino lo verifica un test.
 *
 * La scelta è salvata su `profiles.color`, così anche l'altro telefono la
 * vede. Un colore nuovo va aggiunto qui, in `globals.css` e nel vincolo della
 * colonna (`docs/casa_nostra_schema.sql`).
 */
export const ACCENTS = [
  { id: 'menta', label: 'Menta', light: '#087e5f', dark: '#72dbb2' },
  { id: 'lavanda', label: 'Lavanda', light: '#6c52c8', dark: '#bba9f7' },
  { id: 'oceano', label: 'Oceano', light: '#25618f', dark: '#8fc3f0' },
  { id: 'lampone', label: 'Lampone', light: '#a3345d', dark: '#f3a0bd' },
  { id: 'ambra', label: 'Ambra', light: '#8a5a00', dark: '#ebc06a' },
] as const

export type Accent = (typeof ACCENTS)[number]['id']

export const DEFAULT_ACCENT: Accent = 'menta'

/**
 * Copia locale del proprio colore: serve solo a vestire l'app prima del primo
 * paint, quando il profilo non è ancora arrivato. La verità è sul profilo.
 */
export const ACCENT_STORAGE_KEY = 'accent'

export function isAccent(value: unknown): value is Accent {
  return ACCENTS.some((accent) => accent.id === value)
}

interface PersonLike {
  id: string
  color?: string | null
  higher_income?: boolean | null
}

/**
 * Il colore di ognuno, per id. Chi ha scelto ha il suo; chi non ha ancora
 * scelto ha quello del suo posto: menta per chi paga il 60%, lavanda per
 * l'altra persona (ordine fisso, uguale sui due telefoni: non dipende da chi
 * guarda né da cosa ha salvato il browser), o il primo libero se è occupato.
 * Due persone non hanno mai lo stesso colore: se per qualche motivo il
 * database ne portasse due uguali, il secondo cede.
 */
export function personColors(profiles: readonly PersonLike[]): Record<string, Accent> {
  const order = [...profiles].sort((a, b) =>
    Number(Boolean(b.higher_income)) - Number(Boolean(a.higher_income)) || a.id.localeCompare(b.id))
  const taken = new Set<Accent>()
  const colors: Record<string, Accent> = {}
  for (const person of order) {
    if (isAccent(person.color) && !taken.has(person.color)) {
      colors[person.id] = person.color
      taken.add(person.color)
    }
  }
  order.forEach((person, index) => {
    if (colors[person.id]) return
    const own = ACCENTS[index % ACCENTS.length]
    const free = taken.has(own.id) ? ACCENTS.find((accent) => !taken.has(accent.id)) ?? own : own
    colors[person.id] = free.id
    taken.add(free.id)
  })
  return colors
}

/**
 * Porta nella barra di sistema il colore che c'è davvero in cima alla pagina:
 * il fondo della hero su Oggi (`data-top="hero"` su <html>), lo sfondo altrove.
 * Legge i token calcolati, quindi va chiamata dopo aver cambiato tema o colore.
 */
export function syncThemeColor() {
  const root = document.documentElement
  const token = root.dataset.top === 'hero' ? '--hero' : '--background'
  const color = getComputedStyle(root).getPropertyValue(token).trim()
  if (!color) return
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => { meta.content = color })
}
