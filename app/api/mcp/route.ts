import { createMcpHandler } from '@modelcontextprotocol/server'
import { authenticateAgent, type AgentIdentity } from '@/lib/mcp/auth'
import { buildMcpServer } from '@/lib/mcp/server'
import { createServiceClient } from '@/lib/supabase/service'

export const runtime = 'nodejs'
export const maxDuration = 60

const NO_STORE = { 'Cache-Control': 'no-store' }

/**
 * Il server MCP di Casa Nostra: ci si collegano gli agenti AI, con una API key
 * creata in Impostazioni › Agenti AI e mandata come `Authorization: Bearer`.
 *
 * Senza stato: ogni richiesta costruisce il suo server, che è quello che serve
 * su Vercel. L'handler dell'SDK parla sia la revisione 2026-07-28 del
 * protocollo sia quella dei client 2025 (Streamable HTTP).
 *
 * Non c'è una sessione, quindi `proxy.ts` lascia passare la rotta e la chiave
 * si controlla qui, prima di qualsiasi altra cosa: solo dopo i tool ricevono
 * il client service role.
 */
async function handle(request: Request): Promise<Response> {
  let agent: AgentIdentity | null
  try {
    agent = await authenticateAgent(request, createServiceClient)
  } catch (error) {
    // Service key mancante, migrazione non eseguita, database irraggiungibile.
    console.error('[mcp] verifica della chiave non riuscita:', error)
    return Response.json({ error: 'Servizio non disponibile.' }, { status: 503, headers: NO_STORE })
  }
  if (!agent) {
    return Response.json(
      { error: 'API key mancante o non valida.' },
      { status: 401, headers: { ...NO_STORE, 'WWW-Authenticate': 'Bearer realm="casa-nostra"' } },
    )
  }

  const identity = agent
  const handler = createMcpHandler(() => buildMcpServer(createServiceClient(), identity), {
    // I tool non cambiano mentre si è collegati: niente stream aperti ad
    // aspettare, che su Vercel terrebbero occupata una funzione.
    maxSubscriptions: 0,
    onerror: (error) => console.error('[mcp]', error.message),
  })
  return handler.fetch(request)
}

export { handle as GET, handle as POST, handle as DELETE }
