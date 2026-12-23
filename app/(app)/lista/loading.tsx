import { PageHeader } from '@/components/HeaderActions'
import { Panel } from '@/components/ui/Card'
import { Skeleton, SkeletonPage } from '@/components/ui/Skeleton'

/** Scheletro della lista: i gruppi con le caselle, e la fascia per aggiungere già al suo posto. */
export default function ListaLoading() {
  return (
    <SkeletonPage className="flex flex-col gap-3 px-4" label="Caricamento della lista della spesa">
      <PageHeader title="Lista" subtitle={<span className="flex h-5.25 items-center"><Skeleton className="h-3.5 w-40 rounded-md" /></span>} />
      {[['w-1/3', 'w-1/4', 'w-2/5', 'w-1/3'], ['w-1/2', 'w-2/5'], ['w-1/3', 'w-2/5']].map((rows, i) => (
        <section key={i} className="flex flex-col gap-2">
          <div className="flex h-5 items-center px-1"><Skeleton className="h-3.5 w-24 rounded-md" /></div>
          <Panel>
            {rows.map((w, n) => (
              <div key={n} className="flex min-h-12 items-center pr-3.5">
                <span className="flex w-13 shrink-0 justify-center"><Skeleton className="size-6.5 rounded-[.5625rem]" /></span>
                <Skeleton className={`h-4 rounded-md ${w}`} />
              </div>
            ))}
          </Panel>
        </section>
      ))}
      <div className="action-strip"><div className="flex gap-2.5"><div className="h-13 flex-1 rounded-2xl bg-surface-raised" /><div className="h-13 w-16.5 shrink-0 rounded-2xl bg-accent-muted" /></div></div>
    </SkeletonPage>
  )
}
