# Decisioni Architetturali

Questa pagina riassume le scelte tecnologiche e architetturali principali effettuate nello sviluppo di **Casa Nostra**, evidenziando i vincoli ed i tradeoff associati a ciascuna decisione.

---

## Scelta dello Stack Tecnologico

### Next.js 16 (App Router) & React 19
* **Scelta**: Utilizzo dell'ultima versione stabile di Next.js App Router → `package.json`.
* **Motivazione**: Consente l'adozione dei React Server Components (RSC) per caricare i dati direttamente dal DB senza creare API di passaggio, riducendo la latenza e azzerando i tempi di caricamento percepiti. Le Server Actions eliminano la necessità di scrivere controller API tradizionali per la gestione delle mutazioni di stato (form) e si integrano in modo ottimale con i meccanismi di caching nativi di Next.js (`revalidatePath`).

### Tailwind CSS v4 & PostCSS
* **Scelta**: Adozione della versione v4 di Tailwind → `package.json`.
* **Tradeoff**: Rende deprecato il file di configurazione legacy `tailwind.config.js` in favore della configurazione nativa all'interno del file CSS (`app/globals.css`). Questo riduce il tempo di compilazione e unifica i token di design sotto specifiche standard di variabili CSS, ma richiede una conoscenza delle nuove direttive `@theme` ed impedisce l'uso di vecchi plugin Tailwind basati su JS.

---

## Strategia di Calcolo del Saldo

### Ripartizione e Saldo Spostati sul Database (Viste SQL)
* **Scelta**: Il calcolo del saldo corrente dell'utente e la quota dovuta per ogni singola regola di divisione sono definiti in due viste SQL (`v_expense_shares` e `v_user_open_balance`) nel database Postgres → `docs/casa_nostra_schema.sql#L168-L211`.
* **Motivazione**: Evita la duplicazione della logica di calcolo del saldo (drift logico) tra il frontend (UI), i Server Component (Next.js) e l'endpoint dell'Assistente IA. Tutti e tre i canali interrogano la medesima risorsa SQL ottenendo dati identici al centesimo. Offloadare i calcoli a Postgres garantisce inoltre alte performance man mano che lo storico cresce.

### Conguaglio Transazionale (RPC Postgres)
* **Scelta**: La registrazione del conguaglio e la conseguente chiusura delle spese aperte avvengono tramite una singola chiamata RPC (`register_settlement`) definita sul DB → `docs/casa_nostra_schema.sql#L306-L394`.
* **Motivazione**: Trattandosi di un'operazione finanziaria interna alla coppia (spostamento di un saldo da aperto a saldato), non può essere eseguita tramite transazioni parziali o chiamate multiple dal client (rischio di stati orfani se una chiamata di rete cade a metà). Postgres esegue il calcolo, l'insert in `settlements` e l'update massivo in `expenses` all'interno di un'unica transazione ACID.

---

## Integrazione IA (Google Gemini Studio)

### System Instruction Context Injection (No RAG)
* **Scelta**: Il database completo delle spese e dello stato del saldo viene serializzato in formato testo e iniettato direttamente all'interno delle istruzioni di sistema inviate a Gemini ad ogni avvio di chat → `app/api/assistant/route.ts`.
* **Motivazione**: Trattandosi di un'app per due conviventi, la quantità totale dei record (qualche centinaio o migliaio di spese) rientra ampiamente all'interno della finestra di contesto del modello (1M+ token per Gemini 3.5 Flash). Questo elimina la necessità di implementare architetture RAG (Vector Search) o database vettoriali, garantendo all'assistente IA una visibilità matematica esatta e deterministica del 100% dei dati storici senza rischi di perdita di informazioni.

### Sentinelle NUL Stream per la Sincronizzazione Client/Server
* **Scelta**: Utilizzo dei caratteri di controllo speciali `\x00REFRESH\x00` e `\x00ACTION\x00` per veicolare eventi invisibili all'interno dello stream testuale dell'assistente IA → `app/api/assistant/route.ts`.
* **Motivazione**: Evita la complessità di stabilire connessioni WebSocket bidirezionali parallele o meccanismi di polling continuo. Il frontend analizza i frammenti di testo dello stream man mano che arrivano: se trova una sentinella esegue un'operazione client-side (es. mostra il loader dinamico o rinfresca la cache della pagina in background) ripulendo il buffer prima che il testo venga mostrato all'utente in chat.

---

## Sicurezza e Visibilità (Row Level Security)

### Modulo Spese (Shared)
* **Scelta**: Policy basate sulla funzione `is_authorized_user()`. Entrambi gli utenti autorizzati vedono tutte le spese, gli allegati ed i conguagli registrati nel sistema → `docs/casa_nostra_schema.sql#L218-L294`.
* **Motivazione**: L'app è pensata per la trasparenza totale sulla gestione del budget della casa tra i due conviventi.

---

## Integrazione Telegram

### Service Role sul webhook invece di una sessione applicativa
* **Contesto**: Gli update di Telegram arrivano dai server di Telegram, senza cookie: non esiste una sessione Supabase da cui derivare i permessi, e RLS bloccherebbe qualunque lettura.
* **Scelta**: Il webhook usa un client con `SUPABASE_SERVICE_ROLE_KEY`, che bypassa RLS → `lib/supabase/service.ts`.
* **Motivazione**: L'alternativa (creare sessioni applicative per il bot, o allentare le policy RLS) avrebbe indebolito il modello di sicurezza dell'app per servire un canale secondario. Il confine si sposta invece sul webhook, che accetta solo update col secret corretto, solo dalla chat configurata e solo da account Telegram collegati a un profilo: chi non è collegato non ottiene dati.

### Notifiche differite con `after()`
* **Scelta**: Le Server Action preparano il messaggio (nomi e saldo letti mentre la sessione è ancora disponibile) e ne accodano l'invio con `after()` di Next.js → `lib/telegram/notify.ts`.
* **Motivazione**: Salvare una spesa deve restare istantaneo. Una chiamata di rete a Telegram nel percorso critico aggiungerebbe latenza e, peggio, un suo fallimento rischierebbe di apparire all'utente come un errore di salvataggio. Con `after()` la notifica è best-effort e gli errori finiscono solo nei log.

### `update_id` UNIQUE come lucchetto di idempotenza
* **Contesto**: Telegram riconsegna un update se il webhook non risponde in fretta, e l'assistente può registrare spese: un doppione significherebbe una spesa scritta due volte.
* **Scelta**: Il messaggio in arrivo viene inserito in `telegram_messages` con `update_id` UNIQUE prima di qualsiasi elaborazione; se l'insert fallisce per violazione di unicità, l'update è già stato gestito e si esce → `lib/telegram/conversation.ts`.
* **Motivazione**: Il vincolo di database è l'unico punto di serializzazione affidabile in un ambiente serverless, dove non esiste stato condiviso in memoria tra invocazioni.

### Il bot risponde solo se interpellato
* **Scelta**: Nel gruppo l'assistente interviene su comandi, menzioni e risposte ai suoi messaggi; `TELEGRAM_REPLY_MODE=all` è opt-in → `app/api/telegram/webhook/route.ts`.
* **Motivazione**: Il gruppo è anche una chat fra due persone. Rispondere a tutto lo renderebbe inutilizzabile per la conversazione normale e moltiplicherebbe le chiamate a Gemini senza che nessuno le abbia chieste.

---

## Energia

### Le chiamate interne di MyFastweb, in assenza di API
* **Contesto**: Fastweb Power Control misura i consumi di casa, ma Fastweb non offre API pubbliche e il contatore non è raggiungibile in altro modo.
* **Scelta**: Il server rifà i passi della dashboard di MyFastweb con username e password (`lib/energy/fastweb.ts`), dopo una prova su un'anteprima Vercel che ha confermato il login senza captcha.
* **Motivazione**: È l'unico accesso ai dati. Il prezzo è la fragilità: se Fastweb cambia la pagina il modulo si ferma. Per questo l'integrazione è spegnibile (senza credenziali l'app è quella di prima), ogni guasto diventa uno stato leggibile in pagina, e i parser si sono scritti leggendo la forma vera delle risposte (con una modalità diagnostica temporanea, recuperabile dal commit `4364c98`) invece di indovinarla.

### Sessione su Supabase, cifrata, solo service role
* **Contesto**: Le funzioni serverless non condividono memoria: tenere la sessione solo in memoria vorrebbe dire un login a ogni istanza nuova, e più login aumentano il rischio di captcha.
* **Scelta**: Una tabella di una riga con RLS attiva e nessuna policy; cookie e token cifrati AES-256-GCM con una chiave scrypt derivata dalle credenziali (`lib/energy/crypto.ts`). La stessa riga fa da cache delle letture e da lucchetto del login.
* **Motivazione**: I cookie di una sessione aperta valgono quanto la password, e MyFastweb mostra dati personali e contrattuali. Un dump del database da solo non basta a entrarci, e non serve una variabile in più: la chiave nasce dalla password, quindi cambiarla invalida da sola la vecchia sessione.

### Polling solo a pagina aperta, nessun cron
* **Scelta**: La schermata chiede `/api/energia` ogni 15 s finché è visibile; non c'è un job che legga Fastweb in background.
* **Motivazione**: La potenza istantanea interessa mentre la si guarda. Un cron leggerebbe Fastweb giorno e notte (più login, più rischio captcha) per dati che nessuno vede. Avvisi automatici (soglia superata su Telegram) richiederebbero un cron: sono un'evoluzione possibile, non il punto di partenza.

---

## Abbonamenti

### La sveglia su Supabase (`pg_cron`), il lavoro nell'app
* **Contesto**: gli addebiti devono registrarsi da soli a un'ora scelta dai due, che si può cambiare dall'app. Vercel Cron sul piano Hobby gira al massimo una volta al giorno, a un orario fisso in UTC (che con l'ora legale si sposta) e con un'ora di tolleranza.
* **Scelta**: `pg_cron` di Supabase chiama ogni ora `/api/cron/abbonamenti` con `pg_net`; la rotta guarda l'ora scelta sul database e lavora solo da lì in poi → BLOCCO 2 di `docs/migrations/2026-11-05_abbonamenti.sql`.
* **Motivazione**: l'ora resta un dato dell'app, non della configurazione del deploy, ed è puntuale. Il lavoro sta in TypeScript, non in SQL, perché deve comporre i messaggi Telegram con lo stesso codice delle altre notifiche; le date stanno in un modulo puro e testato. Da quell'ora ogni chiamata rifà il giro, quindi un'esecuzione saltata la recupera quella dopo.

### Spese vere, registro a parte
* **Scelta**: il cron crea righe normali in `expenses` e tiene il legame in `subscription_charges`, senza colonne nuove su `expenses`.
* **Motivazione**: saldo, conguaglio, storico, statistiche e assistente le trattano già bene, senza eccezioni. Il registro con `UNIQUE (subscription_id, due_on)` è il lucchetto contro i doppioni (come `update_id` per Telegram) e ricorda anche le spese eliminate a mano, che così non tornano.

## Faccende

### Bottiglie ferme, senza simulazione né 3D
* **Contesto**: Dal 1° ottobre 2026 le bottiglie avevano un liquido simulato che seguiva i sensori del telefono e, a scelta, una vista 3D con three.js. Erano un esperimento.
* **Scelta**: Il 23 dicembre 2026, su richiesta, sono state tolte tutte e due, con three.js, i sensori e i loro test. Le bottiglie sono tacche in HTML nel colore di ognuno, attraversate dalla linea della parità → `components/chores/ChoreBottle.tsx`.
* **Motivazione**: La domanda della schermata è «siamo allo stesso livello?», e una linea risponde meglio di un liquido che si muove. In meno: una dipendenza, un permesso da chiedere su iOS, circa 3.700 righe di fisica e disegno da mantenere.

## Agenti AI (MCP)

### Un server dentro l'app, con chiavi personali
* **Contesto**: Il 29 dicembre 2026 è stato chiesto di collegare agenti AI con MCP, autenticazione Bearer con API key, HTTPS e nessun progetto a parte.
* **Scelta**: Una rotta sola, `/api/mcp`, senza stato, sopra gli stessi servizi di chat e Telegram. Le chiavi stanno su `mcp_api_keys` e si gestiscono dalle impostazioni, invece di una variabile d'ambiente unica.
* **Motivazione**: Una chiave per persona dice a nome di chi si scrive; una per agente si revoca senza toccare le altre né ridistribuire. Si salva solo l'impronta: chi legge il database non può usarle. SHA-256 basta perché la chiave sono 32 byte casuali, non una password.

## Aspetto

### Il colore di ognuno sta sul profilo
* **Contesto**: Fino a dicembre 2026 il colore dell'app era una preferenza del dispositivo. Nello UI kit il colore dice di chi è una spesa o una faccenda, quindi i due telefoni devono essere d'accordo.
* **Scelta**: `profiles.color`, con un vincolo sull'elenco e un indice unico → `docs/migrations/2026-12-23_colore_persona.sql`. Sul dispositivo resta solo una copia, per il primo paint.
* **Motivazione**: Con una preferenza locale la stessa spesa sarebbe viola su un telefono e verde sull'altro. L'indice unico impedisce che i due scelgano lo stesso colore nello stesso momento, cosa che un controllo nell'app non può garantire.

### Tastierino disegnato per l'importo
* **Contesto**: La tastiera numerica del telefono copre metà schermo, è diversa fra iOS e Android e nasconde divisione e quote proprio mentre si scrive l'importo.
* **Scelta**: Un tastierino nostro nella schermata della spesa, sopra un input vero con `inputMode="none"` → `components/expense/AmountKeypad.tsx`.
* **Motivazione**: Quote e saldo si vedono cambiare mentre si preme, e la schermata è identica sui due sistemi. L'input vero tiene cursore, incolla, tastiera fisica e screen reader.

