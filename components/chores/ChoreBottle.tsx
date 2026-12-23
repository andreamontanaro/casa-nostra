'use client'

import { Plus } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { CAP_PX, CURVE_PX, NECK_PX, NOTCH_PX, type Notch, type NotchEntry, type NotchHint } from '@/lib/chores/bottle'
import type { Accent } from '@/lib/theme'
import { cn } from '@/lib/utils'

interface ChoreBottleProps {
  name: string
  notches: Notch[]
  /** Il colore di questa persona. */
  accent: Accent
  /** La bottiglia di chi guarda: tono pieno. Quella dell'altra persona ha il tono medio. */
  mine: boolean
  /** Da chi arrivano i suggerimenti di questa bottiglia («da Fede», «da te») e con che colore. */
  hintFrom: { label: string; accent: Accent }
  /** Tap su una tacca piena: dettagli ed eventuale eliminazione. */
  onEntryTap: (entry: NotchEntry) => void
  /** Tap su un suggerimento: confermarlo, scartarlo o ritirarlo. */
  onHintTap: (hint: NotchHint) => void
  /** Tap sulla prima tacca vuota: segna (o suggerisce) una faccenda in questa bottiglia. */
  onAdd: () => void
  /** Etichetta del "+" per chi usa uno screen reader. */
  addLabel?: string
}

const FACE = 'pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-2 text-center'

/** La tacca si riempie dal basso; `initial={false}` sotto fa sì che non succeda all'apertura. */
const EMPTY = { clipPath: 'inset(100% 0% 0% 0%)' }
const FULL = { clipPath: 'inset(0% 0% 0% 0%)' }

/**
 * Una bottiglia delle faccende: tappo nel colore della persona, collo e un
 * corpo a tacche che si riempie dal basso con il nome della faccenda scritto
 * dentro. Le tacche hanno la stessa altezza in tutte le bottiglie e le
 * bottiglie sono allineate in alto: così la tacca bonus di chi lavora da casa
 * finisce sotto il fondo dell'altra, e due bottiglie pari sono piene fino
 * alla stessa altezza.
 *
 * Ogni tacca è un bottone trasparente (tocco, nome accessibile, fuoco) sopra
 * il suo disegno, che è decorativo.
 */
export function ChoreBottle({ name, notches, accent, mine, hintFrom, onEntryTap, onHintTap, onAdd, addLabel }: ChoreBottleProps) {
  const filled = notches.filter((n) => n.entry).length
  const firstEmpty = notches.findIndex((n) => !n.entry && !n.hint)

  function action(notch: Notch, index: number): { label: string; run: () => void } | null {
    const { entry, hint } = notch
    if (entry) return { label: notch.bonus ? `Bonus: ${entry.name}` : entry.name, run: () => onEntryTap(entry) }
    if (hint) return { label: `Suggerimento ${hintFrom.label}: ${hint.name}`, run: () => onHintTap(hint) }
    if (index === firstEmpty) return { label: addLabel ?? `Segna una faccenda di ${name}`, run: onAdd }
    return null
  }

  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <figcaption className="flex h-5.5 items-baseline justify-center gap-2 text-base leading-5.5">
        <span className="min-w-0 truncate font-extrabold">{name}</span>
        <span className="shrink-0 font-semibold tabular-nums text-muted">{filled} su {notches.length}</span>
      </figcaption>

      <div role="group" aria-label={`Bottiglia di ${name}: ${filled} tacche piene su ${notches.length}`} data-accent={accent} className="flex flex-col items-center">
        <span aria-hidden className={cn('w-14.5 rounded-[5px]', mine ? 'bg-accent' : 'bg-accent-mid')} style={{ height: CAP_PX }} />
        <span aria-hidden className="w-11.5 bg-surface-sunken" style={{ height: NECK_PX }} />

        <ol className="flex w-full flex-col-reverse overflow-hidden rounded-t-[2.875rem] rounded-b-3xl bg-surface-sunken" style={{ paddingTop: CURVE_PX }}>
          {notches.map((notch, i) => {
            const tap = action(notch, i)
            return (
              <li key={i} className="relative" style={{ height: NOTCH_PX }}>
                {!notch.entry && <EmptyFace notch={notch} next={i === firstEmpty} hintFrom={hintFrom} />}
                <AnimatePresence initial={false}>
                  {notch.entry && (
                    <motion.span key="piena" aria-hidden initial={EMPTY} animate={FULL} exit={EMPTY} transition={{ duration: 0.28, ease: 'easeOut' }}
                      className={cn(FACE,
                        notch.bonus
                          ? 'bg-[color-mix(in_srgb,var(--accent-muted),var(--accent-mid)_30%)] text-accent-soft'
                          // Sul tono medio si scrive in scuro, uguale nei due temi: il medio non cambia.
                          : mine ? 'bg-accent text-accent-foreground' : 'bg-accent-mid text-[#15211c]',
                        !notch.bonus && notches[i + 1]?.entry && 'border-t-2 border-white/40')}>
                      <span className="max-w-full truncate text-row leading-4.75 font-bold">{notch.entry.name}</span>
                      {notch.bonus && <span className="text-xs leading-3.5 font-semibold">bonus da casa</span>}
                    </motion.span>
                  )}
                </AnimatePresence>
                {tap && (
                  <button type="button" onClick={tap.run} aria-label={tap.label}
                    // Anello doppio, chiaro e scuro: si vede sia sulla tacca vuota sia su quella piena.
                    className="absolute inset-0 size-full active:bg-foreground/10 focus-visible:shadow-[inset_0_0_0_2px_#fff,inset_0_0_0_5px_#15211c] focus-visible:outline-none" />
                )}
              </li>
            )
          })}
        </ol>
      </div>
    </figure>
  )
}

/** Una tacca ancora vuota: un suggerimento, il «+» della prossima, o niente. */
function EmptyFace({ notch, next, hintFrom }: { notch: Notch; next: boolean; hintFrom: ChoreBottleProps['hintFrom'] }) {
  if (notch.hint) {
    return (
      <span aria-hidden data-accent={hintFrom.accent} className={FACE}>
        <span className="flex h-10.5 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-accent-mid bg-surface px-1.5">
          <span className="max-w-full truncate text-sm leading-4.25 font-bold">{notch.hint.name}</span>
          <span className="max-w-full truncate text-xs leading-3.5 font-semibold text-muted">suggerita {hintFrom.label}</span>
        </span>
      </span>
    )
  }
  return (
    <span aria-hidden className={cn(FACE, 'text-xs leading-3.5 font-semibold text-muted')}>
      {next && <Plus className="size-5.5" strokeWidth={2.2} />}
      {notch.bonus && 'bonus da casa'}
    </span>
  )
}
