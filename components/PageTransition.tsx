'use client'

import { useState } from 'react'
import { motion } from 'motion/react'
import { usePathname } from 'next/navigation'
import { activeNavHref, isInnerScreen } from '@/lib/nav'

/**
 * Entrata leggera della pagina a ogni cambio di sezione. Solo entrata: niente
 * uscita e niente `AnimatePresence mode="wait"`, che faceva aspettare a ogni
 * navigazione la fine dell'uscita della pagina vecchia — e nell'App Router il
 * contenitore in uscita mostra già la pagina nuova (i `children` di un layout
 * leggono la rotta corrente), quindi si vedeva la pagina nuova sparire e
 * ricomparire.
 *
 * Solo opacità, mai uno spostamento: un `transform` qui sopra diventerebbe il
 * riferimento di tutti i `position: fixed` della pagina — il saldo, la fascia
 * dell'azione, il + — che salterebbero al loro posto a fine animazione.
 *
 * Al primo caricamento niente animazione: un `initial` con `opacity: 0`
 * finirebbe nell'HTML del server e la pagina resterebbe invisibile fino
 * all'idratazione. E niente nemmeno fra le schede di «Spese», dove titolo e
 * schede restano fermi e cambia solo quello che c'è sotto.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [state, setState] = useState({ pathname, fade: false })
  if (pathname !== state.pathname) {
    const sameSection = activeNavHref(pathname) === activeNavHref(state.pathname) && !isInnerScreen(pathname) && !isInnerScreen(state.pathname)
    setState({ pathname, fade: !sameSection })
  }

  return (
    <motion.div key={pathname} initial={state.fade ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.16, ease: 'easeOut' }}>
      {children}
    </motion.div>
  )
}
