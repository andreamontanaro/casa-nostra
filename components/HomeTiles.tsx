import Link from 'next/link'
import { parityMessage, type ChoreBalance } from '@/lib/chores/bottle'
import { formatDay, formatKw, formatTime, romeDateKey } from '@/lib/fmt'
import type { Accent } from '@/lib/theme'
import { cn } from '@/lib/utils'

export interface HomeTilesData {
  /** Articoli da prendere; `null` se la lettura non è riuscita. */
  list: { open: number; urgent: number } | null
  chores: ChoreBalance[] | null
  /**
   * L'ultima potenza letta da `/energia`: qui non si interroga mai Fastweb,
   * quindi può essere vecchia e si dice di quando è. `null` se il modulo è
   * spento o non ha ancora letto niente.
   */
  energy: { watts: number; limitKw: number; at: string; fresh: boolean } | null
}

/**
 * I tre riquadri sotto il saldo: un'occhiata a lista, faccende ed energia, e un
 * tocco per aprirle. Un dato che non c'è toglie il suo riquadro, non la pagina.
 */
export function HomeTiles({ data, userId, colors, today }: {
  data: HomeTilesData
  userId: string
  colors: Record<string, Accent>
  today: string
}) {
  const { list, chores, energy } = data
  const tiles = [
    list && (
      <Tile key="lista" href="/lista" label="Lista"
        note={list.urgent > 0 ? <span className="text-warning">{list.urgent} {list.urgent === 1 ? 'urgente' : 'urgenti'}</span> : 'da prendere'}>
        <span className="font-display text-4xl leading-10 font-bold tracking-[-.03em]">{list.open}</span>
      </Tile>
    ),
    chores && chores.length > 0 && (
      <Tile key="faccende" href="/faccende" label="Faccende" note={shortParity(chores, userId)}>
        <span aria-hidden className="flex h-10 items-start gap-[5px]">
          {chores.map((bottle) => (
            <span key={bottle.userId} data-accent={colors[bottle.userId]} className="flex w-[15px] flex-col-reverse gap-0.5">
              {Array.from({ length: bottle.todayCapacity }, (_, i) => (
                <span key={i} className={cn('h-[5px] rounded-xs', i >= bottle.todayCount ? 'bg-surface-raised' : bottle.userId === userId ? 'bg-accent' : 'bg-accent-mid')} />
              ))}
            </span>
          ))}
        </span>
        <span className="sr-only">{chores.map((b) => `${b.userId === userId ? 'Tu' : b.displayName}: ${b.todayCount} su ${b.todayCapacity}.`).join(' ')}</span>
      </Tile>
    ),
    energy && (
      <Tile key="energia" href="/energia" label="Energia" note={energy.fresh ? `su ${formatKw(energy.limitKw)}` : readAt(energy.at, today)}>
        <span className="flex h-10 items-center gap-1">
          <span className="font-display text-[1.625rem] leading-none font-bold tracking-[-.03em] tabular-nums">{Math.round(energy.watts).toLocaleString('it-IT')}</span>
          <span className="text-detail font-bold text-muted">W</span>
        </span>
      </Tile>
    ),
  ].filter(Boolean)

  if (tiles.length === 0) return null
  return <div className="grid auto-cols-fr grid-flow-col gap-2">{tiles}</div>
}

function Tile({ href, label, note, children }: { href: string; label: string; note: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex h-28 min-w-0 flex-col justify-between gap-1 rounded-card bg-surface p-3 transition-colors active:bg-surface-raised">
      <span className="truncate text-detail font-semibold text-muted">{label}</span>
      {children}
      <span className="truncate text-detail font-bold">{note}</span>
    </Link>
  )
}

/** La parità in due parole («1 a te», «2 a Fede»): la frase intera sta in `/faccende`. */
function shortParity(balances: ChoreBalance[], userId: string) {
  const parity = parityMessage(balances, userId)
  if (parity.kind === 'pari') return 'Siete pari'
  const behind = balances.find((b) => b.tasksToParity > 0)!
  const n = behind.tasksToParity
  return parity.mine ? `${n} a te` : `${n} a ${behind.displayName}`
}

function readAt(iso: string, today: string) {
  const day = formatDay(romeDateKey(iso), today)
  return day === 'oggi' ? `alle ${formatTime(iso)}` : day
}
