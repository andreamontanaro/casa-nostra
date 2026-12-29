-- ============================================================
-- Casa Nostra - Saldo e quote leggibili solo dopo l'accesso
-- ------------------------------------------------------------
-- Trovato il 29 dicembre 2026 con il controllo di sicurezza di
-- Supabase: v_expense_shares e v_user_open_balance giravano con i
-- permessi di chi le ha create, quindi ignoravano la RLS delle
-- tabelle, e il ruolo anon poteva leggerle. Con la chiave pubblica,
-- che sta nel codice inviato al browser, si vedevano saldo, nomi,
-- importi e quote senza login.
--
-- Con security_invoker valgono le regole di chi legge, come gia'
-- per le viste di lista e faccende. ATTENZIONE: chi riscrive una
-- di queste viste con CREATE OR REPLACE deve ripetere
-- WITH (security_invoker = on), altrimenti l'opzione si perde.
-- ============================================================

ALTER VIEW public.v_expense_shares SET (security_invoker = on);
ALTER VIEW public.v_user_open_balance SET (security_invoker = on);
REVOKE SELECT ON public.v_expense_shares, public.v_user_open_balance FROM anon;
