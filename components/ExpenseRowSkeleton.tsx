import { Panel } from '@/components/ui/Card'
import { Skeleton, SkeletonListRow } from '@/components/ui/Skeleton'

// Larghezze diverse riga per riga: una lista di barre tutte uguali si legge
// come una tabella vuota, non come spese in arrivo.
const TITLE_WIDTHS = ['w-2/3', 'w-1/2', 'w-3/4', 'w-5/12', 'w-7/12']

/** Segnaposto di un elenco di `ExpenseRow`: stessa altezza di riga, stessi divisori. */
export function ExpenseRowsSkeleton({ rows }: { rows: number }) {
  return (
    <Panel>
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonListRow
          key={i}
          leading={<Skeleton className="size-10.5 shrink-0 rounded-xl" />}
          titleClassName={TITLE_WIDTHS[i % TITLE_WIDTHS.length]}
          subtitleClassName="w-1/4"
          trailing={
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <Skeleton className="h-4 w-16 rounded-md" />
              <Skeleton className="h-3 w-14 rounded-md" />
            </div>
          }
        />
      ))}
    </Panel>
  )
}
