'use client'

import { Toaster as SonnerToaster, toast as sonnerToast } from 'sonner'

export const toast = sonnerToast

/**
 * La conferma compare in alto, su fondo scuro, sotto la barra di stato: in
 * basso coprirebbe la barra e la fascia dell'azione. Se si può annullare,
 * «Annulla» è un tasto alto 44 px come gli altri.
 */
export function Toaster() {
  return (
    <SonnerToaster
      position="top-center"
      offset={{ top: 'calc(env(safe-area-inset-top) + .75rem)' }}
      mobileOffset={{ top: 'calc(env(safe-area-inset-top) + .75rem)', left: '1rem', right: '1rem' }}
      duration={3500}
      style={{
        '--normal-bg': 'var(--toast)',
        '--normal-text': 'var(--toast-ink)',
        '--normal-border': 'transparent',
        '--border-radius': '1rem',
        fontFamily: 'inherit',
      } as React.CSSProperties}
      toastOptions={{
        classNames: {
          toast: 'min-h-14 !gap-3 !px-4 !py-1.5 !shadow-dialog',
          title: '!text-sm !leading-5 !font-semibold',
          description: '!text-detail !text-inherit opacity-80',
          actionButton: '!-mr-2 !h-11 !rounded-xl !bg-transparent !px-3 !text-row !font-extrabold !text-[var(--toast-action)]',
          cancelButton: '!h-11 !rounded-xl !bg-transparent !px-3 !text-row !font-bold !text-inherit',
        },
      }}
    />
  )
}
