import { PageHeader } from '@/components/HeaderActions'
import { Card, Panel } from '@/components/ui/Card'
import { Skeleton, SkeletonListRow, SkeletonPage } from '@/components/ui/Skeleton'

/**
 * Scheletro di Energia: quanto si può ancora accendere, le ultime 6 ore, i 7
 * giorni e le due righe che aprono i fogli.
 */
export default function EnergiaLoading() {
  return (
    <SkeletonPage className="flex flex-col gap-3 px-4" label="Caricamento dei consumi">
      <PageHeader title="Energia" subtitle={'\u00a0'} />

      <div className="grid gap-3 lg:grid-cols-2">
        <Card className="px-4 py-4.5 lg:col-span-2">
          <Skeleton className="h-4 w-44 rounded-md" />
          <Skeleton className="mt-2 h-12 w-36" />
          <Skeleton className="mt-3.5 h-8.5 rounded-[9px]" />
          <Skeleton className="mt-3 h-3.5 w-full rounded-md" />
        </Card>
        <Card className="p-4">
          <Skeleton className="h-4 w-28 rounded-md" />
          <Skeleton className="mt-4 h-30 lg:h-40" />
          <Skeleton className="mt-3 h-3 w-full rounded-md" />
        </Card>
        <Card className="p-4">
          <Skeleton className="h-4 w-32 rounded-md" />
          <Skeleton className="mt-4 h-30" />
        </Card>
        <Panel className="lg:col-span-2">
          <SkeletonListRow />
          <SkeletonListRow />
        </Panel>
      </div>
    </SkeletonPage>
  )
}
