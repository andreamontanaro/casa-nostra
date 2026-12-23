'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, Trash2, Download } from 'lucide-react'
import { Dialog } from '@/components/ui/Dialog'
import { AttachmentLightbox } from './AttachmentLightbox'
import { deleteAttachment } from '@/app/actions/attachments'
import { toast } from '@/lib/toast'
import { isImageMime } from '@/lib/attachments'
import { formatBytes } from '@/lib/fmt'
import type { AttachmentWithUrl } from '@/lib/queries'

interface AttachmentListProps {
  attachments: AttachmentWithUrl[]
  readOnly?: boolean
}

const ICON_BUTTON = 'flex size-11 shrink-0 items-center justify-center rounded-full active:bg-surface-raised'

export function AttachmentList({ attachments, readOnly = false }: AttachmentListProps) {
  const router = useRouter()
  const [lightbox, setLightbox] = useState<{ url: string; name: string } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AttachmentWithUrl | null>(null)
  const [deleting, setDeleting] = useState(false)

  if (attachments.length === 0) return null

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteAttachment(deleteTarget.id)
      setDeleteTarget(null)
      router.refresh()
    } catch {
      toast.error('Non riesco a eliminare l’allegato. Riprova.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <ul className="grid grid-cols-2 gap-2.5">
        {attachments.map((a) => {
          const image = isImageMime(a.mime_type)
          return (
            <li key={a.id} className="relative flex flex-col overflow-hidden rounded-card bg-surface">
              {image && a.signed_url ? (
                <button type="button" onClick={() => setLightbox({ url: a.signed_url!, name: a.file_name })}
                  className="aspect-[4/3] w-full overflow-hidden bg-surface-raised focus-visible:-outline-offset-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={a.signed_url} alt={a.file_name} className="size-full object-cover" />
                </button>
              ) : (
                <a href={a.signed_url ?? '#'} target="_blank" rel="noopener noreferrer" aria-label={`Apri ${a.file_name}`}
                  className="flex aspect-[4/3] w-full items-center justify-center bg-surface-raised focus-visible:-outline-offset-3">
                  <FileText className="size-10 text-muted" aria-hidden />
                </a>
              )}

              <div className="flex items-center py-1.5 pr-1 pl-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-detail font-bold">{a.file_name}</p>
                  <p className="text-xs text-muted tabular-nums">{formatBytes(a.size_bytes)}</p>
                </div>
                {!readOnly ? (
                  <button type="button" onClick={() => setDeleteTarget(a)} aria-label={`Elimina ${a.file_name}`} className={ICON_BUTTON}>
                    <Trash2 className="size-5" aria-hidden />
                  </button>
                ) : a.signed_url && (
                  <a href={a.signed_url} download={a.file_name} target="_blank" rel="noopener noreferrer" aria-label={`Scarica ${a.file_name}`} className={ICON_BUTTON}>
                    <Download className="size-5" aria-hidden />
                  </a>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      <AttachmentLightbox
        url={lightbox?.url ?? null}
        fileName={lightbox?.name}
        onClose={() => setLightbox(null)}
      />

      <Dialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Eliminare l’allegato?"
        description="Sparisce dalla spesa e non si può recuperare."
        confirmLabel="Elimina"
        confirmVariant="destructive"
        onConfirm={handleDelete}
        loading={deleting}
      />
    </>
  )
}
