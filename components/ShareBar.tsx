import { formatEur } from '@/lib/fmt'
import type { Accent } from '@/lib/theme'

/** Una somma divisa in due: il proprio lato nel tono pieno, l'altro nel suo tono medio. */
export function ShareBar({ mine, theirs, otherName, otherColor }: {
  mine: number
  theirs: number
  otherName: string
  otherColor?: Accent
}) {
  const total = mine + theirs
  return (
    <div>
      <div aria-hidden className="flex h-4 gap-0.5 overflow-hidden rounded-md bg-surface-raised">
        {total > 0 && mine > 0 && <div className="bg-accent" style={{ width: `${mine / total * 100}%` }} />}
        {total > 0 && theirs > 0 && <div data-accent={otherColor} className="flex-1 bg-accent-mid" />}
      </div>
      <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-sm font-bold tabular-nums">
        <span>Tu {formatEur(mine)}</span><span>{otherName} {formatEur(theirs)}</span>
      </p>
    </div>
  )
}
