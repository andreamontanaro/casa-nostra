import { BackHeader } from '@/components/HeaderActions'
import { Card, Panel } from '@/components/ui/Card'
import { Skeleton, SkeletonListRow, SkeletonPage } from '@/components/ui/Skeleton'

/** Scheletro di «Regola il saldo»: l'importo, i due conti, i passi e la fascia ferma in fondo. */
export default function ConguaglioLoading() {
  return (
    <SkeletonPage className="flex flex-col gap-4.5 px-4 lg:mx-auto lg:w-full lg:max-w-2xl" label="Caricamento del saldo da regolare">
      <BackHeader title="Regola il saldo" href="/" />
      <div className="px-1"><Skeleton className="h-5 w-52 rounded-md" /><Skeleton className="mt-2 h-14 w-48 rounded-xl" /></div>
      <div className="flex flex-col gap-2.5 px-1">{[0, 1].map((i) => <div key={i} className="flex justify-between"><Skeleton className="h-4 w-52 rounded-md" /><Skeleton className="h-4 w-16 rounded-md" /></div>)}</div>
      <Card className="flex flex-col gap-4.5 px-3.5 py-4">
        {[0, 1].map((i) => (
          <div key={i} className="flex gap-3.5"><Skeleton className="size-7.5 shrink-0 rounded-full" /><div className="flex-1 pt-1.5"><Skeleton className="h-4.5 w-3/4 rounded-md" /><Skeleton className={`mt-3 rounded-xl ${i ? 'h-8' : 'h-11.5'}`} /></div></div>
        ))}
      </Card>
      <Panel>{['w-1/2', 'w-2/5', 'w-3/5'].map((w) => <SkeletonListRow key={w} titleClassName={w} />)}</Panel>
      <div className="action-strip"><div className="h-13 rounded-2xl bg-surface-raised" /></div>
    </SkeletonPage>
  )
}
