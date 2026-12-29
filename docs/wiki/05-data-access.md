# Accesso ai Dati e Logica di Database

Questa pagina documenta la strategia di accesso ai dati, l'integrazione con il client Supabase, le query dell'applicazione e la logica di calcolo del saldo basata su viste SQL.

---

## Integrazione del Client Supabase

Il progetto utilizza il pacchetto `@supabase/ssr` per gestire l'autenticazione basata su sessione e cookie. Sono implementati due client distinti a seconda del contesto di esecuzione:

### 1. Client Browser (`browser.ts`)
Utilizzato nei Client Component per operazioni interattive che avvengono sul browser (es. caricamento dei file di scontrini) → `lib/supabase/browser.ts`:
* Inizializza il client con `createBrowserClient` usando le variabili d'ambiente pubbliche `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

### 2. Client Server (`server.ts`)
Utilizzato nei Server Component, nelle Server Actions e nelle API Route Handlers → `lib/supabase/server.ts`:
* Inizializza il client con `createServerClient` e acquisisce i cookie tramite `cookies()` di Next.js.
* **Refresh dei Cookie**: La logica di scrittura dei cookie (`setAll`) è avvolta in un blocco `try-catch` → `lib/supabase/server.ts#L17-L24`. Se il client viene invocato durante il rendering di un Server Component (fase in cui Next.js vieta la scrittura degli header), l'errore viene ignorato. Il refresh effettivo dei cookie di sessione è delegato a monte al middleware `proxy.ts`.

### 3. Client Service Role (`service.ts`)
Utilizzato **esclusivamente** dal webhook Telegram, dal modulo Energia, dal server MCP (`/api/mcp`, dopo il controllo della API key) e dal cron degli abbonamenti (`/api/cron/abbonamenti`, dopo il controllo di `CRON_SECRET`: crea le spese senza una sessione) → `lib/supabase/service.ts`:
* Inizializza il client con `SUPABASE_SERVICE_ROLE_KEY` e senza persistenza di sessione: gli update di Telegram arrivano senza cookie, quindi non esiste una sessione da cui derivare i permessi.
* Questa chiave **bypassa RLS**: l'autorizzazione, in quel percorso, la fa il webhook verificando il secret dell'update e il collegamento `profiles.telegram_user_id`.
* Le funzioni di `lib/queries.ts` accettano un parametro opzionale `db` proprio per essere riusate con questo client (omesso, usano il client di sessione con RLS attiva).
* Il modulo Energia lo usa per un'altra ragione: `energy_fastweb_state` contiene la sessione MyFastweb (cifrata) e non ha policy RLS, così nessun utente la legge dal browser con la chiave anon. Lo creano solo `app/api/energia/route.ts` e `app/(app)/energia/page.tsx`, **dopo** aver verificato la sessione di Casa Nostra con `getCurrentUser()`.

### 4. Energia: una riga, un lucchetto (`lib/energy/service.ts`)
* **Cache**: `getEnergySnapshot` legge la riga; se `realtime_at` ha meno di 10 s, `history_at` meno di un minuto e `details_at` meno di 30 minuti risponde da lì, senza chiamare Fastweb. Altrimenti chiede sempre prima la potenza (che rinnova token e login se serve), poi la serie e i dettagli che sono scaduti. La serie si chiede con `refresh: false`: se non arriva non si ricarica la pagina né si rifà login, resta quella salvata. `getCachedEnergySnapshot` (primo disegno della pagina) non chiama mai Fastweb.
* **Sessione**: cookie e token dei form si riusano finché Fastweb risponde. Se una risposta non è JSON (redirect al login o a `contenuti-riservati/`) si ricarica la pagina Power Control per i token; se anche quella rimanda altrove si rifà il login. Al massimo un rinnovo per richiesta.
* **Lucchetto del login**: un `UPDATE` condizionale, `login_attempt_at = now()` solo se `login_attempt_at` è nullo o più vecchio di 5 minuti. Passa a una richiesta sola: le altre, se nel frattempo è comparsa una sessione nuova, la adottano; altrimenti rispondono con l'ultima lettura e `retryAt`. È anche il limite di un login ogni 5 minuti.
* **Blocco**: un captcha o un rifiuto scrivono `blocked_until` e l'impronta delle credenziali; finché vale, `/api/energia` risponde dalla riga senza chiamare Fastweb.

---

## Query Core dell'Applicazione

Tutte le operazioni di lettura dati sono isolate in file di query dedicati:

### Modulo Spese Condivise (`queries.ts`)
* `getOpenBalance()` → `lib/queries.ts`: Interroga la vista `v_user_open_balance` per ottenere il saldo netto corrente di ciascun utente.
* `getPeople()` → `lib/queries.ts`: Chi guarda, i due profili e il colore di ognuno (`personColors`), per l'intestazione e per vestire l'app. Il layout la passa come promise non attesa (`components/People.tsx`) e non solleva mai. `getProfiles()` legge tutte le colonne: finché `profiles.color` non esiste sul database restano i colori di partenza.
* `getRecentExpenses(today, limit)`, `getUpcomingExpenses(today)` & `getAllExpenses()` → `lib/queries.ts`: Recuperano le spese eseguendo un join esplicito sulla chiave esterna (`profiles!expenses_paid_by_fkey(display_name)`) per ricavare il nome visualizzato del pagatore. Le prime due servono alla home e dividono sulla data, con `today` nel fuso della casa (`todayISO()`): `getRecentExpenses` legge le ultime fino a oggi compreso, `getUpcomingExpenses` tutte quelle datate dopo, dalla più vicina — così una bolletta inserita in anticipo non toglie posto alle spese già avvenute. Lo storico ha già tutte le spese e le divide con la funzione pura `splitUpcoming` (`lib/upcoming-expenses.ts`, verificata in `tests/upcoming-expenses.test.mjs`).
* `getExpenseAttachments(expenseId)` → `lib/queries.ts#L62`: Recupera le righe degli allegati dal DB. Per ogni allegato, genera un URL firmato temporaneo (della durata di 1 ora) chiamando `supabase.storage.createSignedUrls()` sul bucket, consentendo la visualizzazione dei file privati sia nella UI che all'assistente IA.
* `getOpenExpensesWithShares()` + `withContribution(open, userId)` → `lib/queries.ts`: la prima legge le spese aperte e le quote di **entrambi** da `v_expense_shares`, senza dipendere dall'utente, così parte nello stesso `Promise.all` di `getCurrentUser()` invece di aspettarlo; la seconda, pura, calcola il contributo netto individuale ($Anticipato - Quota$) in centesimi per l'utente corrente. Usate da home (la barra del conto e l'effetto sul saldo delle ultime spese), `/saldo` e conguaglio.
* `getOpenShares()` → `lib/queries.ts` + `contributionsById(expenses, shares, userId)` → `lib/spending.ts`: lo storico ha già tutte le spese da `getAllExpenses()`, quindi legge solo le quote delle aperte e ne ricava l'effetto sul saldo di chi guarda, per id. Stessa differenza in centesimi di `withContribution` (`expenseContribution` in `lib/spending.ts`, coperta da test); le saldate restano fuori, e una spesa senza quota (arrivata fra le due letture) resta senza effetto fino al prossimo aggiornamento invece di far fallire la pagina.
* `getExpenseById(id)` → `lib/queries.ts`: la spesa del dettaglio, con i join su chi l'ha pagata (`expenses_paid_by_fkey`), chi l'ha inserita (`expenses_created_by_fkey`) e, se saldata, il conguaglio che l'ha chiusa (`expenses_settlement_id_fkey`, con i nomi di chi ha versato e di chi ha ricevuto).
* `getAllSettlements()` → `lib/queries.ts`: tutti i conguagli con i nomi dei due, dal più recente. Li usano le statistiche e lo storico, che li mette fra le spese (`SettlementWithNames`).
* `getExpenseIdsWithAttachments()` → `lib/queries.ts`: Restituisce l'insieme degli id di spesa che hanno almeno un allegato; l'assistente lo usa per marcare le spese con 📎scontrino nel contesto.
* `getFrequentDescriptions(limit)` → `lib/queries.ts`: Recupera le ultime 200 descrizioni inserite ed effettua un conteggio delle frequenze in memoria sul server. Ogni suggerimento (`ExpenseSuggestion`) porta con sé categoria e divisione del suo utilizzo più recente: un tap nel form compila tutti e tre i campi. Evita l'esposizione di funzioni RPC aggiuntive.
* `getDataVersion()` → `lib/queries.ts`: impronta dei dati condivisi (numero di righe e ultima modifica di spese, allegati, articoli della lista, controlli scontrino, profili, faccende, suggerimenti delle faccende). Cambia a ogni inserimento, modifica o eliminazione — un conguaglio tocca `updated_at` delle spese che chiude. La espone `/api/sync` per `SharedDataRefresh`.

### Modulo Lista della Spesa (`queries.ts`)
* `getOpenShoppingItems(db?)` → `lib/queries.ts`: Gli articoli ancora da comprare, ordinati per `urgency` decrescente e poi per anzianità. L'ordinamento è quello dell'enum (`bassa < media < alta`): non esiste una colonna di priorità.
* `getBoughtShoppingItems(limit, db?)` → `lib/queries.ts`: Lo storico dei comprati, il più recente in cima.
* `getLastReceiptCheck(db?)` / `getMissingSinceLastCheck(db?)` → `lib/queries.ts`: Leggono le due viste del controllo scontrino (sotto). Nessun ordinamento o filtro temporale ricostruito lato client.

> Il `select` con i due join su `profiles` (`added_by_profile`, `bought_by_profile`) è una **stringa letterale** e non una concatenazione: `@supabase/supabase-js` inferisce il tipo del risultato dal literal, e concatenare due pezzi lo degrada a `string` facendo collassare il tipo su `GenericStringError[]`.

### Modulo Faccende Domestiche (`queries.ts`)
* `getChoreBalance(db?)` → `lib/queries.ts`: Le due righe di `v_chore_balance`, con i `null` della vista risolti in un `ChoreBalance` (`lib/chores/bottle.ts`). È tutto quello che serve al messaggio sotto le bottiglie: l'app non somma faccende a mano.
* `getChoreEntriesSince(day, db?)` → `lib/queries.ts`: Le faccende da un giorno in poi, dal giorno più recente e, dentro lo stesso giorno, nell'ordine in cui sono state segnate — che è l'ordine in cui riempiono le tacche. La pagina chiede gli ultimi 7 giorni.
* `getRecentChoreNames(limit)` → `lib/queries.ts`: I nomi delle ultime faccende segnate (tra le ultime 200), dal più recente, meno quelli tolti a mano (`chore_recent_dismissals`), per la scheda "🕘 Recenti" del pannello "Ho fatto una faccenda". Il calcolo è la funzione pura `recentChoreNames` (`lib/chores/presets.ts`), verificata in `tests/chores.test.mjs`.
* `getChoreHints(day)` → `lib/queries.ts`: I suggerimenti di un giorno (la pagina passa oggi), nell'ordine di arrivo: è l'ordine in cui occupano le tacche libere (`bottleNotches` in `lib/chores/bottle.ts`; quelli che non ci stanno più li restituisce `overflowHints`).
* `getCustomChorePresets()` → `lib/queries.ts`: Le azioni (`chore_presets`), che il pannello mostra nel loro ambito. Sono le sole: non ce ne sono di predefinite.

---

## Calcolo del Saldo tramite Viste SQL

La logica di ripartizione e di calcolo del saldo non viene eseguita a livello applicativo, ma è centralizzata sul database Postgres tramite due viste SQL:

```mermaid
graph TD
    expenses[Tabella expenses] -->|CROSS JOIN| profiles[Tabella profiles]
    profiles --> v_expense_shares[Vista v_expense_shares]
    expenses --> v_expense_shares
    v_expense_shares -->|Aggregazione open expenses| v_user_open_balance[Vista v_user_open_balance]
```

**Permessi**: tutte le viste hanno `security_invoker = on`, quindi vale la RLS di chi legge (per saldo e quote dal 29 dicembre 2026: prima si leggevano senza login). Chi riscrive una vista con `CREATE OR REPLACE` deve ripetere l'opzione; lo controlla `tests/schema-security.test.mjs`.

### 1. Vista quote spese (`v_expense_shares`)
Calcola la quota spettante a ciascun utente per ogni singola spesa inserita, applicando le regole di business del dominio → `docs/casa_nostra_schema.sql#L168-L184`:
* **Regola 50/50 (`fifty_fifty`)**: La quota utente è pari al 50% dell'importo spesa.
* **Regola 60/40 (`sixty_forty`)**: Il partner con `higher_income = true` riceve una quota del 60%; l'altro del 40%.
* **Regola Personalizzata (`custom`)**: L'utente che non ha pagato riceve in addebito il valore presente in `custom_other_share`; l'utente che ha pagato riceve in addebito la differenza ($Importo - custom\_other\_share$).
* **Regola A carico dell'altra persona (`full_other`)**: L'utente che non ha pagato riceve in addebito l'intero importo; l'utente che ha pagato riceve 0. Nel saldo, chi ha pagato risulta in credito dell'intero importo.

### 2. Vista saldi correnti (`v_user_open_balance`)
Calcola la posizione netta di ciascun utente sommando i dati della vista quote limitatamente alle spese **nel saldo** (`in_balance`: `settlement_id IS NULL` e, se la spesa è futura, `count_early`; dal 13 novembre 2026) → `docs/casa_nostra_schema.sql`, sezione 6. La colonna `in_balance` di `v_expense_shares` è l'unica definizione: la usano questa vista, `register_settlement`, `getOpenExpensesWithShares` e `getOpenShares` (che quindi non restituiscono le spese future in attesa). Le colonne:
* **Anticipato (`total_anticipated`)**: Somma degli importi delle spese pagate dall'utente.
* **Dovuto (`total_owed`)**: Somma delle quote di spesa a carico dell'utente (calcolate da `v_expense_shares`).
* **Posizione Netta (`net_position`)**: Differenza tra anticipato e dovuto ($total\_anticipated - total\_owed$).
  - $net\_position > 0$: L'utente è in credito (ha anticipato più di quanto dovuto). L'altro utente gli deve dei soldi.
  - $net\_position < 0$: L'utente è in debito. Deve dei soldi all'altro utente.

---

## Parità delle Faccende tramite Vista SQL (`v_chore_balance`)

Stesso principio del saldo spese: la parità delle faccende la calcola il database → sezione 14 dello schema.

* **Livello**: in un giorno, il livello di una persona è `greatest(faccende − chore_bonus(works_from_home, giorno), 0)`. La tacca bonus vale 1 dal lunedì al venerdì per chi lavora da casa, 0 altrimenti: con 0 o 1 faccenda chi lavora da casa è comunque al livello 0. Le bottiglie sono **pari** quando i livelli coincidono — nell'app si vede come liquido alla stessa altezza, perché le bottiglie sono allineate in alto e la tacca bonus sta sotto il fondo dell'altra.
* **`net_position`**: somma su tutti i giorni di (mio livello − livello dell'altro). `> 0` avanti, `< 0` indietro. Le due righe hanno valori opposti, come `v_user_open_balance`. L'arretrato non si azzera mai; le bottiglie sì, a mezzanotte (`chore_today()`, fuso `Europe/Rome`).
* **`net_today` / `net_before_today`**: la stessa somma limitata a oggi o ai giorni prima, per dire nel messaggio quanto viene dai giorni scorsi.
* **`today_count`, `today_bonus`, `today_capacity`**: la bottiglia di oggi (capienza 5 + bonus).
* **`tasks_to_parity`**: le faccende che servono davvero per tornare pari. Sono i livelli mancanti, più uno se oggi la tacca bonus è ancora vuota: con Andrea a 3 e Fede a 0, a Fede ne servono 4.
* I giorni senza nessuna faccenda non cambiano niente: 0 contro 0 è pari. La vista guarda solo i giorni con almeno una riga, più oggi.

## Stato della Lista della Spesa tramite Viste SQL

Stessa regola del saldo e delle faccende: "cosa manca dall'ultimo scontrino" è stato derivato e sta sul database.

### 1. Ultimo controllo (`v_shopping_last_check`)
L'ultimo scontrino controllato (`ORDER BY checked_at DESC LIMIT 1` dentro la vista), con il nome di chi l'ha fatto. Nessuna riga se non ne è mai stato inviato uno → sezione 13 dello schema. Evita di ripetere ordinamento e limite in ogni chiamante (app, assistente, bot).

### 2. Cosa non è stato comprato (`v_shopping_missing_since_last_check`)
Articoli **ancora aperti** che erano **già in lista** quando l'ultimo scontrino è stato controllato:

```sql
FROM shopping_items i
CROSS JOIN v_shopping_last_check c
WHERE i.bought_at IS NULL AND i.created_at < c.checked_at
```

* Un articolo aggiunto **dopo** il controllo non è "non comprato": è semplicemente arrivato dopo, e il confronto su `created_at` lo esclude.
* Il `CROSS JOIN` con una vista che può essere vuota non produce righe quando non c'è nessuno scontrino — che è esattamente la risposta giusta, senza bisogno di un caso speciale nel codice.

---

## Controllo Scontrino Transazionale (RPC)

`register_receipt_check(...)` registra il controllo e spunta gli articoli riconosciuti in un'unica transazione → sezione 13 dello schema. `SECURITY DEFINER` come `register_settlement`.

* **Chi firma il controllo**: `auth.uid()` quando c'è una sessione; `p_checked_by` **solo** se il ruolo del JWT è `service_role`, cioè il webhook Telegram, che non ha sessione. Un anonimo non ottiene nessuna identità e viene respinto, come un id che non corrisponde a un profilo.
  > Il vincolo sul ruolo non è teorico: Supabase concede `EXECUTE` ad `anon` su ogni funzione nuova in `public` (default privileges), e un `REVOKE ALL … FROM public` non lo tocca. Senza quel controllo un chiamante anonimo poteva dichiararsi un profilo qualsiasi su una funzione `SECURITY DEFINER`, che scavalca RLS. Oltre al controllo nel corpo, `EXECUTE` è revocato esplicitamente ad `anon` — due difese, perché la prima è codice e la seconda è configurazione.
* **Spunta solo gli articoli ancora aperti** (`AND bought_at IS NULL`): se nel frattempo l'altro ne ha spuntato uno a mano, la sua registrazione resta.
* **`matched_count`** viene scritto contando le righe davvero aggiornate, non quelle proposte dal modello.

---

## Anticipo di un Abbonamento (RPC)

`anticipate_subscription_charge(p_subscription_id, p_due_on, p_expense_date)` → `docs/migrations/2026-11-05_abbonamenti_anticipo.sql`, sezione 16 dello schema. Registra subito la spesa di un addebito futuro e lo segna come fatto, in una transazione:
1. Controlla l'utente (`is_authorized_user()`), che `p_due_on` non sia passato e che `p_expense_date` sia oggi (Europe/Rome) o `p_due_on`.
2. Legge l'abbonamento, solo se attivo.
3. Prende in carico l'addebito come il cron: insert in `subscription_charges` con `ON CONFLICT DO NOTHING`, poi `UPDATE … SET charged_at = now() WHERE charged_at IS NULL`. Se nessuna riga si aggiorna l'addebito è già registrato: `already_charged`.
4. Inserisce la spesa dai campi dell'abbonamento, con `created_by = auth.uid()` (chi anticipa) e la data scelta, e ne scrive l'id sul registro. Ritorna l'id della spesa.

È `SECURITY DEFINER` perché dall'app `subscription_charges` si legge soltanto. Che `p_due_on` sia davvero il prossimo addebito dell'abbonamento lo verifica il servizio, che sa calcolare le date (`lib/subscriptions/schedule.ts`).

## Logica di Conguaglio Transazionale (RPC)

Il conguaglio delle spese avviene in modo atomico sul database Postgres tramite la funzione `register_settlement` dichiarata con clausola `SECURITY DEFINER` → `docs/casa_nostra_schema.sql#L306-L394`.

### Firma della Funzione
```sql
CREATE OR REPLACE FUNCTION public.register_settlement(
  p_notes text DEFAULT NULL,
  p_expense_ids uuid[] DEFAULT NULL
) RETURNS uuid
```

### Logica di Esecuzione
1. **Controllo Autenticazione**: Verifica che il chiamante (`auth.uid()`) sia uno dei due profili registrati.
2. **Selezione Spese**:
   * Se viene passato un array di `p_expense_ids`, la funzione valida che tutte le spese siano nel saldo (aperte, e non future in attesa della loro data) e calcola la posizione netta del chiamante limitatamente a quel subset.
   * Se l'array è nullo, calcola il saldo totale prelevando `net_position` da `v_user_open_balance` e chiude solo le spese nel saldo: una spesa futura in attesa resta aperta e arriva nel conguaglio successivo alla sua data. Il giorno è `(now() AT TIME ZONE 'Europe/Rome')::date`, lo stesso della vista nella stessa transazione.
3. **Controllo Saldo**: Se la posizione netta calcolata è nulla o pari a 0, solleva un'eccezione abortendo la transazione.
4. **Identificazione Direzione Bonifico**:
   * Se la posizione netta del chiamante è positiva (in credito), imposta come destinatario (`to_user_id`) il chiamante e come mittente (`from_user_id`) l'altro partner.
   * Se è negativa (in debito), imposta il chiamante come mittente e l'altro partner come destinatario.
5. **Scrittura Record**: Inserisce una riga nella tabella `settlements` con l'importo assoluto del saldo e la direzione del bonifico.
6. **Chiusura Spese**: Esegue un'operazione di `UPDATE` sulla tabella `expenses` impostando il `settlement_id` appena generato per tutte le spese conguagliate, marcandole formalmente come saldate.
