'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, Check, Paperclip } from 'lucide-react'
import { checkReceiptAction } from '@/app/actions/shopping'
import { Button } from '@/components/ui/Button'
import { Card, Panel, SectionTitle } from '@/components/ui/Card'
import { Sheet } from '@/components/ui/Sheet'
import { Spinner } from '@/components/ui/Spinner'
import { formatEur } from '@/lib/fmt'
import {
  ACCEPTED_RECEIPT_MIME,
  RECEIPTS_BUCKET,
  buildReceiptPath,
  validateReceiptFile,
} from '@/lib/shopping/receipts'
import { createClient } from '@/lib/supabase/browser'
import { toast } from '@/lib/toast'

type CheckResult = Awaited<ReturnType<typeof checkReceiptAction>>

interface ReceiptCheckSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Scontrino arrivato da una condivisione (un'altra app → l'app installata):
   * si controlla appena la sheet è aperta, senza passare dai pulsanti.
   */
  sharedFile?: File | null
}

/**
 * Controllo scontrino dall'app. La foto viene caricata dal browser
 * direttamente su Storage e poi la Server Action la rilegge da lì: il corpo
 * di una Server Action è limitato a 1 MB, che una foto di scontrino supera
 * quasi sempre (stesso motivo per cui gli allegati delle spese si caricano
 * lato client).
 */
export function ReceiptCheckSheet({ open, onOpenChange, sharedFile }: ReceiptCheckSheetProps) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const cameraRef = useRef<HTMLInputElement | null>(null)
  const [phase, setPhase] = useState<'idle' | 'uploading' | 'reading'>('idle')
  const working = phase !== 'idle'
  const [result, setResult] = useState<CheckResult | null>(null)

  function close(next: boolean) {
    if (working) return
    if (!next) {
      setResult(null)
      router.refresh()
    }
    onOpenChange(next)
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // permette di riprovare con lo stesso file
    if (file) void checkFile(file)
  }

  async function checkFile(file: File) {
    const invalid = validateReceiptFile(file)
    if (invalid) return void toast.error(invalid)
    if (working) return
    setPhase('uploading')
    setResult(null)

    try {
      const supabase = createClient()
      const path = buildReceiptPath(file.type)
      const { error: uploadError } = await supabase.storage
        .from(RECEIPTS_BUCKET)
        .upload(path, file, { contentType: file.type, upsert: false })
      if (uploadError) return void toast.error('Non sono riuscito a caricare la foto. Riprova.')

      setPhase('reading')
      const outcome = await checkReceiptAction({ storagePath: path, fileName: file.name, mimeType: file.type })
      setResult(outcome)
      if (outcome.ok) router.refresh()
    } catch {
      toast.error('Il controllo non è stato completato. Verifica la connessione e riprova.')
    } finally {
      setPhase('idle')
    }
  }

  // Ogni file condiviso si controlla una volta sola, anche se la sheet si
  // riapre o l'effetto riparte.
  const checkedShare = useRef<File | null>(null)
  const checkShared = useEffectEvent((file: File) => {
    if (checkedShare.current === file) return
    checkedShare.current = file
    void checkFile(file)
  })
  useEffect(() => {
    if (open && sharedFile) checkShared(sharedFile)
  }, [open, sharedFile])

  return (
    <Sheet
      open={open}
      onOpenChange={close}
      title="Scontrino"
      footer={
        result?.ok ? (
          <div className="flex gap-2.5">
            <Button variant="outline" size="lg" className="min-w-0 flex-1 px-3" onClick={() => close(false)}>Chiudi</Button>
            <Button size="lg" className="min-w-0 flex-[1.4] px-3" onClick={() => { close(false); router.push(`/spese/nuova?scontrino=${result.checkId}`) }}>Segna la spesa</Button>
          </div>
        ) : (
          <div className="flex gap-2.5">
            <Button size="lg" variant="outline" className="min-w-0 flex-1 px-3" onClick={() => inputRef.current?.click()} disabled={working}><Paperclip className="size-5" aria-hidden />Scegli file</Button>
            <Button size="lg" className="min-w-0 flex-1 px-3 pointer-fine:hidden" onClick={() => cameraRef.current?.click()} disabled={working}><Camera className="size-5" aria-hidden />Fotografa</Button>
          </div>
        )
      }
    >
      <input ref={inputRef} type="file" accept={ACCEPTED_RECEIPT_MIME.join(',')} className="hidden" onChange={handleFile} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFile} />

      <div className="flex flex-col gap-4 px-4 pt-1 pb-4">
        {working && (
          <Card role="status" className="flex items-center gap-3 px-4 py-5 text-row font-bold">
            <Spinner size="sm" />{phase === 'uploading' ? 'Carico la foto…' : 'Leggo lo scontrino e lo confronto con la lista…'}
          </Card>
        )}

        {!result && !working && (
          <p className="text-row text-muted">
            Lo confronto con la lista e spunto quello che avete preso. Inquadralo tutto, dritto e con buona luce. Va bene anche un PDF.
          </p>
        )}

        {result && !result.ok && !working && <p role="alert" className="rounded-field bg-warning-muted px-3.5 py-3 text-row font-semibold text-warning-soft">{result.error}</p>}

        {result?.ok && (
          <>
            <div className="px-1">
              <h3 className="font-display text-[1.375rem] leading-7 font-bold tracking-[-.02em]">{result.storeName ?? 'Scontrino letto'}</h3>
              <p className="text-sm text-muted">{[result.receiptTotal !== null && formatEur(result.receiptTotal), `${result.matched.length} ${result.matched.length === 1 ? 'spuntata' : 'spuntate'}`, `${result.missing.length} ancora da prendere`].filter(Boolean).join(' · ')}</p>
            </div>
            <ResultGroup title="Spuntate dalla lista" done items={result.matched.map((m) => ({ key: m.id, label: m.name, hint: m.receiptLine }))}
              empty="Sullo scontrino non ho riconosciuto niente della lista." />
            <ResultGroup title="Mancano ancora" items={result.missing.map((m) => ({ key: m.id, label: m.name, hint: m.quantity ?? undefined }))}
              empty="Niente: avete preso tutto." />
            {result.extraLines.length > 0 && (
              <section className="flex flex-col gap-1">
                <SectionTitle as="h3" title="Comprate ma non in lista" />
                <p className="px-1 text-sm text-muted">{result.extraLines.join(', ')}</p>
              </section>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}

function ResultGroup({ title, items, empty, done = false }: {
  title: string
  items: { key: string; label: string; hint?: string }[]
  empty: string
  done?: boolean
}) {
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle as="h3" title={title} />
      {items.length === 0 ? <p className="px-1 text-sm text-muted">{empty}</p> : (
        <Panel>
          {items.map((item) => (
            <div key={item.key} className="flex min-h-12 items-center gap-2.5 px-3.5 py-2">
              {done && <Check className="size-5 shrink-0 text-positive" strokeWidth={2.6} aria-hidden />}
              <span className="min-w-0 flex-1 text-row font-bold break-words">{item.label}</span>
              {item.hint && <span className="max-w-[50%] text-right text-detail break-words text-muted">{item.hint}</span>}
            </div>
          ))}
        </Panel>
      )}
    </section>
  )
}
