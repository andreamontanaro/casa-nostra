import { ExpenseRowsSkeleton } from '@/components/ExpenseRowSkeleton'
import { HeaderActions } from '@/components/HeaderActions'
import { SectionTitle } from '@/components/ui/Card'
import { Skeleton, SkeletonPage } from '@/components/ui/Skeleton'
import { HERO_FULL } from '@/lib/balance-hero'

/**
 * Scheletro di Oggi: la fascia del saldo c'è già, alla sua altezza, con dentro
 * i posti dell'importo e della barra. Il + non viene disegnato: è fisso, non
 * sposta niente, e un bottone che non risponde fa più danno che bene.
 */
export default function HomeLoading() {
  const size = { '--open': `${HERO_FULL.open}px`, '--shut': `${HERO_FULL.shut}px` } as React.CSSProperties
  const bar = 'rounded-lg bg-white/15'
  return (
    <SkeletonPage className="lg:px-6" label="Caricamento di Oggi">
      <div className="balance-hero" style={size}>
        <div className="balance-hero-head flex items-center justify-between">
          <span aria-hidden className={`h-4 w-36 ${bar}`} />
          <HeaderActions onHero />
        </div>
        <span aria-hidden className={`balance-hero-label mt-0.5 h-5 w-24 ${bar}`} />
        <span aria-hidden className={`balance-hero-amount mt-1.5 h-11 w-40 ${bar}`} />
        <span aria-hidden className={`balance-hero-bar ${bar}`} />
        <span aria-hidden className="balance-hero-legend flex justify-between">
          <span className={`h-4 w-28 ${bar}`} /><span className={`h-4 w-28 ${bar}`} />
        </span>
      </div>
      <div aria-hidden className="balance-hero-space" style={size} />
      <div className="flex flex-col gap-4 px-4 pt-3.5 lg:px-0">
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex h-28 flex-col justify-between rounded-card bg-surface p-3">
              <Skeleton className="h-3.5 w-14 rounded-md" />
              <Skeleton className="h-8 w-12 rounded-lg" />
              <Skeleton className="h-3.5 w-16 rounded-md" />
            </div>
          ))}
        </div>
        <section className="flex flex-col gap-2">
          <SectionTitle title="Ultime spese" />
          <ExpenseRowsSkeleton rows={6} />
        </section>
      </div>
    </SkeletonPage>
  )
}
