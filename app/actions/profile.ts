'use server'

import { createClient } from '@/lib/supabase/server'
import { isAccent } from '@/lib/theme'
import { revalidatePath } from 'next/cache'

export type ProfileFormState = {
  ok?: boolean
  error?: string
  fieldErrors?: Partial<Record<string, string>>
}

export async function updateDisplayName(
  _prev: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Non autenticato.' }

  const displayName = (formData.get('display_name') as string ?? '').trim()
  if (!displayName) {
    return { fieldErrors: { display_name: 'Il nome non può essere vuoto.' } }
  }
  if (displayName.length > 60) {
    return { fieldErrors: { display_name: 'Massimo 60 caratteri.' } }
  }

  const { error } = await supabase
    .from('profiles')
    .update({ display_name: displayName })
    .eq('id', user.id)

  if (error) return { error: 'Errore durante il salvataggio. Riprova.' }

  revalidatePath('/', 'layout')
  return { ok: true }
}

/**
 * Il proprio colore. Sta sul profilo e non sul telefono perché anche l'altra
 * persona lo vede; che i due siano diversi lo garantisce un indice unico.
 */
export async function updateColor(color: string): Promise<{ error?: string }> {
  if (!isAccent(color)) return { error: 'Questo colore non c’è.' }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Non autenticato.' }

  const { error } = await supabase.from('profiles').update({ color }).eq('id', user.id)
  if (error) {
    if (error.code === '23505') return { error: 'Questo colore è già dell’altra persona.' }
    // La colonna non c'è ancora: docs/migrations/2026-12-23_colore_persona.sql.
    if (error.code === 'PGRST204' || error.code === '42703') {
      return { error: 'I colori si potranno scegliere dopo l’aggiornamento del database.' }
    }
    return { error: 'Non riesco a salvare il colore. Riprova.' }
  }

  revalidatePath('/', 'layout')
  return {}
}

export async function updatePassword(
  _prev: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !user.email) return { error: 'Non autenticato.' }

  const currentPassword = formData.get('current_password') as string ?? ''
  const newPassword = formData.get('new_password') as string ?? ''
  const confirmPassword = formData.get('confirm_password') as string ?? ''

  const fieldErrors: Record<string, string> = {}
  if (!currentPassword) fieldErrors.current_password = 'Inserisci la password attuale.'
  if (!newPassword) fieldErrors.new_password = 'Inserisci la nuova password.'
  else if (newPassword.length < 8) fieldErrors.new_password = 'Almeno 8 caratteri.'
  if (newPassword !== confirmPassword) {
    fieldErrors.confirm_password = 'Le password non coincidono.'
  }
  if (newPassword && currentPassword && newPassword === currentPassword) {
    fieldErrors.new_password = 'La nuova password deve essere diversa.'
  }
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors }

  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  })
  if (signInError) {
    return { fieldErrors: { current_password: 'Password attuale errata.' } }
  }

  const { error: updateError } = await supabase.auth.updateUser({
    password: newPassword,
  })
  if (updateError) {
    return { error: 'Errore durante il cambio password. Riprova.' }
  }

  return { ok: true }
}
