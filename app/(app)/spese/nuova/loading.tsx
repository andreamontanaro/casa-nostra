import { Skeleton, SkeletonIconButton, SkeletonPage } from '@/components/ui/Skeleton'

/** Scheletro di «Nuova spesa»: importo, campo, riquadri, tastierino e bottone ai loro posti. */
export default function NuovaSpesaLoading() {
  return (
    <SkeletonPage label="Caricamento della nuova spesa"
      className="fixed inset-x-0 bottom-0 z-30 flex h-dvh flex-col bg-background pt-[env(safe-area-inset-top)] lg:left-60">
      <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col">
        <div className="flex items-center justify-between px-2 pt-1.5">
          <SkeletonIconButton /><Skeleton className="h-5 w-28 rounded-md" /><SkeletonIconButton />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden px-4">
          <div className="flex h-18.5 shrink-0 items-center justify-center"><Skeleton className="h-14 w-40 rounded-xl" /></div>
          <div className="h-12.5 shrink-0 rounded-field bg-surface" />
          <div className="flex shrink-0 gap-1.5">{['w-24', 'w-20', 'w-28'].map((w) => <div key={w} className={`h-11 shrink-0 rounded-xl bg-surface-raised ${w}`} />)}</div>
          <div className="grid shrink-0 grid-cols-2 gap-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex h-13.5 flex-col justify-center gap-1.5 rounded-field bg-surface px-3">
                <Skeleton className="h-3 w-14 rounded" /><Skeleton className="h-4 w-20 rounded" />
              </div>
            ))}
          </div>
          <Skeleton className="h-4 shrink-0 rounded-md" />
        </div>
        <div className="grid h-[clamp(12.125rem,31dvh,17rem)] shrink-0 auto-rows-fr grid-cols-3 gap-1.5 px-4">
          {Array.from({ length: 12 }, (_, i) => <div key={i} className="rounded-field bg-surface" />)}
        </div>
        <div className="shrink-0 px-4 pt-2.5 pb-[max(.75rem,var(--safe-bottom))]"><div className="h-13 rounded-2xl bg-surface-raised" /></div>
      </div>
    </SkeletonPage>
  )
}
