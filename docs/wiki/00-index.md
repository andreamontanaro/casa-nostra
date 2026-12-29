# Casa Nostra - Developer Wiki

Benvenuto nella wiki per sviluppatori di **Casa Nostra**, un'applicazione web mobile-first progettata per la gestione delle spese domestiche condivise di una coppia convivente.

La wiki è ottimizzata per l'uso da parte di agenti LLM e sviluppatori umani. Fornisce dettagli su architettura, modelli di dati, logica di business e configurazioni senza dover analizzare l'intero codice sorgente.

---

## Panoramica del Progetto

**Casa Nostra** è un'applicazione web basata su Next.js App Router, Tailwind CSS e Supabase (Postgres + Auth + Storage) → `package.json`.
L'applicazione gestisce le spese domestiche condivise: riservata a esattamente due utenti conviventi, ogni spesa registrata è condivisa per definizione. Il saldo netto viene calcolato centralmente sul database tramite viste SQL e conguagliato in un'unica transazione tramite una funzione RPC. L'inserimento delle spese prevede due regole di suddivisione predefinite (50/50 per l'affitto, 60/40 per tutte le altre categorie basate sul reddito) e una suddivisione personalizzata.

È integrato un **Assistente IA** multimodale basato sul modello Google Gemini che permette di inserire spese a linguaggio naturale, analizzare scontrini e consultare lo storico.

Un'integrazione **Telegram** opzionale porta l'app nel gruppo dei due conviventi: notifica ogni movimento (spesa aggiunta, modificata, eliminata, conguaglio) con il saldo aggiornato, e mette a disposizione lo stesso assistente IA direttamente in chat. Configurazione in `docs/telegram-setup.md`.

Il modulo **Lista della spesa** (`/lista`) tiene traccia di cosa manca in casa: articoli categorizzati per tipo di prodotto (cibo, cura della casa, igiene, …), con quantità in testo libero e urgenza. Il **controllo scontrino** confronta la foto di uno scontrino con la lista, spunta in automatico quello che è stato comprato ed evidenzia cosa manca ancora dall'ultimo scontrino inviato. Si usa dall'app, dall'assistente IA o mandando la foto nel gruppo Telegram.

Il modulo **Faccende domestiche** (`/faccende`) tiene traccia di chi fa cosa in casa con due bottiglie, una per persona: ogni faccenda riempie una tacca e tutte valgono uguale. Chi lavora da casa ha una tacca bonus nei giorni feriali; chi resta indietro si porta il debito ai giorni successivi, calcolato dalla vista `v_chore_balance`. Nessuna notifica e nessun legame con i soldi.

Il modulo **Energia** (`/energia`) dice quanta potenza si può ancora usare in questo momento prima del massimo sopportabile dal contatore, più i consumi degli ultimi 7 giorni, la ripartizione per apparecchio, lo stato della presa e gli avvisi di distacco. I dati vengono da **Fastweb Power Control** attraverso le chiamate interne di MyFastweb (Fastweb non ha API pubbliche), con una sessione riusata e conservata cifrata sul database. Si spegne togliendo le credenziali, come Telegram.

Il modulo **Abbonamenti** (`/abbonamenti`, dal 5 novembre 2026) tiene le spese ricorrenti, come Internet di casa ogni 8 del mese: ognuno è lo stampo di una spesa (importo, categoria, divisione, chi paga) più una cadenza (un giorno del mese, ogni 1, 2, 3, 6 o 12 mesi). Il giorno dell'addebito, all'ora scelta, la spesa si registra da sola nello storico e il gruppo Telegram riceve una notifica con il saldo; 3 giorni prima arriva un promemoria. A svegliare l'app ogni ora è `pg_cron` di Supabase, che chiama `/api/cron/abbonamenti`; senza `CRON_SECRET` il modulo resta un elenco e nessuna spesa si registra da sola.

Il **server MCP** (`/api/mcp`, dal 29 dicembre 2026) permette di collegare agenti AI esterni (Claude, Cursor e simili) con una API key creata in Impostazioni › Agenti AI: leggono saldo, spese, lista, faccende, abbonamenti ed energia e, se la chiave lo permette, registrano spese, prodotti e faccende. Fa parte della stessa app, senza un progetto a parte.

---

## Indice della Wiki

Seleziona una sezione per approfondire i dettagli tecnici:

* **[01. Architettura](01-architecture.md)**: Struttura delle directory, routing Next.js App Router, middleware di autenticazione (`proxy.ts`) e flusso delle dipendenze.
* **[02. Modelli di Dominio](02-domain-models.md)**: Schema del database, entità di dominio (Profiles, Expenses, Settlements, Attachments, Shopping Items) e vincoli di integrità.
* **[03. Servizi e Logica Applicativa](03-services.md)**: Server Actions per le mutazioni e calcoli del dominio (calcolo consumi pieno-a-pieno, ripartizione chilometrica).
* **[04. Superficie delle API](04-api-surface.md)**: Route handler dell'Assistente IA (`/api/assistant`), della schermata Energia (`/api/energia`) e webhook del bot Telegram (`/api/telegram/webhook`), motore condiviso, dichiarazioni dei tool di Gemini, prompt e streaming payload.
* **[05. Accesso ai Dati](05-data-access.md)**: Integrazione client Supabase (Browser/Server), query e viste SQL di calcolo saldo (`v_user_open_balance`), funzioni transazionali Postgres.
* **[06. Configurazione ed Environment](06-configuration.md)**: Variabili d'ambiente, configurazioni locali e limiti applicativi (dimensioni file, MIME accettati).
* **[07. Integrazioni Esterne](07-integrations.md)**: Servizi di terze parti (Supabase Auth/Database/Storage, Google Gemini API via `@google/genai`, Bot API di Telegram, Fastweb Power Control via MyFastweb).
* **[08. Design System e Pattern di UI](08-patterns.md)**: Principi dello UI kit di dicembre 2026, un colore per persona, componenti, navigazione, safe area e tastiera su iPhone e Android, comportamento di ogni schermata.
* **[09. Decisioni Architetturali](09-decisions.md)**: Logica e motivazioni dietro alle scelte tecnologiche ed architetturali principali (Next.js 16, RLS, calcolo saldo sul DB, ecc.).
