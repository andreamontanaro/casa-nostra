import { BackHeader } from '@/components/HeaderActions'
import { Card, Panel } from '@/components/ui/Card'
import { Skeleton, SkeletonListRow, SkeletonPage } from '@/components/ui/Skeleton'

/** Scheletro dei dettagli del saldo: il saldo, chi ha anticipato, le categorie. */
export default function SaldoLoading() {
  return (
    <SkeletonPage className="flex flex-col gap-5 px-4 lg:mx-auto lg:w-full lg:max-w-2xl" label="Caricamento dei dettagli del saldo">
      <BackHeader title="Come si forma il saldo" href="/conguaglio" />
      <div className="px-1"><Skeleton className="h-5 w-36 rounded-md" /><Skeleton className="mt-2 h-11 w-44 rounded-xl" /></div>
      <Card className="flex flex-col gap-3 p-4"><Skeleton className="h-4 rounded-md" />{[0, 1].map((i) => <div key={i} className="flex justify-between"><Skeleton className="h-4 w-24 rounded-md" /><Skeleton className="h-4 w-20 rounded-md" /></div>)}</Card>
      <Panel>{['w-1/2', 'w-1/3', 'w-2/5'].map((w) => <SkeletonListRow key={w} titleClassName={w} leading={<Skeleton className="size-10.5 shrink-0 rounded-xl" />} trailing={<Skeleton className="h-4 w-16 rounded-md" />} />)}</Panel>
    </SkeletonPage>
  )
}
