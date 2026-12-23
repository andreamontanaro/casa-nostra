'use client'

import { updateDisplayName } from '@/app/actions/profile'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useSettingsForm } from './useSettingsForm'

export function ProfileForm({ currentDisplayName, onDone }: { currentDisplayName: string; onDone: () => void }) {
  const { state, pending, onSubmit } = useSettingsForm(updateDisplayName, onDone, () => 'Nome aggiornato')

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 px-4 pt-1">
      <Input label="Come ti vede l’altra persona" name="display_name" defaultValue={currentDisplayName} maxLength={60}
        autoComplete="given-name" enterKeyHint="done" required disabled={pending} error={state.fieldErrors?.display_name} />
      {state.error && <p role="alert" className="px-1 text-sm font-semibold text-destructive">{state.error}</p>}
      <Button type="submit" size="lg" loading={pending} className="w-full">Salva</Button>
    </form>
  )
}
