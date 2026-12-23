import { BackHeader } from '@/components/HeaderActions'
import { Card, Panel } from '@/components/ui/Card'
import { Skeleton, SkeletonPage, SkeletonSegmented } from '@/components/ui/Skeleton'

function Group({ rows }: { rows: number }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-5 items-center px-1"><Skeleton className="h-3.5 w-32 rounded-md" /></div>
      <Panel>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex min-h-12.5 items-center gap-3 px-3.5">
            <Skeleton className="size-5 rounded-md" />
            <Skeleton className="h-4 w-24 rounded-md" />
            <Skeleton className="ml-auto h-3.5 w-28 rounded-md" />
          </div>
        ))}
      </Panel>
    </div>
  )
}

/** Scheletro delle impostazioni: il profilo con i cinque colori, poi i gruppi di righe. */
export default function ImpostazioniLoading() {
  return (
    <SkeletonPage className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4" label="Caricamento delle impostazioni">
      <BackHeader title="Impostazioni" href="/" />
      <Card className="p-3.5">
        <div className="flex h-12 items-center gap-3">
          <Skeleton className="size-12 rounded-full" />
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-4.5 w-28 rounded-md" />
            <Skeleton className="h-3.5 w-36 rounded-md" />
          </div>
        </div>
        <div className="mt-2 flex justify-between">
          {Array.from({ length: 5 }, (_, i) => (
            <span key={i} className="flex size-12 items-center justify-center"><Skeleton className="size-9 rounded-full" /></span>
          ))}
        </div>
      </Card>
      <Group rows={3} />
      <Group rows={2} />
      <div className="flex flex-col gap-2">
        <div className="flex h-5 items-center px-1"><Skeleton className="h-3.5 w-40 rounded-md" /></div>
        <SkeletonSegmented segments={3} />
      </div>
      <Group rows={3} />
    </SkeletonPage>
  )
}
