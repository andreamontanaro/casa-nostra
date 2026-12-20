'use client'

import { Toaster as SonnerToaster, toast as sonnerToast } from 'sonner'

export const toast = sonnerToast

export function Toaster() {
  return (
    <SonnerToaster
      position="top-center"
      richColors
      closeButton
      offset={{ top: 'calc(env(safe-area-inset-top) + 1rem)' }}
      mobileOffset={{ top: 'calc(env(safe-area-inset-top) + 1rem)' }}
      duration={3500}
      toastOptions={{
        classNames: {
          toast:
            'glass rounded-3xl text-foreground',
          title: 'text-sm font-medium',
          description: 'text-xs text-muted',
          actionButton: 'rounded-lg',
          cancelButton: 'rounded-lg',
        },
      }}
    />
  )
}
