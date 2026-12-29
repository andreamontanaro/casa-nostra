# Architettura del Progetto

Questa pagina descrive l'architettura logica, la struttura delle directory, la gestione del routing e il flusso delle dipendenze di **Casa Nostra**.

---

## Livelli Logici e Flusso delle Dipendenze

Il progetto segue un'architettura a tre livelli, adattata alle convenzioni moderne di Next.js App Router:

```mermaid
graph TD
    subgraph Client-Side ["Livello Client (Browser)"]
        CC[Client Components / Forms]
        BC[Supabase Browser Client]
    end

    subgraph Server-Side ["Livello Server (Next.js Node.js Runtime)"]
        SC[Server Components / Pages]
        SA[Server Actions]
        RH[API Route Handlers]
        SCQ[Server-side Queries]
        SCS[Supabase Server Client]
    end

    subgraph Database ["Livello Persistenza & Sicurezza (Supabase)"]
        DB[(PostgreSQL Database)]
        RLS[Row Level Security]
        ST[(Supabase Storage Buckets)]
    end

    CC -->|Invocano| SA
    SC -->|Eseguono| SCQ
    SCQ -->|Utilizzano| SCS
    SA -->|Utilizza| SCS
    RH -->|Utilizza| SCS
    BC -->|Upload file con RLS| ST
    SCS -->|Query / RPC| DB
    SCS -->|Gestione file| ST
    DB --- RLS
    ST --- RLS
```

Il flusso di dipendenza è rigorosamente unidirezionale dall'alto verso il basso:
1. **Livello Client**: I Client Component (es. form interattivi, grafici) risiedono sulla pagina web e inviano dati al server tramite **Server Actions** o caricano direttamente file su **Supabase Storage** (sotto autenticazione client-side).
2. **Livello Server**: I Server Component caricano i dati direttamente tramite query asincrone al database. Le Server Actions gestiscono le validazioni e le mutazioni dei dati. Entrambi comunicano con Supabase usando il client server-side.
3. **Livello Database**: Tutte le regole di business transazionali (es. conguagli) e le policy di sicurezza (RLS) sono applicate ed eseguite direttamente in Supabase (Postgres).

---

## Struttura delle Directory

La struttura del progetto segue la convenzione standard di Next.js:

* `app/` → `app/`: Contiene le rotte, i layout e le Server Actions.
  * `(app)/` → `app/(app)/`: Rotte private protette da autenticazione (home, spese, lista, faccende, energia, conguaglio, impostazioni, statistiche).
  * `actions/` → `app/actions/`: Server Actions per le mutazioni dei dati (es. `expenses.ts`, `auth.ts`, `shopping.ts`, `chores.ts`).
  * `api/` → `app/api/`: Endpoint API serverless (l'assistente IA, la lettura dei consumi da Fastweb e il webhook del bot Telegram).
  * `landing/` → `app/landing/`: Landing page pubblica per utenti non autenticati.
  * `login/` → `app/login/`: Pagina di login.
  * `condividi/` → `app/condividi/route.ts`: Arrivo di riserva della condivisione di uno scontrino verso l'app installata (vedi "Rotte di Servizio").
* `components/` → `components/`: Componenti React riutilizzabili.
  * `ui/` → `components/ui/`: Elementi UI di base (Card, Button, Dialog, ecc.).
* `lib/` → `lib/`: Utility di formattazione, funzioni di calcolo e client Supabase.
  * `nav.ts` → `lib/nav.ts`: Unica definizione della navigazione: le cinque sezioni (`NAV_ITEMS`, usate dalla barra in basso e dalla colonna desktop), le tre schede di «Spese» (`SPESE_TABS`), quale sezione resta accesa in una schermata (`covers`, `activeNavHref`) e quali schermate si chiudono con la freccia e non hanno la barra (`isInnerScreen`).
  * `theme.ts` → `lib/theme.ts`: I cinque colori delle persone e `personColors`, l'unica funzione che decide chi ha quale colore. Verificati da `tests/theme.test.mjs` insieme ad `app/globals.css` e allo schema.
  * Funzioni pure della presentazione, ognuna con il suo test: `balance-hero.ts` (quanto è chiusa la fascia del saldo), `amount-keypad.ts` (il testo dell'importo), `history-groups.ts` (i gruppi dello storico), `arrivals.ts` (spese future e abbonamenti in un elenco solo), `spending.ts` (contributi, totali, periodi).
  * `supabase/` → `lib/supabase/`: Inizializzazione dei client Supabase per browser, server e service role.
  * `assistant/` → `lib/assistant/`: Motore condiviso dell'assistente IA (tool, system instruction, ciclo di tool calling), usato sia dalla chat nell'app sia dal bot Telegram.
  * `shopping/` → `lib/shopping/`: Logica di dominio della lista della spesa (aggiunta, spunta, controllo scontrino con Gemini) e costanti del bucket degli scontrini. È condivisa da Server Action, assistente e webhook Telegram: accetta sempre un client Supabase esplicito.
  * `chores/` → `lib/chores/`: Faccende domestiche. `service.ts` aggiunge ed elimina con un client Supabase esplicito (come `lib/shopping/`); `bottle.ts` sono funzioni pure che decidono le tacche e il messaggio della parità a partire da `v_chore_balance`, più le misure del disegno; `presets.ts` gli ambiti e i nomi recenti. Verificati da `tests/chores.test.mjs`.
  * `energy/` → `lib/energy/`: Modulo Energia, solo lato server tranne `readings.ts`. `fastweb.ts` è il client delle chiamate interne di MyFastweb (cookie a mano, redirect manuali, lettura dei form); `crypto.ts` cifra la sessione salvata; `service.ts` decide quando riusare la cache, quando rinnovare i token e quando rifare il login, con un client Supabase esplicito (il service role); `readings.ts` sono i tipi e le funzioni pure (letture ripulite, fasce di vicinanza al limite) che usa anche la schermata. Verificati da `tests/energy.test.mjs`, che controlla anche che nessun componente client importi i moduli lato server.
  * `telegram/` → `lib/telegram/`: Configurazione, client dell'API Bot, formattazione dei messaggi, memoria conversazionale e testi delle notifiche.
* `types/` → `types/`: Tipi TypeScript generati dal DB e costanti dell'applicazione.
* `public/` → `public/`: Manifest dell'app installata (`manifest.webmanifest`), icone PNG, immagini di avvio per iPhone (`splash/`), e `sw.js`, il service worker che riceve gli scontrini condivisi da altre app (vedi `06-configuration.md`).
* `scripts/` → `scripts/`: Script da riga di comando: configurazione del bot Telegram e generazione di icone PNG e schermata di avvio (`generate-icons.mjs`, dall'immagine `icon-source.webp`).
* `docs/` → `docs/`: Documentazione di progetto (schema SQL, log delle modifiche, requisiti).

---

## Routing e Ciclo di Vita delle Pagine

L'applicazione definisce rotte pubbliche e rotte private.

### Rotte di Servizio
* `/api/assistant` → `app/api/assistant/route.ts`: Chat con l'assistente IA (richiede sessione).
* `/api/sync` → `app/api/sync/route.ts`: Impronta dei dati condivisi per l'aggiornamento automatico delle pagine (richiede sessione, vedi `04-api-surface.md`).
* `/api/energia` → `app/api/energia/route.ts`: Potenza istantanea e consumi da Fastweb Power Control per la schermata Energia (richiede sessione; legge e scrive la sessione MyFastweb con il service role, vedi `04-api-surface.md`).
* `/api/telegram/webhook` → `app/api/telegram/webhook/route.ts`: Riceve gli update del bot Telegram; si autentica con il secret condiviso, non con la sessione.
* `/api/cron/abbonamenti` → `app/api/cron/abbonamenti/route.ts`: Sveglia oraria degli abbonamenti, chiamata da `pg_cron` di Supabase; si autentica con `CRON_SECRET`, non con la sessione (vedi `04-api-surface.md`).
* `/api/mcp` → `app/api/mcp/route.ts`: Server MCP per gli agenti AI; si autentica con una API key personale (`Authorization: Bearer`), non con la sessione (vedi `04-api-surface.md`).
* `/condividi` → `app/condividi/route.ts`: `action` del `share_target` del manifest. Di norma il POST con la foto non arriva mai qui: lo intercetta il service worker `public/sw.js` (scope `/` in produzione), che parcheggia il file nella Cache Storage e manda a `/lista?condiviso=1`. La Route Handler risponde solo quando il worker non è ancora attivo, rimandando alla lista con un messaggio (`?condiviso=non-pronto`).

### Rotte Pubbliche
* `/landing` → `app/landing/page.tsx`: Vetrina del servizio ed esposizione delle feature.
* `/login` → `app/login/page.tsx`: Schermata di autenticazione con email e password → `app/actions/auth.ts`.

### Rotte Private
* `/` → `app/(app)/page.tsx`: Oggi — il saldo, tre riquadri (lista, faccende, energia), ciò che sta per arrivare e le ultime spese → `components/HomeShell.tsx`. Il riquadro dell'energia legge solo l'ultima lettura salvata, senza chiamare Fastweb.
* `/spese` → `app/(app)/spese/page.tsx`: Movimenti, la prima scheda di «Spese»: storico completo con ricerca e filtri → `app/(app)/spese/SpeseFiltri.tsx`. I conguagli compaiono fra le spese, al loro posto nel tempo; `?conguaglio=<id>` mostra solo le spese chiuse da un conguaglio.
* `/spese/nuova` → `app/(app)/spese/nuova/page.tsx`: Nuova spesa come pagina a sé (scorciatoia dell'app installata, scontrini). Dal + si apre la stessa schermata senza cambiare pagina.
* `/spese/[id]` → `app/(app)/spese/[id]/page.tsx`: Dettaglio e modifica/eliminazione di una singola spesa, con chi l'ha inserita, quando è stata modificata e, se saldata, il conguaglio che l'ha chiusa.
* `/lista` → `app/(app)/lista/page.tsx`: Lista della spesa — cosa manca in casa, raggruppato per tipo di prodotto, con controllo dello scontrino → `app/(app)/lista/ShoppingShell.tsx`.
* `/faccende` → `app/(app)/faccende/page.tsx`: Faccende domestiche — le due bottiglie affiancate con il messaggio della parità e i giorni scorsi → `app/(app)/faccende/FaccendeShell.tsx`.
* `/energia` → `app/(app)/energia/page.tsx`: Energia — quanto si può ancora accendere prima del limite del contatore, la potenza delle ultime 6 ore, i consumi degli ultimi 7 giorni, per apparecchio, lo stato della presa e gli avvisi di distacco → `app/(app)/energia/EnergiaShell.tsx`. Il primo disegno usa l'ultima lettura salvata; poi la pagina chiede `/api/energia` ogni 15 s finché è visibile.
* `/conguaglio` → `app/(app)/conguaglio/page.tsx`: Regola il saldo — importo del bonifico, spese comprese, nota e registrazione del conguaglio → `ConguaglioClient.tsx`. Si apre da «Regola» nel saldo di Oggi e dalla riga del saldo in Spese.
* `/conguaglio/fatto?id=<id>` → `app/(app)/conguaglio/fatto/page.tsx`: La fine del conguaglio. Ci porta solo `registerSettlement`, dopo che la RPC è andata a buon fine; se resta un saldo aperto dice quanto.
* `/saldo` → `app/(app)/saldo/page.tsx`: Come si forma il saldo — quanto ha anticipato ognuno, la sua parte, il contributo di ogni categoria → `components/BalanceDetails.tsx`. Si apre da «Regola il saldo» e da Andamento.
* `/statistiche` → `app/(app)/statistiche/page.tsx`: Andamento, la seconda scheda di «Spese»: totale del periodo e confronto, ultimi 12 mesi, categorie, saldi regolati → `StatisticheClient.tsx`.
* `/abbonamenti` → `app/(app)/abbonamenti/page.tsx`: Abbonamenti ricorrenti, la terza scheda di «Spese» — media al mese e prossimi addebiti; un tocco apre il foglio di modifica (sospendi, elimina, anticipa) → `app/(app)/abbonamenti/AbbonamentiShell.tsx`. L'ora di addebiti e promemoria sta nelle impostazioni.
* `/impostazioni` → `app/(app)/impostazioni/page.tsx`: Nome e colore della persona, regole di casa (in sola lettura), Telegram, ora degli avvisi, tema e installazione dell'app, password e uscita → `ImpostazioniClient.tsx`. Si apre dal cerchio con l'iniziale.

---

## Middleware e Confine di Sicurezza (`proxy.ts`)

A causa dell'utilizzo di **Next.js 16**, il file standard `middleware.ts` è deprecato e sostituito da `proxy.ts` nella root del progetto → `proxy.ts`.

La funzione `proxy(request)` intercetta tutte le richieste HTTP corrispondenti al matcher ed esegue i seguenti passaggi di sicurezza:
0. **Esclusione del webhook Telegram e del cron**: le richieste su `/api/telegram/*` e `/api/cron/*` proseguono senza controlli, perché arrivano dai server di Telegram o da `pg_cron` di Supabase e non hanno cookie di sessione: verrebbero altrimenti redirette a `/landing`. Quei percorsi si autenticano da soli con il secret condiviso (`TELEGRAM_WEBHOOK_SECRET`, `CRON_SECRET`) → `proxy.ts`. Passano anche `/api/mcp`, che controlla la sua API key, e `/.well-known/*`, dove i client MCP cercano metadati OAuth che non ci sono: devono ricevere un 404, non la vetrina.
1. **Refresh della Sessione**: Recupera la sessione utente tramite `supabase.auth.getUser()` ed aggiorna i cookie di sessione per mantenere l'autenticazione attiva → `proxy.ts#L26`.
2. **Controllo Autenticazione & Redirect**:
   * Se l'utente **non è autenticato** e richiede una risorsa privata (qualsiasi rotta tranne `/landing` e `/login`), viene reindirizzato a `/landing` → `proxy.ts#L33`.
   * Se l'utente **è autenticato** e tenta di accedere a `/landing` o `/login`, viene reindirizzato alla home `/` → `proxy.ts#L40`.

Il matcher esclude i file statici che il browser chiede anche senza sessione: asset di Next, immagini, `manifest.webmanifest` e `sw.js` (lo script del service worker; un redirect lo renderebbe non registrabile).

---

## Confine Server/Client

Next.js App Router separa nettamente i componenti in base all'ambiente di esecuzione:

### Server Components (Default)
Caricano i dati direttamente sul server ed effettuano il rendering iniziale in HTML. Esempi:
* La pagina di dettaglio di una spesa `/spese/[id]` carica i dati della spesa e gli allegati via `getExpenseById` e `getExpenseAttachments` prima del rendering.

### Client Components (`'use client'`)
Gestiscono l'interattività e lo stato lato browser. Esempi:
* `ShoppingShell.tsx` → `app/(app)/lista/ShoppingShell.tsx`: Gestisce la spunta ottimistica (`useOptimistic`) con "Annulla" nel toast, barra rapida che non blocca il campo e i due fogli (modifica di un articolo, controllo scontrino).
* `HomeShell.tsx` → `components/HomeShell.tsx`: Compone Oggi. Il saldo che si accorcia scorrendo (`BalanceHero.tsx`) scrive solo una variabile CSS, senza ridisegnare React; la nuova spesa (`NuovaSpesaFab.tsx`) si apre a schermo intero e l'elenco si aggiorna soltanto dopo il salvataggio, con bozze ed errori che restano nel form.
* `ExpenseForm.tsx` → `app/(app)/spese/nuova/ExpenseForm.tsx`: Stato, bozza e salvataggio di una spesa nuova. L'aspetto e le scelte sono in `components/expense/ExpenseComposer.tsx`, condiviso con la modifica (`EditExpenseForm.tsx`).
