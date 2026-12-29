'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { KEY_NAME_MAX, generateApiKey } from '@/lib/mcp/keys'

/**
 * Crea una chiave API per un agente AI, a nome di chi è collegato. La chiave
 * in chiaro torna solo in questa risposta: sul database resta l'impronta.
 */
export async function createAgentKeyAction(
  input: { name: string; canWrite: boolean },
): Promise<{ key?: string; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Non autenticato.' }

  const name = String(input.name ?? '').trim()
  if (!name) return { error: 'Dai un nome alla chiave, es. Claude.' }
  if (name.length > KEY_NAME_MAX) return { error: `Al massimo ${KEY_NAME_MAX} caratteri.` }

  const { key, hash, hint } = generateApiKey()
  const { error } = await supabase
    .from('mcp_api_keys')
    .insert({ user_id: user.id, name, key_hash: hash, key_hint: hint, can_write: input.canWrite === true })
  if (error) return { error: 'Non riesco a creare la chiave. Riprova.' }

  revalidatePath('/impostazioni')
  return { key }
}

/** Revoca una chiave: l'agente che la usa smette di funzionare subito. */
export async function revokeAgentKeyAction(id: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Non autenticato.' }

  // La RLS lascia eliminare solo le proprie: le altre non danno errore, si contano.
  const { data, error } = await supabase.from('mcp_api_keys').delete().eq('id', id).select('id')
  if (error || !data.length) return { error: 'Non riesco a revocare la chiave. Riprova.' }

  revalidatePath('/impostazioni')
  return {}
}
