'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Download, X } from 'lucide-react'

interface AttachmentLightboxProps {
  url: string | null
  fileName?: string
  onClose: () => void
}

const BUTTON = 'flex size-11 items-center justify-center rounded-full bg-black/70 text-white'

export function AttachmentLightbox({ url, fileName, onClose }: AttachmentLightboxProps) {
  return (
    <DialogPrimitive.Root open={!!url} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/85 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content aria-describedby={undefined}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 duration-200 focus:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0">
          <DialogPrimitive.Title className="sr-only">{fileName ?? 'Anteprima allegato'}</DialogPrimitive.Title>
          {url && (
            // Le dita possono ingrandire la foto senza ingrandire l'app.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={fileName ?? ''} className="max-h-[86dvh] max-w-full rounded-xl object-contain" />
          )}
          <div className="absolute top-[calc(env(safe-area-inset-top)+.75rem)] right-4 flex gap-2">
            {url && (
              <a href={url} download={fileName} target="_blank" rel="noopener noreferrer" aria-label="Scarica" className={BUTTON}>
                <Download className="size-5.5" aria-hidden />
              </a>
            )}
            <DialogPrimitive.Close aria-label="Chiudi" className={BUTTON}>
              <X className="size-6" aria-hidden />
            </DialogPrimitive.Close>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
