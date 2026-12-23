import { SpeseTabs } from '@/components/SpeseTabs'
import { Card, Panel } from '@/components/ui/Card'
import { Skeleton, SkeletonListRow, SkeletonPage, SkeletonSegmented } from '@/components/ui/Skeleton'

// Altezze fisse, in percentuale: colonne tutte uguali non si leggono come un
// grafico, e valori casuali cambierebbero tra server e client.
const BAR_HEIGHTS = [34, 46, 40, 58, 50, 70, 43, 62, 54, 80, 48, 38]

export default function StatisticheLoading() {
  return (
    <SkeletonPage className="flex flex-col gap-3 px-4" label="Caricamento dell’andamento">
      <SpeseTabs active="/statistiche" />
      <SkeletonSegmented segments={4} activeIndex={1} />
      <div className="px-1 pt-1.5">
        <Skeleton className="h-4 w-52 rounded-md" />
        <Skeleton className="mt-2 h-11 w-48 rounded-lg" />
        <Skeleton className="mt-2 h-4 w-64 max-w-full rounded-md" />
      </div>
      <Skeleton className="mt-2 ml-1 h-4 w-28 rounded-md" />
      <Card className="p-3.5">
        <div className="flex h-44 items-end gap-1">
          {BAR_HEIGHTS.map((height, i) => <Skeleton key={i} className="min-w-0 flex-1 rounded-md" style={{ height: `${height}%` }} />)}
        </div>
        <div className="mt-1.5 flex min-h-11 items-center"><Skeleton className="h-4 w-28 rounded-md" /></div>
      </Card>
      <Skeleton className="mt-2 ml-1 h-4 w-24 rounded-md" />
      <Panel>
        {['w-1/2', 'w-1/3', 'w-2/5', 'w-1/2'].map((w, i) => (
          <SkeletonListRow key={i} titleClassName={w} subtitleClassName="w-full" leading={<Skeleton className="size-10.5 shrink-0 rounded-xl" />} trailing={<Skeleton className="h-4 w-16 rounded-md" />} />
        ))}
      </Panel>
    </SkeletonPage>
  )
}
