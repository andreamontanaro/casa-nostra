import { ExpenseRowsSkeleton } from '@/components/ExpenseRowSkeleton'
import { SpeseTabs } from '@/components/SpeseTabs'
import { Skeleton, SkeletonChip, SkeletonPage } from '@/components/ui/Skeleton'

/** Scheletro di Spese: titolo e schede sono già quelli veri, poi ricerca, filtri e i primi gruppi. */
export default function SpeseLoading() {
  return (
    <SkeletonPage className="flex flex-col gap-3 px-4" label="Caricamento delle spese">
      <SpeseTabs active="/spese" />
      <div className="h-12 rounded-field bg-surface" />
      <div className="flex gap-1.5 overflow-hidden">{['w-10', 'w-10', 'w-16', 'w-8'].map((w, i) => <SkeletonChip key={i} className={w} />)}</div>
      <div className="h-13 rounded-field bg-surface-raised" />
      {[2, 3, 4].map((rows) => (
        <section key={rows} className="flex flex-col gap-2">
          <div className="flex h-5 items-center justify-between px-1"><Skeleton className="h-4 w-28 rounded-md" /><Skeleton className="h-3.5 w-14 rounded-md" /></div>
          <ExpenseRowsSkeleton rows={rows} />
        </section>
      ))}
    </SkeletonPage>
  )
}
