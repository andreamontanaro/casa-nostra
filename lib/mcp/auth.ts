import type { ServiceClient } from '@/lib/supabase/service'
import { hashApiKey, readBearerKey } from './keys'

/** Chi c'è dietro una chiave valida: la persona a nome della quale l'agente agisce. */
export interface AgentIdentity {
  keyId: string
  userId: string
  canWrite: boolean
}

/** `last_used_at` si aggiorna al massimo una volta al minuto: serve a capire se una chiave è ancora in uso. */
const LAST_USED_GAP_MS = 60_000

/**
 * Riconosce l'agente dall'header Authorization. `null` se la chiave manca, è
 * sbagliata o revocata; solleva se il database non risponde, così un guasto
 * non sembra una chiave non valida.
 */
export async function authenticateAgent(request: Request, db: () => ServiceClient): Promise<AgentIdentity | null> {
  const key = readBearerKey(request.headers.get('authorization'))
  if (!key) return null

  const { data, error } = await db()
    .from('mcp_api_keys')
    .select('id, user_id, can_write, last_used_at')
    .eq('key_hash', hashApiKey(key))
    .maybeSingle()
  if (error) throw error
  if (!data) return null

  if (!data.last_used_at || Date.now() - Date.parse(data.last_used_at) > LAST_USED_GAP_MS) {
    const { error: touchError } = await db()
      .from('mcp_api_keys')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', data.id)
    if (touchError) console.error('[mcp] ultimo uso non salvato:', touchError.message)
  }

  return { keyId: data.id, userId: data.user_id, canWrite: data.can_write }
}
