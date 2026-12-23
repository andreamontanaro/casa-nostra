import { House, ReceiptText, ShoppingBasket, SprayCan, Zap, type LucideIcon } from 'lucide-react'

export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
  /** Altre schermate che stanno sotto questa voce (schede, dettagli). */
  covers?: string[]
}

/**
 * Le cinque sezioni dell'app, uguali nella barra in basso e nella colonna
 * desktop. Non c'è un menu: tutto il resto è a un tocco da qui — Andamento e
 * Abbonamenti sono schede di «Spese», «Regola il saldo» sta nel saldo in cima
 * a Oggi, le impostazioni dietro il cerchio con l'iniziale. Cinque voci sono
 * il massimo: oltre, le etichette non stanno a 320 px.
 */
export const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Oggi', icon: House, covers: ['/conguaglio', '/saldo'] },
  { href: '/spese', label: 'Spese', icon: ReceiptText, covers: ['/statistiche', '/abbonamenti'] },
  { href: '/lista', label: 'Lista', icon: ShoppingBasket },
  { href: '/faccende', label: 'Faccende', icon: SprayCan },
  { href: '/energia', label: 'Energia', icon: Zap },
]

/** Le tre schede della sezione Spese (`components/SpeseTabs.tsx`). */
export const SPESE_TABS = [
  { href: '/spese', label: 'Movimenti' },
  { href: '/statistiche', label: 'Andamento' },
  { href: '/abbonamenti', label: 'Abbonamenti' },
] as const

const under = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`)

/** La sezione in cui ci si trova, comprese le schermate che le stanno sotto. */
export function activeNavHref(pathname: string): string | undefined {
  return NAV_ITEMS.find(({ href, covers = [] }) =>
    (href === '/' ? pathname === '/' : under(pathname, href)) || covers.some((path) => under(pathname, path)))?.href
}

/**
 * Le schermate che si aprono da un'altra e si chiudono con la freccia in
 * alto: niente barra in basso, il fondo è della loro azione.
 */
export function isInnerScreen(pathname: string): boolean {
  return ['/conguaglio', '/saldo', '/impostazioni'].some((path) => under(pathname, path)) || pathname.startsWith('/spese/')
}
