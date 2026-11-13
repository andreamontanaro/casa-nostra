'use client'

import { useOptimistic, useTransition } from 'react'
import { setExpenseCountEarly } from '@/app/actions/expenses'
import { Checkbox } from '@/components/ui/Checkbox'
import { formatDate } from '@/lib/fmt'
import { toast } from '@/lib/toast'

/**
 * La spunta «Conta subito nel saldo» sotto una spesa futura aperta, nella
 * sezione «Spese future» di home e storico. Senza spunta la spesa entra nel
 * saldo il giorno della sua data (`v_expense_shares.in_balance`). Il tocco
 * cambia subito la spunta; il saldo si aggiorna con la risposta della Server
 * Action, e se il salvataggio non riesce la spunta torna com'era.
 */
export function CountEarlyToggle({ expenseId, expenseDate, countEarly }: {
  expenseId: string
  expenseDate: string
  countEarly: boolean
}) {
  const [checked, setChecked] = useOptimistic(countEarly)
  const [pending, startTransition] = useTransition()
  const hintId = `count-early-${expenseId}`

  function toggle(next: boolean) {
    startTransition(async () => {
      setChecked(next)
      const result = await setExpenseCountEarly(expenseId, next)
      if ('error' in result) toast.error(result.error)
      else toast.success(next ? 'La spesa conta già nel saldo.' : `La spesa entra nel saldo il ${formatDate(expenseDate)}.`)
    })
  }

  return (
    // pl-1: il quadratino (22 px dentro un tocco da 44) si allinea all'icona
    // della riga sopra.
    <label className="flex min-h-11 cursor-pointer items-center gap-2 pr-4 pb-2 pl-1 text-xs">
      <Checkbox
        checked={checked}
        disabled={pending}
        aria-describedby={hintId}
        onChange={(event) => toggle(event.target.checked)}
      />
      <span className="min-w-0">
        <span className="font-semibold text-foreground">Conta subito nel saldo</span>
        <span id={hintId} className="block text-muted">
          {checked ? 'Pesa già su chi deve a chi.' : `Altrimenti entra nel saldo il ${formatDate(expenseDate)}.`}
        </span>
      </span>
    </label>
  )
}
