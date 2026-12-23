import Link from 'next/link'
import { getCurrentUser, getFrequentDescriptions, getOpenBalance, getProfiles } from '@/lib/queries'
import { createClient } from '@/lib/supabase/server'
import type { ExpenseDraft } from '@/components/expense/ExpenseComposer'
import { BackHeader } from '@/components/HeaderActions'
import { Card } from '@/components/ui/Card'
import { NewExpenseScreen } from './NewExpenseScreen'

export default async function NuovaSpesaPage({ searchParams }: { searchParams: Promise<{ scontrino?: string }> }) {
  const [user, profiles, suggestions, balance, params] = await Promise.all([
    getCurrentUser(), getProfiles(), getFrequentDescriptions(5), getOpenBalance(), searchParams,
  ])
  if (!user) return null
  let initialDraft: Partial<ExpenseDraft> | undefined
  let sourceReceiptId: string | undefined
  if (params.scontrino) {
    const db = await createClient()
    const validId = /^[0-9a-f-]{36}$/i.test(params.scontrino)
    const receipt = validId ? (await db.from('shopping_receipt_checks')
      .select('id, store_name, receipt_total, receipt_date').eq('id', params.scontrino).maybeSingle()).data : null
    if (!receipt) return (
      <div className="flex flex-col gap-4 px-4">
        <BackHeader title="Nuova spesa" href="/lista" />
        <Card role="alert" className="p-4 text-row">
          Non riesco a recuperare lo scontrino. <Link href="/lista" className="font-bold text-accent underline underline-offset-4">Torna alla lista</Link> oppure <Link href="/spese/nuova" className="font-bold text-accent underline underline-offset-4">scrivi la spesa a mano</Link>.
        </Card>
      </div>
    )
    sourceReceiptId = receipt.id
    initialDraft = {
      amount: receipt.receipt_total?.toFixed(2).replace('.', ',') ?? '',
      description: receipt.store_name ? `Spesa da ${receipt.store_name}` : 'Spesa da scontrino',
      ...(receipt.receipt_date ? { expenseDate: receipt.receipt_date } : {}),
    }
  }
  return (
    <NewExpenseScreen
      key={sourceReceiptId ?? 'new'}
      profiles={profiles}
      currentUserId={user.id}
      suggestions={suggestions}
      net={balance.find((r) => r.user_id === user.id)?.net_position ?? null}
      closeHref={sourceReceiptId ? '/lista' : '/'}
      redirectTo={sourceReceiptId ? '/spese' : '/'}
      initialDraft={initialDraft}
      sourceReceiptId={sourceReceiptId}
    />
  )
}
