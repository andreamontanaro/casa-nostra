'use client'

import { useEffect, useRef } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { shouldDismissSheet } from '@/lib/sheet-drag'
import { cn } from '@/lib/utils'

/**
 * Quanto aspettare prima di mettere a fuoco il primo campo, in millisecondi:
 * la durata dell'animazione di entrata (`duration-300`) più un margine.
 *
 * Il fuoco iniziale non può arrivare al montaggio (né con `autoFocus` sul campo
 * né lasciandolo fare a Radix): la sheet in quel momento sta ancora scivolando
 * su dal fondo, e iOS, per "scoprire" un campo che sta fuori schermo, spinge su
 * l'intera finestra — è il «premo + e vola su tutto». A fine animazione il
 * campo è dove deve stare e la tastiera si comporta.
 */
const OPEN_FOCUS_DELAY = 340

/** Il campo da mettere a fuoco all'apertura si marca con `data-autofocus`. */
const AUTOFOCUS_SELECTOR = '[data-autofocus]'

interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  description?: string
  children: React.ReactNode
  // Barra azioni sticky in fondo (sopra la safe-area): resta visibile
  // mentre il corpo scrolla, anche con tastiera aperta.
  footer?: React.ReactNode
  // `auto` = altezza guidata dal contenuto (bottom-sheet); `full` = schermo
  // intero (la spesa): il contenuto si organizza da sé, comincia con
  // `FullSheetHeader` e tiene ferma la parte in fondo. In entrambi i casi
  // l'altezza si accorcia da sola quando compare la tastiera.
  size?: 'auto' | 'full'
  className?: string
}

/** La testa di una sheet a schermo intero: ×, titolo, un'azione a destra. */
export function FullSheetHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex shrink-0 items-center gap-1 px-2 pt-1.5">
      <DialogPrimitive.Close aria-label="Chiudi" className="flex size-11 shrink-0 items-center justify-center rounded-full active:bg-surface-raised">
        <X className="size-6" aria-hidden />
      </DialogPrimitive.Close>
      <DialogPrimitive.Title className="min-w-0 flex-1 text-center text-title font-bold">{title}</DialogPrimitive.Title>
      {action ?? <span aria-hidden className="size-11" />}
    </div>
  )
}

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'auto',
  className,
}: SheetProps) {
  const isFull = size === 'full'
  const contentRef = useRef<HTMLDivElement>(null)
  const gesture = useRef<{
    pointer: number
    start: number
    sample: number
    time: number
    height: number
  } | null>(null)
  const focusTimer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(focusTimer.current), [])

  function startDrag(event: React.PointerEvent<HTMLDivElement>) {
    const sheet = contentRef.current
    if (!sheet || !open || !event.isPrimary || event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    window.clearTimeout(focusTimer.current)
    gesture.current = {
      pointer: event.pointerId, start: event.clientY, sample: event.clientY,
      time: event.timeStamp, height: sheet.offsetHeight,
    }
    sheet.style.removeProperty('--drag-y')
    sheet.setAttribute('data-dragging', '')
  }

  function moveDrag(event: React.PointerEvent<HTMLDivElement>) {
    const drag = gesture.current
    if (!drag || drag.pointer !== event.pointerId) return
    const distance = Math.max(0, event.clientY - drag.start)
    contentRef.current?.style.setProperty('--drag-y', distance + 'px')
    if (event.timeStamp - drag.time > 80) {
      drag.sample = event.clientY
      drag.time = event.timeStamp
    }
  }

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    const drag = gesture.current
    if (!drag || drag.pointer !== event.pointerId) return
    gesture.current = null
    const sheet = contentRef.current
    if (!sheet) return
    // Se il padre impedisce la chiusura (es. salvataggio), il foglio
    // torna da solo a zero come per un gesto annullato.
    sheet.removeAttribute('data-dragging')
    if (event.type === 'pointerup' && shouldDismissSheet(
      event.clientY - drag.start, drag.height, event.clientY - drag.sample, event.timeStamp - drag.time,
    )) onOpenChange(false)
    requestAnimationFrame(() => {
      if (!gesture.current && sheet.dataset.state === 'open') sheet.style.removeProperty('--drag-y')
    })
  }

  function handleOpenAutoFocus(event: Event) {
    // Il fuoco entra subito nella sheet — serve a lettori di schermo e al giro
    // di Tab — ma sul contenitore, che non apre nessuna tastiera. Il campo vero
    // lo mettiamo a fuoco quando la sheet ha finito di salire.
    event.preventDefault()
    gesture.current = null
    contentRef.current?.removeAttribute('data-dragging')
    contentRef.current?.style.removeProperty('--drag-y')
    contentRef.current?.focus({ preventScroll: true })

    window.clearTimeout(focusTimer.current)
    focusTimer.current = window.setTimeout(() => {
      const field = contentRef.current?.querySelector<HTMLElement>(AUTOFOCUS_SELECTOR)
      if (document.activeElement === contentRef.current) field?.focus({ preventScroll: true })
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : OPEN_FOCUS_DELAY)
  }

  function handleCloseAutoFocus() {
    window.clearTimeout(focusTimer.current)
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn(
            'fixed inset-0 z-50 bg-scrim',
            'data-[state=open]:animate-in data-[state=closed]:animate-out',
            'data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0',
          )}
        />
        <DialogPrimitive.Content
          ref={contentRef}
          onOpenAutoFocus={handleOpenAutoFocus}
          onCloseAutoFocus={handleCloseAutoFocus}
          {...(!description ? { 'aria-describedby': undefined } : {})}
          className={cn(
            // Sopra la tastiera invece che sotto: `bottom` la scavalca e
            // l'altezza si accorcia dello spazio che ruba. Sono due misure
            // diverse — vedi lib/keyboard.ts — perché quando iOS spinge su la
            // pagina da sé il fondo è già a posto ma l'altezza no, e la testa
            // della sheet (intestazione e primi campi) finirebbe fuori schermo.
            'bottom-sheet fixed left-[env(safe-area-inset-left)] right-[env(safe-area-inset-right)] bottom-[var(--keyboard-inset)] z-50 mx-auto flex max-w-xl flex-col',
            'overflow-hidden bg-background shadow-dialog outline-none',
            'data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom',
            'duration-300',
            isFull
              ? 'h-[calc(100dvh-var(--keyboard-height))] max-h-none pt-[env(safe-area-inset-top)] md:h-[calc(100dvh-3rem-var(--keyboard-height))] md:rounded-t-sheet'
              : 'rounded-t-sheet',
            className,
          )}
        >
          {!isFull && (
            <div className="relative shrink-0">
              <div
                aria-hidden
                className="sheet-handle absolute inset-x-0 top-0 mx-auto flex h-11 w-28 touch-none cursor-grab select-none justify-center pt-2.5 active:cursor-grabbing"
                onPointerDown={startDrag}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onLostPointerCapture={endDrag}
              >
                <div className="pointer-events-none h-[5px] w-10 rounded-full bg-handle transition-colors" />
              </div>

              <div className="flex min-h-14 items-end gap-3 pt-7 pr-3 pb-2 pl-5">
                <div className="min-w-0 flex-1 pb-1.5">
                  {title && (
                    <DialogPrimitive.Title className="font-display text-[1.375rem] leading-7 font-bold tracking-[-.02em] [overflow-wrap:anywhere]">
                      {title}
                    </DialogPrimitive.Title>
                  )}
                  {description && (
                    <DialogPrimitive.Description className="mt-1 text-sm text-muted">
                      {description}
                    </DialogPrimitive.Description>
                  )}
                </div>
                <DialogPrimitive.Close
                  aria-label="Chiudi"
                  className="flex size-11 shrink-0 items-center justify-center self-start rounded-full text-muted active:bg-surface-raised"
                >
                  <X className="size-5.5" aria-hidden />
                </DialogPrimitive.Close>
              </div>
            </div>
          )}

          {isFull ? children : (
            <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain', !footer && 'pb-[max(1rem,var(--safe-bottom))]')}>
              {children}
            </div>
          )}

          {footer && (
            <div className="shrink-0 px-4 pt-2.5 pb-[max(1rem,var(--safe-bottom))]">
              {footer}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
