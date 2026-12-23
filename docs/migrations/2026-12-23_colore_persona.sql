-- ============================================================
-- Casa Nostra - Il colore di ognuno, salvato sul profilo
-- ------------------------------------------------------------
-- Richiesta del 23 dicembre 2026 (UI kit): ogni persona ha un
-- colore, e l'app lo usa ovunque per dire chi ha pagato e chi ha
-- fatto cosa. Lo si sceglie in Impostazioni; perche' l'altro
-- telefono lo veda non puo' stare solo sul dispositivo.
--
--   profiles.color = uno dei cinque di lib/theme.ts, o NULL
--                    (non ancora scelto: l'app usa menta per chi
--                    paga il 60%, lavanda per l'altra persona)
--
-- I due colori sono sempre diversi: lo garantisce l'indice unico.
-- L'app funziona anche prima di questa migrazione: senza colonna
-- valgono i colori di partenza e la scelta risponde con un errore.
--
-- Un colore nuovo va aggiunto insieme a lib/theme.ts e
-- app/globals.css: lo verifica tests/theme.test.mjs.
-- ============================================================

BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN color text
  CONSTRAINT profiles_color_known
  CHECK (color IN ('menta', 'lavanda', 'oceano', 'lampone', 'ambra'));

COMMENT ON COLUMN public.profiles.color IS
  'Colore della persona nell''app (elenco in lib/theme.ts). NULL = non ancora scelto. Diverso tra i due profili.';

CREATE UNIQUE INDEX profiles_color_unique
  ON public.profiles (color)
  WHERE color IS NOT NULL;

-- I colori di partenza, gli stessi che l'app usa senza scelta.
UPDATE public.profiles
SET color = CASE WHEN higher_income THEN 'menta' ELSE 'lavanda' END;

COMMIT;
