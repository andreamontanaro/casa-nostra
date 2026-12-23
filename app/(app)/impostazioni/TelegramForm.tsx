'use client'

import { linkTelegramAccount } from '@/app/actions/telegram'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useSettingsForm } from './useSettingsForm'

interface Props {
  /** Id Telegram già collegato al profilo, se presente. */
  currentTelegramId: number | null
  /** L'app ha bot token e chat id configurati sul server. */
  configured: boolean
  onDone: () => void
}

export function TelegramForm({ currentTelegramId, configured, onDone }: Props) {
  const { state, pending, onSubmit } = useSettingsForm(linkTelegramAccount, onDone,
    (data) => data.get('telegram_user_id') ? 'Telegram collegato' : 'Telegram scollegato')

  if (!configured) {
    return <p className="px-5 pt-1 pb-2 text-row text-muted">Le notifiche su Telegram non sono ancora attive. Le spese e la lista funzionano comunque.</p>
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 px-4 pt-1">
      <p className="px-1 text-sm text-muted">
        {currentTelegramId
          ? 'Il tuo account è collegato: quando scrivi all’assistente nel gruppo, sa chi sei. Per scollegarlo, svuota il campo e salva.'
          : <>Scrivi <code className="rounded bg-surface-raised px-1 py-0.5 text-foreground">/id</code> nel gruppo Telegram: il bot risponde con il tuo id. Incollalo qui, così ti riconosce quando scrivi all’assistente.</>}
      </p>
      <Input label="Id Telegram" name="telegram_user_id" inputMode="numeric" autoComplete="off" placeholder="123456789"
        defaultValue={currentTelegramId ?? ''} disabled={pending} error={state.fieldErrors?.telegram_user_id} />
      {state.error && <p role="alert" className="px-1 text-sm font-semibold text-destructive">{state.error}</p>}
      <Button type="submit" size="lg" loading={pending} className="w-full">Salva</Button>
    </form>
  )
}
