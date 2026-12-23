'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, FileText, Paperclip, X } from 'lucide-react'
import { Spinner } from '@/components/ui/Spinner'
import { toast } from '@/lib/toast'
import {
  ACCEPTED_MIME,
  MAX_FILES,
  validateFiles,
  uploadAttachments,
  isImageMime,
} from '@/lib/attachments'
import { formatBytes } from '@/lib/fmt'

const ACCEPT = ACCEPTED_MIME.join(',')

type DeferredProps = {
  mode: 'deferred'
  files: File[]
  onFilesChange: (files: File[]) => void
  disabled?: boolean
}

type ImmediateProps = {
  mode: 'immediate'
  expenseId: string
  uploadedBy: string
  existingCount: number
  disabled?: boolean
}

type Props = DeferredProps | ImmediateProps

const PICK = 'flex min-h-15 flex-1 flex-col items-center justify-center gap-1 rounded-field bg-surface px-3 py-2.5 text-sm font-bold active:bg-surface-raised disabled:opacity-50'

export function AttachmentUploader(props: Props) {
  const router = useRouter()
  const cameraRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  const existingCount =
    props.mode === 'deferred' ? props.files.length : props.existingCount
  const remaining = MAX_FILES - existingCount
  const blocked = !!props.disabled || uploading || remaining <= 0

  async function handleSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = '' // permette di riselezionare lo stesso file
    if (picked.length === 0) return

    const { valid, errors } = validateFiles(existingCount, picked)
    errors.forEach((msg) => toast.error(msg))
    if (valid.length === 0) return

    if (props.mode === 'deferred') {
      props.onFilesChange([...props.files, ...valid])
      return
    }

    setUploading(true)
    const results = await uploadAttachments(props.expenseId, valid, props.uploadedBy)
    setUploading(false)

    const okCount = results.filter((r) => r.ok).length
    const failCount = results.length - okCount
    if (okCount > 0) {
      toast.success(okCount === 1 ? 'Allegato caricato' : `${okCount} allegati caricati`)
    }
    if (failCount > 0) {
      toast.error(
        failCount === 1
          ? 'Un allegato non è stato caricato. Riprova.'
          : `${failCount} allegati non sono stati caricati. Riprova.`,
      )
    }
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-2">
      {/* Due ingressi separati: con `capture` il telefono apre subito la
          fotocamera, senza passare dalla scelta fra galleria e file. */}
      <input ref={cameraRef} type="file" accept="image/jpeg,image/png" capture="environment" className="hidden" onChange={handleSelect} />
      <input ref={fileRef} type="file" accept={ACCEPT} multiple className="hidden" onChange={handleSelect} />

      {uploading ? (
        <p role="status" className="flex min-h-15 items-center justify-center gap-2.5 rounded-field bg-surface text-sm font-bold"><Spinner size="sm" />Caricamento…</p>
      ) : (
        <div className="flex gap-2">
          <button type="button" onClick={() => cameraRef.current?.click()} disabled={blocked} className={`${PICK} pointer-fine:hidden`}>
            <Camera className="size-5" aria-hidden />Fotografa
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} disabled={blocked} className={PICK}>
            <Paperclip className="size-5" aria-hidden />Scegli un file
          </button>
        </div>
      )}

      {props.mode === 'deferred' && props.files.length > 0 && (
        <ul className="flex flex-col gap-2">
          {props.files.map((file, i) => (
            <PendingRow
              key={`${file.name}-${i}`}
              file={file}
              disabled={props.disabled}
              onRemove={() => props.onFilesChange(props.files.filter((_, idx) => idx !== i))}
            />
          ))}
        </ul>
      )}

      <p className="px-1 text-detail text-muted">
        {remaining <= 0 ? `Hai già ${MAX_FILES} allegati, il massimo.` : `JPG, PNG o PDF, fino a ${MAX_FILES} file da 10 MB.`}
        {props.mode === 'immediate' && existingCount > 0 && remaining > 0 && ` Già allegati: ${existingCount}.`}
      </p>
    </div>
  )
}

function PendingRow({ file, onRemove, disabled }: { file: File; onRemove: () => void; disabled?: boolean }) {
  const previewUrl = useMemo(
    () => (isImageMime(file.type) ? URL.createObjectURL(file) : null),
    [file],
  )

  useEffect(() => {
    if (!previewUrl) return
    return () => URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  return (
    <li className="flex items-center gap-3 rounded-field bg-surface py-1.5 pr-1 pl-2">
      <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-raised">
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt="" className="size-full object-cover" />
        ) : (
          <FileText className="size-5 text-muted" aria-hidden />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{file.name}</p>
        <p className="text-xs text-muted tabular-nums">{formatBytes(file.size)}</p>
      </div>
      <button type="button" onClick={onRemove} disabled={disabled} aria-label={`Togli ${file.name}`}
        className="flex size-11 shrink-0 items-center justify-center rounded-full active:bg-surface-raised disabled:opacity-50">
        <X className="size-5" aria-hidden />
      </button>
    </li>
  )
}
