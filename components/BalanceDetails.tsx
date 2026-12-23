'use client'

import { Sparkles } from 'lucide-react'
import { CategoryIcon } from '@/components/CategoryIcon'
import { Effect } from '@/components/ExpenseRow'
import { BigAmount } from '@/components/ui/BigAmount'
import { Button } from '@/components/ui/Button'
import { Card, Panel, SectionTitle } from '@/components/ui/Card'
import { ListRow } from '@/components/ui/ListRow'
import { openAssistant } from '@/lib/assistant/ui'
import { CATEGORY_LABELS, formatEur } from '@/lib/fmt'
import type { OpenExpenseWithContribution } from '@/lib/queries'
import { categoryTotals } from '@/lib/spending'
import { personColors } from '@/lib/theme'
import type { Tables } from '@/types/database'

/**
 * Come si forma il saldo (`/saldo`): quanto ha anticipato ognuno e quanto era
 * la sua parte, poi le categorie con il loro effetto. Tutto letto da
 * `v_user_open_balance` e dalle quote già calcolate, nessun ricalcolo.
 */
export function BalanceDetails({ rows, currentUserId, expenses, profiles }: {
  rows: Tables<'v_user_open_balance'>[]
  currentUserId: string
  expenses: OpenExpenseWithContribution[]
  profiles: Tables<'profiles'>[]
}) {
  const me = rows.find((r) => r.user_id === currentUserId)
  const other = rows.find((r) => r.user_id !== currentUserId)
  if (!me || !other) return (
    <Card className="p-5 text-row text-muted">Il saldo compare quando entrambi i profili sono configurati.</Card>
  )
  const net = me.net_position ?? 0
  const colors = personColors(profiles)
  const categories = categoryTotals(expenses)
  const otherName = other.display_name ?? 'l’altra persona'
  const total = (me.total_anticipated ?? 0) + (other.total_anticipated ?? 0)

  return (
    <>
      <section className="px-1">
        <h2 className="text-title leading-6 font-semibold">{net === 0 ? 'Siete in pari' : net < 0 ? `Devi a ${otherName}` : `${otherName} ti deve`}</h2>
        {net !== 0 && <BigAmount value={Math.abs(net)} max={2.75} />}
        {net !== 0 && (
          // Chi deve soldi può rientrare pagando le spese seguenti invece di
          // fare un bonifico: si legge solo il segno di `net_position`.
          <p className="mt-1.5 text-sm text-muted">{net < 0 ? 'Se le prossime spese le paghi tu' : `Se le prossime spese le paga ${otherName}`}, il saldo si riequilibra senza un bonifico.</p>
        )}
      </section>

      <section aria-labelledby="saldo-persone" className="flex flex-col gap-2">
        <SectionTitle id="saldo-persone" title="Chi ha anticipato" aside={`${expenses.length} ${expenses.length === 1 ? 'spesa' : 'spese'} · ${formatEur(total)}`} />
        <Card className="flex flex-col gap-3 p-4">
          <div aria-hidden className="flex h-4 gap-0.5 overflow-hidden rounded-md bg-surface-raised">
            {total > 0 && (me.total_anticipated ?? 0) > 0 && <div className="bg-accent" style={{ width: `${(me.total_anticipated ?? 0) / total * 100}%` }} />}
            {total > 0 && (other.total_anticipated ?? 0) > 0 && <div data-accent={other.user_id ? colors[other.user_id] : undefined} className="flex-1 bg-accent-mid" />}
          </div>
          {[me, other].map((person) => (
            <div key={person.user_id} className="flex items-center gap-2.5">
              <span aria-hidden data-accent={person.user_id ? colors[person.user_id] : undefined} className={`size-3.5 shrink-0 rounded-sm ${person === me ? 'bg-accent' : 'bg-accent-mid'}`} />
              <span className="min-w-0 flex-1">
                <span className="block text-row font-bold">{person === me ? 'Tu' : person.display_name}</span>
                <span className="block text-detail text-muted">{person === me ? 'la tua parte' : 'la sua parte'} era {formatEur(person.total_owed ?? 0)}</span>
              </span>
              <span className="shrink-0 text-row font-bold tabular-nums">{formatEur(person.total_anticipated ?? 0)}</span>
            </div>
          ))}
        </Card>
      </section>

      <section aria-labelledby="saldo-categorie" className="flex flex-col gap-2">
        <SectionTitle id="saldo-categorie" title="Per categoria" />
        {categories.length === 0 ? <Card className="px-4 py-8 text-center text-sm text-muted">Nessuna spesa aperta.</Card> : (
          <Panel>
            {categories.map((item) => (
              <ListRow key={item.category} href={`/spese?stato=aperte&cat=${item.category}`} leading={<CategoryIcon category={item.category} />}
                title={CATEGORY_LABELS[item.category]} subtitle={`${item.count} ${item.count === 1 ? 'spesa' : 'spese'}`}
                trailing={<><span className="text-row font-bold">{formatEur(item.total)}</span><Effect value={item.contribution} /></>} />
            ))}
          </Panel>
        )}
      </section>

      <Button variant="secondary" className="flex w-full" onClick={() => openAssistant('Spiegami come si forma il saldo corrente e quali categorie incidono di più.')}><Sparkles className="size-4.5" aria-hidden />Fattelo spiegare dall’assistente</Button>
    </>
  )
}
