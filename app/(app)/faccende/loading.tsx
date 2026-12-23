import { PageHeader } from '@/components/HeaderActions'
import { Skeleton, SkeletonPage } from '@/components/ui/Skeleton'
import { CAP_PX, CURVE_PX, NECK_PX, NOTCH_PX } from '@/lib/chores/bottle'

/**
 * Scheletro delle faccende: due bottiglie con le misure di `ChoreBottle`, la
 * seconda una tacca più lunga come nei giorni feriali, poi il messaggio e la
 * fascia con le due azioni.
 */
export default function FaccendeLoading() {
  return (
    <SkeletonPage className="flex flex-col gap-4 px-4" label="Caricamento delle faccende">
      <PageHeader title="Faccende" />

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start lg:gap-10">
        <div className="mx-auto grid w-full max-w-md grid-cols-2 items-start gap-x-7 px-2.5 min-[420px]:gap-x-10">
          {[5, 6].map((notches) => (
            <div key={notches} className="flex flex-col gap-2">
              <div className="flex h-5.5 items-center justify-center"><Skeleton className="h-4 w-24 rounded-md" /></div>
              <div className="flex flex-col items-center">
                <Skeleton className="w-14.5 rounded-[5px]" style={{ height: CAP_PX }} />
                <div className="w-11.5 bg-surface-raised" style={{ height: NECK_PX }} />
                <Skeleton className="w-full rounded-t-[2.875rem] rounded-b-3xl" style={{ height: CURVE_PX + notches * NOTCH_PX }} />
              </div>
            </div>
          ))}
        </div>
        <Skeleton className="h-19 rounded-card" />
      </div>

      <div className="action-strip">
        <div className="flex gap-2.5">
          <Skeleton className="h-13 flex-1 rounded-2xl" />
          <Skeleton className="h-13 flex-1 rounded-2xl" />
        </div>
      </div>
    </SkeletonPage>
  )
}
