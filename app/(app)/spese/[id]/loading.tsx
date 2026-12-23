import { Card, Panel } from '@/components/ui/Card'
import { Skeleton, SkeletonIconButton, SkeletonPage } from '@/components/ui/Skeleton'

/** Scheletro di una spesa: riepilogo, quote, le tre voci e la fascia con «Modifica». */
export default function SpesaDetailLoading() {
  return (
    <SkeletonPage className="flex flex-col gap-5 px-4 lg:mx-auto lg:w-full lg:max-w-2xl" label="Caricamento della spesa">
      <div className="-ml-2 flex min-h-11 items-center gap-1 pt-1.5"><SkeletonIconButton /><Skeleton className="h-5 w-16 rounded-md" /></div>
      <div className="flex flex-col gap-3 px-1">
        <div className="flex items-center gap-3">
          <Skeleton className="size-11.5 shrink-0 rounded-[.8125rem]" />
          <div className="min-w-0 flex-1"><Skeleton className="h-5 w-2/3 rounded-md" /><Skeleton className="mt-1.5 h-4 w-32 rounded-md" /></div>
        </div>
        <Skeleton className="h-14 w-48 rounded-xl" />
      </div>
      <Card className="p-4"><Skeleton className="h-4 rounded-md" /><Skeleton className="mt-2 h-4 w-2/3 rounded-md" /><Skeleton className="mt-2 h-4 w-28 rounded-md" /></Card>
      <Panel>
        {['w-20', 'w-16', 'w-24'].map((w) => (
          <div key={w} className="flex min-h-13 items-center justify-between px-3.5"><Skeleton className="h-4 w-20 rounded-md" /><Skeleton className={`h-4 rounded-md ${w}`} /></div>
        ))}
      </Panel>
      <div className="action-strip"><div className="h-13 rounded-2xl bg-surface-raised" /></div>
    </SkeletonPage>
  )
}
