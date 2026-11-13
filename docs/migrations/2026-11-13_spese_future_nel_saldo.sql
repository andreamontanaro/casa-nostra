-- ============================================================
-- Casa Nostra - Spese future fuori dal saldo fino alla loro data
-- ------------------------------------------------------------
-- Richiesta del 13 novembre 2026: una spesa datata dopo oggi (di
-- solito una bolletta inserita appena arriva l'importo, con la data
-- dell'addebito) non pesa sul saldo finche' non arriva il suo giorno.
-- Una spunta sulla spesa, count_early, la fa contare subito.
--
--   count_early = false (default) -> entra nel saldo il giorno di
--                                     expense_date (fuso Europe/Rome)
--   count_early = true            -> conta subito, come prima
--
-- Per le spese datate oggi o prima la colonna non cambia niente.
--
-- "Nel saldo" diventa:
--   settlement_id IS NULL AND (count_early OR expense_date <= oggi)
-- e lo dice una colonna sola, v_expense_shares.in_balance: la usano
-- v_user_open_balance e l'app. register_settlement chiude solo le
-- spese nel saldo: una futura in attesa resta aperta e arriva nel
-- conguaglio successivo alla sua data.
--
-- Le spese future gia' inserite prendono il default: escono dal saldo
-- finche' non arriva la loro data. Chi vuole che una conti subito la
-- spunta dalla sezione «Spese future».
--
-- Da eseguire nell'editor SQL di Supabase PRIMA di pubblicare il
-- codice che la usa. Replicata nelle sezioni 4, 6 e 8 di
-- docs/casa_nostra_schema.sql.
-- ============================================================

ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS count_early boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.expenses.count_early IS
  'Solo per le spese future: true = conta subito nel saldo, false = entra nel saldo il giorno di expense_date (Europe/Rome).';


-- in_balance in fondo: CREATE OR REPLACE VIEW puo' solo aggiungere colonne.
CREATE OR REPLACE VIEW public.v_expense_shares AS
SELECT
  e.id            AS expense_id,
  e.amount        AS expense_amount,
  e.paid_by,
  e.settlement_id,
  e.expense_date,
  p.id            AS user_id,
  CASE
    WHEN e.split_rule = 'fifty_fifty' THEN e.amount * 0.5
    WHEN e.split_rule = 'sixty_forty' AND p.higher_income THEN e.amount * 0.6
    WHEN e.split_rule = 'sixty_forty' AND NOT p.higher_income THEN e.amount * 0.4
    WHEN e.split_rule = 'custom' AND p.id <> e.paid_by        THEN e.custom_other_share
    WHEN e.split_rule = 'custom' AND p.id  = e.paid_by        THEN e.amount - e.custom_other_share
    WHEN e.split_rule = 'full_other' AND p.id <> e.paid_by    THEN e.amount
    WHEN e.split_rule = 'full_other' AND p.id  = e.paid_by    THEN 0
  END::numeric(10,2) AS user_share,
  (e.settlement_id IS NULL
    AND (e.count_early OR e.expense_date <= (now() AT TIME ZONE 'Europe/Rome')::date)) AS in_balance
FROM public.expenses e
CROSS JOIN public.profiles p;

COMMENT ON VIEW public.v_expense_shares IS
  'Quota dovuta da ciascun utente per ciascuna spesa, in base alla regola di divisione. in_balance: la spesa pesa sul saldo corrente (aperta, e non futura in attesa della sua data).';


CREATE OR REPLACE VIEW public.v_user_open_balance AS
WITH shares AS (
  SELECT
    s.user_id,
    SUM(CASE WHEN s.paid_by = s.user_id THEN s.expense_amount ELSE 0 END) AS total_anticipated,
    SUM(s.user_share) AS total_owed
  FROM public.v_expense_shares s
  WHERE s.in_balance
  GROUP BY s.user_id
)
SELECT
  p.id           AS user_id,
  p.display_name,
  p.higher_income,
  COALESCE(s.total_anticipated, 0)::numeric(10,2)           AS total_anticipated,
  COALESCE(s.total_owed,         0)::numeric(10,2)          AS total_owed,
  (COALESCE(s.total_anticipated, 0) - COALESCE(s.total_owed, 0))::numeric(10,2) AS net_position
FROM public.profiles p
LEFT JOIN shares s ON s.user_id = p.id;

COMMENT ON VIEW public.v_user_open_balance IS
  'Saldo corrente per utente sulle spese nel saldo (v_expense_shares.in_balance): aperte, e non future in attesa della loro data. net_position e'' la differenza tra anticipato e dovuto.';


CREATE OR REPLACE FUNCTION public.register_settlement(
  p_notes text DEFAULT NULL,
  p_expense_ids uuid[] DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id        uuid := auth.uid();
  v_other_user_id  uuid;
  v_net            numeric(10,2);
  v_from           uuid;
  v_to             uuid;
  v_settlement_id  uuid;
  v_open_count     int;
  -- Stesso giorno di v_expense_shares.in_balance: now() e' l'inizio della
  -- transazione, quindi saldo letto e spese chiuse non possono divergere.
  v_today          date := (now() AT TIME ZONE 'Europe/Rome')::date;
BEGIN
  IF NOT public.is_authorized_user() THEN
    RAISE EXCEPTION 'Utente non autorizzato';
  END IF;

  SELECT id INTO v_other_user_id
  FROM public.profiles
  WHERE id <> v_user_id
  LIMIT 1;

  IF v_other_user_id IS NULL THEN
    RAISE EXCEPTION 'Secondo profilo non trovato';
  END IF;

  IF p_expense_ids IS NOT NULL THEN
    IF array_length(p_expense_ids, 1) IS NULL THEN
      RAISE EXCEPTION 'Selezione vuota';
    END IF;

    SELECT count(*) INTO v_open_count
    FROM public.expenses
    WHERE id = ANY(p_expense_ids)
      AND settlement_id IS NULL
      AND (count_early OR expense_date <= v_today);

    IF v_open_count <> array_length(p_expense_ids, 1) THEN
      RAISE EXCEPTION 'Alcune spese selezionate non sono piu'' nel saldo';
    END IF;

    SELECT COALESCE(SUM(CASE WHEN s.paid_by = v_user_id THEN s.expense_amount ELSE 0 END), 0)
         - COALESCE(SUM(s.user_share), 0)
    INTO v_net
    FROM public.v_expense_shares s
    WHERE s.expense_id = ANY(p_expense_ids)
      AND s.user_id = v_user_id;
  ELSE
    SELECT net_position INTO v_net
    FROM public.v_user_open_balance
    WHERE user_id = v_user_id;
  END IF;

  IF v_net IS NULL OR v_net = 0 THEN
    RAISE EXCEPTION 'Nessun saldo da conguagliare';
  END IF;

  -- Direzione del bonifico.
  IF v_net > 0 THEN
    v_from := v_other_user_id;
    v_to   := v_user_id;
  ELSE
    v_from := v_user_id;
    v_to   := v_other_user_id;
  END IF;

  INSERT INTO public.settlements (amount, from_user_id, to_user_id, notes, created_by)
  VALUES (abs(v_net), v_from, v_to, p_notes, v_user_id)
  RETURNING id INTO v_settlement_id;

  IF p_expense_ids IS NOT NULL THEN
    UPDATE public.expenses
    SET settlement_id = v_settlement_id
    WHERE id = ANY(p_expense_ids)
      AND settlement_id IS NULL;
  ELSE
    -- Le future in attesa della loro data restano aperte.
    UPDATE public.expenses
    SET settlement_id = v_settlement_id
    WHERE settlement_id IS NULL
      AND (count_early OR expense_date <= v_today);
  END IF;

  RETURN v_settlement_id;
END;
$$;

REVOKE ALL ON FUNCTION public.register_settlement(text, uuid[]) FROM public;
GRANT EXECUTE ON FUNCTION public.register_settlement(text, uuid[]) TO authenticated;
