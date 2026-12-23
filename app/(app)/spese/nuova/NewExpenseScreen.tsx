'use client'

import Link from 'next/link'
import { X } from 'lucide-react'
import type { ExpenseDraft } from '@/components/expense/ExpenseComposer'
import type { ExpenseSuggestion } from '@/lib/queries'
import type { Tables } from '@/types/database'
import { ExpenseForm } from './ExpenseForm'

/**
 * «Nuova spesa» come pagina: la aprono la scorciatoia dell'app installata,
 * l'assistente e uno scontrino della lista. È la stessa schermata del foglio
 * aperto dal +, ferma sopra tutto e alta quanto lo spazio che la tastiera
 * lascia.
 */
export function NewExpenseScreen({ closeHref, sourceReceiptId, ...form }: {
  profiles: Tables<'profiles'>[]
  currentUserId: string
  suggestions: ExpenseSuggestion[]
  net: number | null
  closeHref: string
  redirectTo: string
  initialDraft?: Partial<ExpenseDraft>
  sourceReceiptId?: string
}) {
  return (
    <div data-full-screen className="fixed inset-x-0 bottom-[var(--keyboard-inset)] z-30 flex h-[calc(100dvh-var(--keyboard-height))] flex-col bg-background pt-[env(safe-area-inset-top)] lg:left-60">
      <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col">
        <ExpenseForm
          {...form}
          sourceReceiptId={sourceReceiptId}
          header={(action) => (
            <header className="flex shrink-0 items-center gap-1 px-2 pt-1.5">
              <Link href={closeHref} aria-label="Chiudi" className="flex size-11 shrink-0 items-center justify-center rounded-full active:bg-surface-raised"><X className="size-6" aria-hidden /></Link>
              <h1 className="min-w-0 flex-1 text-center text-title font-bold">Nuova spesa</h1>
              {action}
            </header>
          )}
          notice={sourceReceiptId && (
            <p className="mt-1 rounded-field bg-accent-muted px-3.5 py-2.5 text-sm text-accent-soft">
              Dati letti dallo scontrino: controllali e salva. La foto si allega da sola.
            </p>
          )}
        />
      </div>
    </div>
  )
}
