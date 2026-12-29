# Modelli di Dominio e Database

Questa pagina definisce le entità di dominio di **Casa Nostra**, i vincoli di business codificati a livello di schema SQL e le convenzioni per i tipi TypeScript.

---

## Tipi di Enumerazione (Enums)

### `expense_category`
Rappresenta le categorie per le spese del modulo condiviso → `docs/casa_nostra_schema.sql#L15-L23`:
* `affitto`: Spese d'affitto (associa per default la suddivisione `fifty_fifty`).
* `bolletta`: Utenze domestiche (luce, gas, acqua, internet).
* `spesa_alimentare`: Acquisti nei supermercati.
* `abbonamento`: Servizi ricorsivi (Netflix, Spotify, ecc.).
* `manutenzione`: Lavori in casa.
* `viaggi`: Vacanze e spostamenti condivisi.
* `altro`: Qualsiasi spesa non classificata.

### `split_rule`
Regola di suddivisione dell'importo → `docs/casa_nostra_schema.sql#L25-L30`:
* `fifty_fifty`: Ripartizione esatta 50/50.
* `sixty_forty`: Ripartizione 60/40. Il partner con il reddito maggiore paga il 60% dell'importo.
* `custom`: Suddivisione personalizzata, espressa con quota fissa a carico del partner.
* `full_other` (dal 19 ottobre 2026): l'intero importo è a carico di chi **non** ha pagato. È la spesa personale di una persona anticipata dall'altra (es. Andrea paga la farmacia di Fede): si registra com'è, pagata da chi l'ha pagata. Non c'è una colonna "a carico di": è sempre l'altra persona rispetto a `paid_by`, perché a carico di chi paga la spesa non sposterebbe il saldo. È una regola e non una cifra, quindi se si corregge l'importo la quota segue. Mai proposta di default, e un suggerimento di descrizione non la ricopia (non porta chi aveva pagato) → `docs/migrations/2026-10-19_spesa_a_carico.sql`.

### `shopping_category`
Tipo di prodotto della lista della spesa → sezione 13 dello schema: `cibo`, `bevande`, `cura_casa`, `igiene_persona`, `farmacia`, `casalinghi`, `altro`. Deliberatamente distinta da `expense_category`: là si classifica una spesa (una riga di denaro), qui un prodotto da mettere nel carrello.

### `shopping_urgency`
Quanto serve in fretta un articolo → sezione 13 dello schema: `bassa`, `media`, `alta`. **L'ordine di dichiarazione conta**: è l'ordinamento della lista (`ORDER BY urgency DESC` mette gli urgenti in cima), non serve una colonna di priorità numerica.

---

## Schema delle Entità

### 1. Profilo Utente (`profiles`)
Rappresenta uno dei due conviventi. Estende la tabella nativa `auth.users` di Supabase → `docs/casa_nostra_schema.sql#L36-L42`.
* **Vincolo di Dominio**: Lo schema prevede **esattamente due righe** in questa tabella → `docs/casa_nostra_schema.sql#L44-L45`.
* **Proprietà**:
  * `id` (`uuid`, PK): Collegato a `auth.users(id)` con eliminazione a cascata.
  * `display_name` (`text`): Nome visualizzato dell'utente (non vuoto).
  * `higher_income` (`boolean`): Identifica il partner con reddito superiore.
  * `telegram_user_id` (`bigint`, UNIQUE, nullable): Id dell'account Telegram collegato al profilo. È ciò che permette al bot di riconoscere chi scrive nel gruppo; `NULL` significa account non collegato → sezione 10 dello schema.
  * `works_from_home` (`boolean`, default `false`): Il partner che lavora da casa. Dal lunedì al venerdì la sua bottiglia delle faccende ha una tacca in più, e la sua prima faccenda del giorno è un bonus che non entra nel confronto → sezione 14 dello schema. Al massimo un profilo può averlo `true` (`profiles_only_one_works_from_home`, stesso indice parziale di `higher_income`).
  * `color` (`text`, nullable): Il colore della persona nell'app, uno dei cinque di `lib/theme.ts` (vincolo `profiles_color_known`), diverso fra i due profili (indice unico parziale `profiles_color_unique`). `NULL` = non ancora scelto: valgono menta per chi paga il 60% e lavanda per l'altra persona → `docs/migrations/2026-12-23_colore_persona.sql`.
* **Invariante**: Al massimo **un solo utente** può avere `higher_income = true` → `docs/casa_nostra_schema.sql#L50-L53`.

### 2. Spesa (`expenses`)
Rappresenta una transazione condivisa di acquisto → `docs/casa_nostra_schema.sql#L82-L101`.
* **Proprietà**:
  * `id` (`uuid`, PK): Identificativo autogenerato.
  * `amount` (`numeric(10,2)`): Importo totale in euro (CHECK > 0).
  * `description` (`text`): Descrizione (non vuota).
  * `category` (`expense_category`): Categoria spesa.
  * `split_rule` (`split_rule`): Regola di divisione.
  * `custom_other_share` (`numeric(10,2)`, Nullable): Quota a carico dell'altra persona. Obbligatoria se `split_rule` è `custom`, altrimenti deve essere nulla → `docs/casa_nostra_schema.sql#L91-L94`.
  * `paid_by` (`uuid`): Riferimento a `profiles(id)` dell'utente che ha anticipato il denaro.
  * `expense_date` (`date`): Data della spesa (default: oggi). Può essere nel futuro: una bolletta si inserisce appena se ne conosce l'importo, con la data dell'addebito. Home e storico mostrano queste **spese future** in una sezione loro (`lib/upcoming-expenses.ts`). Dal 13 novembre 2026 una spesa futura entra nel saldo solo il giorno della sua data (fuso Europe/Rome), a meno che `count_early` sia vero.
  * `count_early` (`boolean`, default `false`): «Conta subito nel saldo». Ha effetto solo sulle spese future: le fa pesare sul saldo e sul conguaglio da subito invece che dalla loro data. «Aperta» resta `settlement_id IS NULL`; «nel saldo» è aperta e non futura in attesa, e lo dice `v_expense_shares.in_balance`.
  * `settlement_id` (`uuid`, Nullable): Identificativo del conguaglio associato. Se valorizzato, la spesa è **saldata**; se nullo, la spesa è **aperta** e partecipa al saldo corrente → `docs/casa_nostra_schema.sql#L103-L104`.
* **Invarianti**:
  * `custom_other_share` deve essere positivo e minore dell'importo totale della spesa (quest'ultimo controllo è delegato a livello applicativo in `createExpense` → `app/actions/expenses.ts#L52`).

### 3. Conguaglio (`settlements`)
Rappresenta il trasferimento di denaro (bonifico) che salda un gruppo di spese aperte → `docs/casa_nostra_schema.sql#L60-L70`.
* **Proprietà**:
  * `id` (`uuid`, PK): Identificativo autogenerato.
  * `settled_at` (`timestamptz`): Timestamp dell'esecuzione (default: adesso).
  * `amount` (`numeric(10,2)`): Totale conguagliato (CHECK > 0).
  * `from_user_id` (`uuid`): Chi effettua il bonifico (deve soldi).
  * `to_user_id` (`uuid`): Chi riceve il bonifico (ha anticipato denaro).
  * `notes` (`text`, Nullable): Note del bonifico.
* **Invariante**: `from_user_id` e `to_user_id` devono essere differenti → `docs/casa_nostra_schema.sql#L69`.

### 4. Allegato Spesa (`expense_attachments`)
Associa i metadati di scontrini o ricevute PDF/immagini ad una spesa → `docs/casa_nostra_schema.sql#L124-L133`.
* **Proprietà**:
  * `id` (`uuid`, PK): Autogenerato.
  * `expense_id` (`uuid`): Spesa associata (ref `expenses(id)` ON DELETE CASCADE).
  * `storage_path` (`text`): Chiave univoca del file nel bucket storage (formato: `expense_id/UUID.estensione`) → `docs/casa_nostra_schema.sql#L121-L122`.
  * `file_name` (`text`): Nome originale del file.
  * `mime_type` (`text`): Tipo MIME (es. `image/jpeg`, `application/pdf`).
  * `size_bytes` (`bigint`): Dimensione file in byte (CHECK > 0).
  * `uploaded_by` (`uuid`): Riferimento al caricatore.

### 5. Messaggio Telegram (`telegram_messages`)
Memoria conversazionale del bot Telegram → sezione 10 dello schema. Il webhook è stateless, quindi la cronologia necessaria all'assistente per i dialoghi a più turni (es. la conferma prima di registrare una spesa) è persistita qui. Non è un'entità di dominio: è stato di supporto all'integrazione.
* **Proprietà**:
  * `id` (`bigint`, PK, identity).
  * `chat_id` (`bigint`): Chat Telegram di provenienza.
  * `update_id` (`bigint`, UNIQUE, nullable): `update_id` dell'aggiornamento in arrivo. L'unicità rende idempotenti le riconsegne di Telegram; è `NULL` sulle risposte del bot.
  * `role` (`text`): `user` oppure `model`, come i turni di Gemini.
  * `sender_name` (`text`, nullable): Nome di chi ha scritto, necessario nel gruppo per capire chi dice "io".
  * `content` (`text`): Testo del messaggio.
  * `created_at` (`timestamptz`).
* **Ritenzione**: Le righe più vecchie di 30 giorni vengono eliminate dal webhook → `lib/telegram/conversation.ts`.

### 6. Articolo della Lista della Spesa (`shopping_items`)
Una cosa che manca in casa e va comprata → sezione 13 dello schema.
* **Proprietà**:
  * `id` (`uuid`, PK).
  * `name` (`text`): Nome del prodotto (non vuoto).
  * `category` (`shopping_category`, default `altro`).
  * `quantity` (`text`, Nullable): Quantità in **testo libero** ("2 confezioni", "1 kg", "una bottiglia grande"). Al supermercato si ragiona così, non con un numero più un'unità di misura: un campo numerico costringerebbe a scegliere un'unità che spesso non esiste.
  * `urgency` (`shopping_urgency`, default `media`).
  * `note` (`text`, Nullable).
  * `bought_at` / `bought_by` / `bought_via` (Nullable): Stato dell'acquisto. `bought_via` è uno tra `app`, `assistente`, `scontrino`.
  * `receipt_check_id` (`uuid`, Nullable, `ON DELETE SET NULL`) e `receipt_line` (`text`, Nullable): Quale controllo scontrino ha spuntato l'articolo e con quale riga dello scontrino.
  * `added_by` (`uuid`), `created_at`, `updated_at`.
* **Stato aperto/comprato**: `bought_at IS NULL` => ancora da comprare; valorizzato => comprato (storico). È lo stesso pattern di `expenses.settlement_id`.
* **Invarianti**:
  * `shopping_items_bought_consistency`: o ci sono tutti e tre i dati dell'acquisto (`bought_at`, `bought_by`, `bought_via`) o nessuno. Niente stati a metà.
  * `shopping_items_receipt_consistency`: `receipt_check_id` valorizzato solo se `bought_via = 'scontrino'`.
  * `shopping_items_unique_open_name`: indice unico **parziale** su `lower(trim(name))` per i soli articoli aperti. "Latte" non può stare due volte tra le cose da comprare, ma lo storico può contenerlo quante volte serve. La Server Action traduce la violazione (`23505`) in «"Latte" è già in lista».
* **RLS come le spese, non come le faccende**: la lista è di casa, non di chi ha scritto la riga — entrambi aggiungono, spuntano ed eliminano qualsiasi articolo.

### 7. Controllo Scontrino (`shopping_receipt_checks`)
Uno scontrino letto e confrontato con la lista → sezione 13 dello schema.
* **Proprietà**:
  * `id` (`uuid`, PK).
  * `storage_path` (`text`, UNIQUE), `file_name`, `mime_type`, `size_bytes`: Il file nel bucket privato `shopping-receipts` (formato del percorso: `YYYY/MM/uuid.ext`).
  * `source` (`text`): `app` (caricato dalla lista), `telegram` (foto nel gruppo), `spesa` (allegato già presente su una spesa).
  * `store_name`, `receipt_date`, `receipt_total` (Nullable): Quello che si è riusciti a leggere dallo scontrino.
  * `lines` (`jsonb`): Righe lette (`[{"name", "quantity", "price"}]`), conservate per poter rileggere un controllo senza riaprire l'immagine.
  * `matched_count` (`int`): Quanti articoli ha spuntato.
  * `checked_by` (`uuid`), `checked_at` (`timestamptz`).
* **Sopravvive agli articoli che spunta**: gli articoli si possono eliminare, il controllo no — è il riferimento temporale di "dall'ultimo scontrino". Per lo stesso motivo il file sta in un bucket suo e non in `expense-attachments`: cancellare una spesa non deve portarsi via la prova di un controllo (quando lo scontrino arriva da una spesa, se ne salva una copia).

### 8. Faccenda fatta (`chore_entries`)
Una riga = una tacca nella bottiglia di chi ha fatto la faccenda → sezione 14 dello schema, `docs/migrations/2026-09-30_faccende.sql`. Sostituisce il vecchio modulo "Gestione casa" (catalogo, XP, kudos), eliminato con `2026-09-08_remove_gestione_casa.sql`.
* **Proprietà**:
  * `id` (`uuid`, PK).
  * `name` (`text`, 1–40 caratteri): testo libero e corto, perché sta scritto dentro la tacca. Non esiste un catalogo: i suggerimenti dell'app sono i nomi già usati.
  * `done_by` (`uuid`): chi l'ha fatta.
  * `done_on` (`date`, default `chore_today()`): il giorno nel fuso `Europe/Rome`. Retrodatabile, mai nel futuro.
  * `created_by` (`uuid`): chi l'ha segnata. Può differire da `done_by`: si può segnare per l'altro.
  * `created_at` (`timestamptz`): ordina le tacche dentro lo stesso giorno.
* **Tutte le faccende valgono uguale**: non c'è peso, area o durata. Conta solo quante.
* **Bottiglia piena = limite vero**: il trigger `trg_chore_entries_check_bottle` rifiuta la tacca oltre la capienza (5, più `chore_bonus()` per chi lavora da casa nei giorni feriali) con l'errore `chore_bottle_full`, e una data futura con `chore_future_date`. Un lock consultivo per persona e giorno serializza due inserimenti contemporanei.
* **RLS**: entrambi leggono tutto e possono inserire per chiunque (ma `created_by = auth.uid()`); si elimina solo una riga propria (`done_by` o `created_by` uguale a `auth.uid()`). Niente `UPDATE`: per correggere si elimina e si rifà.
* **Un debito c'è, ed è voluto** (al contrario del vecchio modulo): chi resta indietro se lo porta ai giorni successivi, senza limite. Il calcolo è la vista `v_chore_balance` → [05. Accesso ai Dati](05-data-access.md). Nessun legame con i soldi e nessuna notifica.

### 9. Azione delle faccende (`chore_presets`)
Un'azione da toccare nel pannello "Ho fatto una faccenda" → `docs/migrations/2026-09-30_faccende_azioni.sql`, sezione 14 dello schema. **Non esistono azioni predefinite**: il codice definisce solo i sette ambiti (`CHORE_PRESET_GROUPS` in `lib/chores/presets.ts`), e le azioni le creano i due utenti man mano.
* **Proprietà**: `id`, `name` (1–40 caratteri, come `chore_entries.name`), `group_id` (uno degli ambiti di `CHORE_PRESET_GROUPS`: `cucina`, `pulizie`, `bagno`, `bucato`, `rifiuti`, `spesa`, `manutenzione`, con un `CHECK`), `created_by`, `created_at`.
* **Solo una scorciatoia**: toccarla segna una faccenda con quel nome; `chore_entries` non ha un riferimento all'azione, quindi eliminarla non tocca le faccende già segnate.
* **Niente doppioni**: indice unico su `lower(trim(name))` (errore `23505`), tradotto dal servizio in «c'è già tra le azioni».
* **RLS di casa**, come la lista: entrambi le vedono, le aggiungono e le eliminano.

### 10. Nome tolto dai recenti (`chore_recent_dismissals`)
Un nome nascosto dalla scheda "Recenti" del pannello → `docs/migrations/2026-09-30_faccende_recenti.sql`, sezione 14 dello schema.
* **Proprietà**: `name_key` (PK, `recentKey(name)`: il nome senza spazi in più e in minuscolo), `dismissed_by`, `dismissed_at`.
* **Nasconde, non cancella**: le faccende con quel nome restano in `chore_entries`, e con loro bottiglie e arretrato. Il nome torna tra i recenti appena viene segnata una faccenda con quel nome **dopo** `dismissed_at` (`recentChoreNames` in `lib/chores/presets.ts`). Togliere di nuovo lo stesso nome aggiorna solo l'ora (upsert).
* **RLS di casa**: entrambi tolgono e rimettono.

### 11. Suggerimento all'altra persona (`chore_hints`)
Una faccenda suggerita a chi deve farla → `docs/migrations/2026-09-30_faccende_suggerimenti.sql`, sezione 14 dello schema.
* **Proprietà**: `id`, `name` (1–40), `for_user` (chi lo riceve), `from_user` (chi lo manda, `≠ for_user`), `hint_on` (default `chore_today()`), `created_at`.
* **Vale un giorno solo**: si crea solo per oggi (`chore_hint_not_today`) e l'app legge solo quelli di oggi; chi ne inserisce uno cancella quelli dei giorni prima.
* **Occupa una tacca, ma non è una faccenda**: il trigger `trg_chore_hints_check_bottle` rifiuta un suggerimento se faccende + suggerimenti di oggi riempiono già la bottiglia (`chore_bottle_full`). `v_chore_balance` non lo vede: la parità cambia solo quando viene confermato.
* **Conferma transazionale**: `accept_chore_hint(p_hint_id)` toglie il suggerimento (solo se è di `auth.uid()` e di oggi, altrimenti `chore_hint_not_found`) e inserisce la faccenda; se la bottiglia è piena il trigger di `chore_entries` fa fallire tutto e il suggerimento resta.
* **Doppioni**: indice unico su (`for_user`, `hint_on`, `lower(trim(name))`).
* **RLS**: entrambi leggono; si inserisce solo come `from_user`; lo elimina chi l'ha mandato (ritira) o chi l'ha ricevuto (scarta).

### 12. Collegamento con Fastweb Power Control (`energy_fastweb_state`)
Sessione MyFastweb e ultime letture del modulo Energia → `docs/migrations/2026-10-15_energia.sql`, sezione 15 dello schema.
* **Una riga sola** (`id = 1`, vincolo `CHECK`), creata dalla migration.
* **Sessione**: `session_enc` contiene cookie e token dei form della pagina Power Control, cifrati AES-256-GCM con una chiave derivata (scrypt) da `FASTWEB_USERNAME` e `FASTWEB_PASSWORD` → `lib/energy/crypto.ts`. Senza le credenziali non si apre; se la password cambia non si apre più e si rifà il login.
* **Login**: `login_attempt_at` è l'ultimo tentativo, riuscito o no, ed è anche il lucchetto (vedi `05-data-access.md`); `logged_in_at` l'ultimo riuscito.
* **Blocco**: dopo un captcha (6 ore) o credenziali rifiutate (1 ora) `blocked_until`, `blocked_reason` (`captcha` | `rifiutato`) e `blocked_for`, l'impronta delle credenziali per cui vale: cambiandole si riprova subito.
* **Cache**: `realtime` (`{ watts, limitKw }`) con `realtime_at`, `details` (giorni, totali dei 7 giorni e dei 7 prima, apparecchi, presa, avvisi) con `details_at`, `history` (la potenza delle ultime 6 ore, `{ points: [{ at, watts }], peakWatts }`, un punto al minuto; colonne aggiunte da `docs/migrations/2026-10-19_energia_storico.sql`) con `history_at`. Solo dati già ripuliti da `lib/energy/readings.ts`: mai i dati dell'intestatario che Fastweb manda insieme (`realtime_sin`).
* **RLS attiva senza policy** e privilegi revocati ad `anon` e `authenticated`: la legge e la scrive solo il service role.

### 13. Abbonamento (`subscriptions`)
Lo stampo di una spesa ricorrente → `docs/migrations/2026-11-05_abbonamenti.sql`, sezione 16 dello schema.
* **Spesa**: `description` (1-80 caratteri), `amount`, `category` (default `abbonamento`), `split_rule` e `custom_other_share` con lo stesso vincolo di coerenza di `expenses` (in più la quota personalizzata deve stare sotto l'importo), `paid_by` (di chi è la carta: diventa `paid_by` e `created_by` della spesa).
* **Cadenza**: `charge_day` (1-31), `interval_months` (1, 2, 3, 6, 12) e `start_month` (sempre il primo del mese). L'addebito k-esimo cade nel mese `start_month + k · interval_months`, il giorno `charge_day` o l'ultimo del mese se è più corto (il 31 a febbraio è il 28, poi si torna al 31). Le date le calcola `lib/subscriptions/schedule.ts`, testato. Nel form si sceglie il **prossimo addebito**: da quella data nascono `charge_day` e `start_month`.
* **`active`**: sospeso, niente spese né promemoria. Riattivandolo `start_month` si sposta al prossimo addebito: i mesi di pausa non si recuperano.
* **RLS**: accesso completo per i due utenti autorizzati, come le spese.

### 14. Registro degli addebiti (`subscription_charges`)
Una riga per abbonamento e data di addebito (`due_on`), creata dal primo dei due eventi.
* `reminded_at`: promemoria preso in carico; `charged_at`: spesa presa in carico; `expense_id`: la spesa creata (`ON DELETE SET NULL`: se la si elimina dallo storico l'addebito resta registrato e non viene ricreato).
* **Anticipo**: la riga può nascere anche dall'app, prima del giorno dell'addebito, con la RPC `anticipate_subscription_charge` (vedi `05-data-access.md`): `charged_at` è allora il momento dell'anticipo e la spesa ha la data scelta (oggi o `due_on`). Per il cron è un addebito già fatto.
* **Idempotenza**: `UNIQUE (subscription_id, due_on)` più un `UPDATE … WHERE charged_at IS NULL` (o `reminded_at`) come presa in carico: due esecuzioni del cron in parallelo non creano due spese (vedi `03-services.md`).
* **RLS**: solo lettura per i due utenti; lo scrive il cron con il service role. Eliminando l'abbonamento le righe se ne vanno (`CASCADE`), le spese restano.

### 15. Impostazioni degli abbonamenti (`subscription_settings`)
Riga unica (`id = 1`): `notify_hour` (0-23, default 9), l'ora Europe/Rome da cui il cron registra gli addebiti del giorno e manda i promemoria, la stessa per tutti gli abbonamenti. I due utenti la leggono e la cambiano dalla schermata.

### 16. Chiave API di un agente AI (`mcp_api_keys`)
Una riga per ogni agente collegato a `/api/mcp` → `docs/migrations/2026-12-29_mcp.sql`:
* `user_id`: la persona a nome della quale l'agente agisce (`created_by`, `added_by` delle righe che scrive).
* `name` (1-40 caratteri), `key_hint` (gli ultimi 4 caratteri): per riconoscerla nell'elenco.
* `key_hash`: impronta SHA-256, unica. **La chiave in chiaro non è salvata da nessuna parte.**
* `can_write`: default `false`, sola lettura.
* `last_used_at`: aggiornata al massimo una volta al minuto.
* **RLS**: ognuno vede, crea ed elimina solo le proprie; nessun `UPDATE` dall'app. Revocare vuol dire eliminare la riga.
