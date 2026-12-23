import { useState, useTransition } from 'react'
import { toast } from '@/lib/toast'

interface FormState {
  ok?: boolean
  error?: string
  fieldErrors?: Partial<Record<string, string>>
}

/**
 * Un modulo dentro un foglio: manda, chiude e lo dice se è andata, altrimenti
 * lascia i campi come sono. Non usa `<form action>` proprio per questo: React
 * li svuoterebbe anche dopo un errore.
 */
export function useSettingsForm(
  save: (prev: FormState, data: FormData) => Promise<FormState>,
  onDone: () => void,
  success: (data: FormData) => string,
) {
  const [state, setState] = useState<FormState>({})
  const [pending, startTransition] = useTransition()

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    startTransition(async () => {
      const next = await save(state, data).catch((): FormState => ({ error: 'Connessione interrotta. Riprova tra un momento.' }))
      setState(next)
      if (!next.ok) return
      toast.success(success(data))
      onDone()
    })
  }

  return { state, pending, onSubmit }
}
