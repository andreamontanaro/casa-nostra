'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { cn } from '@/lib/utils'
import { Button } from './Button'

interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  confirmVariant?: 'primary' | 'destructive'
  onConfirm?: () => void
  loading?: boolean
  children?: React.ReactNode
}

/**
 * La seconda conferma. Sul telefono è un foglio in fondo, dove arriva il
 * pollice; dal tablet in su sta al centro. Il fondo dietro non si chiude con
 * un tocco mentre l'operazione è in corso.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  confirmLabel = 'Conferma',
  cancelLabel = 'Annulla',
  confirmVariant = 'primary',
  onConfirm,
  loading = false,
  children,
}: DialogProps) {
  const hold = (event: Event) => { if (loading) event.preventDefault() }
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => { if (!o && !loading) onClose() }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-scrim data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content
          onEscapeKeyDown={hold}
          onPointerDownOutside={hold}
          {...(!description ? { 'aria-describedby': undefined } : {})}
          className={cn(
            'fixed inset-x-0 bottom-[var(--keyboard-inset)] z-50 mx-auto flex max-h-[calc(100dvh-env(safe-area-inset-top)-.75rem-var(--keyboard-height))] w-full max-w-lg flex-col gap-4.5 overflow-y-auto overscroll-contain',
            'rounded-t-sheet bg-background px-5 pt-7 pb-[max(1rem,var(--safe-bottom))] shadow-dialog',
            'md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:max-w-sm md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-sheet md:pb-5',
            'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom duration-200',
            'md:data-[state=open]:slide-in-from-bottom-4 md:data-[state=closed]:slide-out-to-bottom-4 md:data-[state=open]:fade-in-0 md:data-[state=closed]:fade-out-0',
          )}
        >
          <div>
            <DialogPrimitive.Title className="font-display text-[1.625rem] leading-8 font-bold tracking-[-.02em] [overflow-wrap:anywhere]">
              {title}
            </DialogPrimitive.Title>
            {description && (
              <DialogPrimitive.Description className="mt-2 text-row text-muted">
                {description}
              </DialogPrimitive.Description>
            )}
            {children && <div className="mt-4">{children}</div>}
          </div>
          <div className="flex gap-2.5">
            <Button variant="outline" size="lg" className="min-w-0 flex-1 px-3" onClick={onClose} disabled={loading}>
              {cancelLabel}
            </Button>
            {onConfirm && (
              <Button variant={confirmVariant} size="lg" className="min-w-0 flex-1 px-3" onClick={onConfirm} loading={loading}>
                {confirmLabel}
              </Button>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
