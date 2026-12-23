'use client'

import { updatePassword } from '@/app/actions/profile'
import { Button } from '@/components/ui/Button'
import { PasswordInput } from '@/components/ui/PasswordInput'
import { useSettingsForm } from './useSettingsForm'

export function PasswordForm({ onDone }: { onDone: () => void }) {
  const { state, pending, onSubmit } = useSettingsForm(updatePassword, onDone, () => 'Password aggiornata')

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 px-4 pt-1">
      <PasswordInput label="Password attuale" name="current_password" autoComplete="current-password"
        required disabled={pending} error={state.fieldErrors?.current_password} />
      <PasswordInput label="Nuova password" name="new_password" autoComplete="new-password"
        required disabled={pending} error={state.fieldErrors?.new_password} />
      <PasswordInput label="Ripeti la nuova password" name="confirm_password" autoComplete="new-password"
        required disabled={pending} error={state.fieldErrors?.confirm_password} />
      {state.error && <p role="alert" className="px-1 text-sm font-semibold text-destructive">{state.error}</p>}
      <Button type="submit" size="lg" loading={pending} className="w-full">Cambia password</Button>
    </form>
  )
}
