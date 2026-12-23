import { SpeseTabs } from '@/components/SpeseTabs'
import { Panel } from '@/components/ui/Card'
import { Skeleton, SkeletonListRow, SkeletonPage } from '@/components/ui/Skeleton'

/** Scheletro degli abbonamenti: totale mensile e due gruppi, con le misure vere. */
export default function AbbonamentiLoading() {
  return (
    <SkeletonPage className="flex flex-col gap-3 px-4" label="Caricamento degli abbonamenti">
      <SpeseTabs active="/abbonamenti" />
      <div className="px-1 pt-1.5">
        <Skeleton className="h-4 w-32 rounded-md" />
        <Skeleton className="mt-2 h-9 w-40 rounded-lg" />
      </div>
      {[1, 3].map((rows) => (
        <section key={rows} className="flex flex-col gap-2">
          <Skeleton className="ml-1 h-4 w-20 rounded-md" />
          <Panel>
            {Array.from({ length: rows }, (_, i) => (
              <SkeletonListRow key={i} leading={<Skeleton className="h-11.5 w-11 shrink-0 rounded-xl" />} trailing={<Skeleton className="h-4 w-14 rounded-md" />} />
            ))}
          </Panel>
        </section>
      ))}
    </SkeletonPage>
  )
}
