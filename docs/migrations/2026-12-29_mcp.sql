-- ============================================================
-- Casa Nostra - Chiavi API per gli agenti AI (server MCP)
-- ------------------------------------------------------------
-- Richiesta del 29 dicembre 2026: collegare agenti AI all'app
-- con il protocollo MCP (/api/mcp), autenticati con una API key
-- nell'header Authorization: Bearer.
--
-- Ogni chiave e' di una persona: l'agente agisce a suo nome. Qui
-- sta solo l'impronta SHA-256: la chiave in chiaro si vede una
-- volta, quando la si crea in Impostazioni. Revocare = eliminare
-- la riga.
--
-- Da eseguire nell'editor SQL di Supabase PRIMA di pubblicare il
-- codice (senza tabella l'app funziona, ma la voce in Impostazioni
-- non compare e /api/mcp risponde 503). Replicata nella sezione 17
-- di docs/casa_nostra_schema.sql.
-- ============================================================

BEGIN;

CREATE TABLE public.mcp_api_keys (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name         text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 40),
  key_hash     text NOT NULL UNIQUE CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  key_hint     text NOT NULL CHECK (length(key_hint) <= 12),
  can_write    boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);

COMMENT ON TABLE public.mcp_api_keys IS
  'Chiavi API degli agenti AI collegati a /api/mcp. Solo l''impronta SHA-256, mai la chiave in chiaro.';
COMMENT ON COLUMN public.mcp_api_keys.user_id IS
  'La persona per conto della quale l''agente agisce.';
COMMENT ON COLUMN public.mcp_api_keys.key_hint IS
  'Gli ultimi caratteri della chiave, per riconoscerla nell''elenco.';
COMMENT ON COLUMN public.mcp_api_keys.can_write IS
  'false = sola lettura: i tool che scrivono non vengono nemmeno elencati.';

CREATE INDEX idx_mcp_api_keys_user ON public.mcp_api_keys (user_id);

-- Ognuno vede, crea e revoca solo le proprie. Nessuna policy di
-- UPDATE: last_used_at lo scrive /api/mcp con il service role.
ALTER TABLE public.mcp_api_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "mcp_api_keys_select_own"
  ON public.mcp_api_keys FOR SELECT
  TO authenticated
  USING (public.is_authorized_user() AND user_id = auth.uid());

CREATE POLICY "mcp_api_keys_insert_own"
  ON public.mcp_api_keys FOR INSERT
  TO authenticated
  WITH CHECK (public.is_authorized_user() AND user_id = auth.uid());

CREATE POLICY "mcp_api_keys_delete_own"
  ON public.mcp_api_keys FOR DELETE
  TO authenticated
  USING (public.is_authorized_user() AND user_id = auth.uid());

REVOKE ALL ON public.mcp_api_keys FROM anon;
GRANT SELECT, INSERT, DELETE ON public.mcp_api_keys TO authenticated;
GRANT ALL ON public.mcp_api_keys TO service_role;

COMMIT;
