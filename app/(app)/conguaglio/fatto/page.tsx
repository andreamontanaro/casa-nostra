import Link from 'next/link'
import { redirect } from 'next/navigation'
import { formatEur } from '@/lib/fmt'
import { getAllSettlements, getCurrentUser, getOpenBalance, getProfiles } from '@/lib/queries'
import { createClient } from '@/lib/supabase/server'
import { personColors } from '@/lib/theme'

const BUTTON = 'flex min-h-13.5 min-w-0 flex-1 items-center justify-center rounded-2xl px-3 text-center text-base font-bold'

/**
 * La fine di «Regola il saldo». Ci si arriva solo dopo che `register_settlement`
 * è andata a buon fine, con l'id del conguaglio nell'indirizzo. «Siete in
 * pari» lo si dice solo se è vero adesso: dopo aver regolato una parte delle
 * spese resta un saldo, e la schermata dice quanto.
 */
export default async function FattoPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams
  const [user, profiles, settlements, balance, closed] = await Promise.all([
    getCurrentUser(),
    getProfiles(),
    getAllSettlements(),
    getOpenBalance(),
    id && /^[0-9a-f-]{36}$/i.test(id)
      ? createClient().then((db) => db.from('expenses').select('id', { count: 'exact', head: true }).eq('settlement_id', id))
      : null,
  ])
  const settlement = settlements.find((s) => s.id === id)
  if (!user || !settlement) redirect('/')

  const me = profiles.find((p) => p.id === user.id)
  const other = profiles.find((p) => p.id !== user.id)
  const colors = personColors(profiles)
  const otherName = other?.display_name ?? 'l’altra persona'
  const net = balance.find((r) => r.user_id === user.id)?.net_position ?? 0
  const even = net === 0
  const count = closed?.count ?? 0

  return (
    <div data-full-screen className="fixed inset-0 z-30 flex flex-col bg-background lg:left-60">
      <div className="flex flex-[1.05] flex-col justify-end px-6 pt-[calc(env(safe-area-inset-top)+2rem)] pb-9">
        <h1 className="font-display text-[clamp(3rem,16.4vw,4rem)] leading-[.97] font-bold tracking-[-.045em]">
          {even ? <>Siete<br />in pari.</> : <>Segnato.</>}
        </h1>
        <p className="mt-3.5 text-title leading-6.5 text-muted">
          {formatEur(settlement.amount)} {settlement.from_user_id === user.id ? `versati a ${otherName}` : `ricevuti da ${otherName}`}.<br />
          {count === 1 ? '1 spesa saldata' : `${count} spese saldate`}{even ? ', si riparte da zero.' : net < 0 ? `. Devi ancora ${formatEur(-net)}.` : `. ${otherName} ti deve ancora ${formatEur(net)}.`}
        </p>
      </div>
      <div className="relative grid flex-1 grid-cols-2 font-display text-[1.625rem] leading-[1.875rem] font-bold">
        <div className="reveal-up min-w-0 bg-accent px-6 py-5.5 break-words text-accent-foreground">{me?.display_name}</div>
        <div data-accent={other && colors[other.id]} className="reveal-up min-w-0 bg-accent-mid px-6 py-5.5 break-words text-[#15211c]" style={{ '--reveal-delay': '90ms' } as React.CSSProperties}>{other?.display_name}</div>
        <div className="absolute inset-x-4 bottom-[max(1.25rem,calc(env(safe-area-inset-bottom)+.5rem))] mx-auto flex max-w-xl gap-2.5 font-sans">
          <Link href={`/spese?conguaglio=${settlement.id}`} className={`${BUTTON} bg-hero text-white`}>{count === 1 ? 'Vedi la spesa' : `Vedi le ${count} spese`}</Link>
          <Link href="/" className={`${BUTTON} bg-hero-button text-[#15211c]`}>Torna a Oggi</Link>
        </div>
      </div>
    </div>
  )
}
