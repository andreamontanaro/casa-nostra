# Configurazione ed Environment

Questa pagina documenta le variabili d'ambiente necessarie all'applicazione, le impostazioni dei bucket e le costanti configurate per la gestione dei limiti applicativi.

---

## Variabili d'Ambiente (Environment Variables)

Le variabili d'ambiente dell'applicazione sono configurate nel file di ambiente locale `.env.local` → `.env.local`.

### Variabili Client-Side (Prefisso `NEXT_PUBLIC_`)
Queste variabili sono incluse nel bundle JavaScript client-side e sono accessibili sia nel browser che sul server.

* `NEXT_PUBLIC_SUPABASE_URL` → `lib/supabase/browser.ts#L6`:
  - **Tipo**: Stringa (URL).
  - **Scopo**: L'endpoint API del progetto Supabase per le chiamate REST, GraphQL e Storage.
* `NEXT_PUBLIC_SUPABASE_ANON_KEY` → `lib/supabase/browser.ts#L7`:
  - **Tipo**: Stringa (JWT).
  - **Scopo**: La chiave API pubblica "Anon" di Supabase. Viene inviata negli header delle richieste HTTP per attivare la Row Level Security (RLS) sul database.

### Variabili Server-Side (Segrete)
Queste variabili non hanno il prefisso `NEXT_PUBLIC_`, sono mantenute esclusivamente sul server Node.js e non vengono mai esposte al browser.

* `GEMINI_API_KEY` → `app/api/assistant/route.ts`, `app/api/telegram/webhook/route.ts`:
  - **Tipo**: Stringa (Chiave API Google AI Studio).
  - **Scopo**: Credenziale segreta per autenticare le chiamate verso le API di Google Gemini. Serve sia alla chat dentro l'app sia all'assistente su Telegram.
* `GEMINI_MODEL` → `lib/assistant/run.ts`:
  - **Tipo**: Stringa (Codice modello).
  - **Scopo**: Identifica la versione del modello di Gemini da instanziare (es. `gemini-2.5-flash` o `gemini-1.5-flash`).
  - **Default**: Se non definita, l'applicazione utilizza come fallback `'gemini-flash-lite-latest'`.

* `SUPABASE_SERVICE_ROLE_KEY` → `lib/supabase/service.ts`:
  - **Tipo**: Stringa (JWT service role di Supabase).
  - **Scopo**: Consente al webhook Telegram — che riceve richieste dai server di Telegram, senza cookie di sessione — di leggere e scrivere sul database **bypassando RLS**, e al modulo Energia di leggere la sessione MyFastweb, che nessun utente può leggere. Usata esclusivamente da `createServiceClient()`; non deve mai raggiungere il browser. Serve anche nelle anteprime (Preview) per provare Energia lì.

### Variabili dell'Integrazione Telegram
Se `TELEGRAM_BOT_TOKEN` o `TELEGRAM_CHAT_ID` non sono impostate, l'integrazione è considerata spenta e l'app si comporta esattamente come prima (nessuna notifica, nessun webhook attivo) → `lib/telegram/config.ts`.

* `TELEGRAM_BOT_TOKEN`: token del bot rilasciato da @BotFather. Obbligatorio.
* `TELEGRAM_CHAT_ID`: id della chat di gruppo in cui il bot pubblica le notifiche (numero negativo per i gruppi). Obbligatorio.
* `TELEGRAM_WEBHOOK_SECRET`: stringa casuale condivisa con Telegram in fase di `setWebhook` e verificata sull'header `X-Telegram-Bot-Api-Secret-Token` a ogni update. Senza, il webhook risponde `500` e non elabora nulla → `app/api/telegram/webhook/route.ts`.
* `TELEGRAM_BOT_USERNAME`: username del bot senza `@`; serve a riconoscere le menzioni nel gruppo e a scartare i comandi indirizzati ad altri bot.
* `TELEGRAM_REPLY_MODE`: `mention` (default) oppure `all`. Determina quando l'assistente interviene nel gruppo.
* `NEXT_PUBLIC_SITE_URL`: URL pubblico dell'app, usato per rendere assoluti i link nei messaggi Telegram (senza, i link vengono omessi).

La procedura completa di configurazione è in `docs/telegram-setup.md`.

### Variabili dell'Integrazione Fastweb (Energia)
Senza tutte e due l'integrazione è spenta: la schermata Energia dice che il collegamento non è configurato e nessuna richiesta parte verso Fastweb → `lib/energy/config.ts`.

* `FASTWEB_USERNAME`: username di MyFastweb (lo stesso del sito).
* `FASTWEB_PASSWORD`: password di MyFastweb. Su Vercel come variabile **Sensitive**. Serve anche a derivare la chiave che cifra la sessione salvata: cambiarla invalida la sessione e fa rifare il login, che è quello che si vuole.

**Attivazione**: eseguire `docs/migrations/2026-10-15_energia.sql` nell'editor SQL di Supabase (crea la riga di `energy_fastweb_state`), poi impostare le due variabili e `SUPABASE_SERVICE_ROLE_KEY` nell'ambiente Vercel (Production, e Preview per provarla in anteprima) e ridistribuire. Se Fastweb chiede il captcha la schermata lo dice e non riprova per 6 ore: non c'è niente da sbloccare a mano.

### Abbonamenti (cron orario)
Senza `CRON_SECRET` la rotta `/api/cron/abbonamenti` risponde `503` e nessuna spesa si registra da sola: la schermata Abbonamenti funziona, ma resta un elenco.

* `CRON_SECRET`: stringa casuale lunga (es. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`, che funziona anche su Windows dove `openssl` di solito manca), su Vercel come variabile **Sensitive** in Production. È anche quella che `pg_cron` manda nell'header `Authorization: Bearer …`. Serve anche `SUPABASE_SERVICE_ROLE_KEY`; per notifiche e promemoria serve Telegram configurato.

**Attivazione**: (1) BLOCCO 1 di `docs/migrations/2026-11-05_abbonamenti.sql` nell'editor SQL di Supabase; (2) `CRON_SECRET` su Vercel e ridistribuire; (3) in Supabase, Database → Extensions, attivare `pg_cron` e `pg_net`; (4) BLOCCO 2 della stessa migrazione, con l'URL dell'app e il secret al posto dei segnaposto (finiscono nel Vault di Supabase, non nel testo del job). Verifica: `select * from cron.job_run_details order by start_time desc limit 5;` e le risposte in `net._http_response` (`status: early` prima dell'ora scelta, `ok` dopo).

Costanti → `lib/subscriptions/schedule.ts`: `REMINDER_DAYS_BEFORE = 3`, `CATCH_UP_DAYS = 40` (quanto indietro si recuperano gli addebiti se il cron è rimasto fermo), `INTERVAL_OPTIONS = [1, 2, 3, 6, 12]` (le stesse del vincolo sul database: lo verifica `tests/subscriptions.test.mjs`).

### Agenti AI (server MCP)
Nessuna variabile nuova: serve `SUPABASE_SERVICE_ROLE_KEY`. Senza chiavi create nessuno entra.

**Attivazione**: (1) `docs/migrations/2026-12-29_mcp.sql` nell'editor SQL di Supabase; (2) pubblicare; (3) Impostazioni › Agenti AI, creare una chiave per ogni agente e copiarla. Per esempio, in Claude Code:

```bash
claude mcp add --transport http casa-nostra https://<dominio>/api/mcp --header "Authorization: Bearer cn_..."
```

Gli altri client vogliono gli stessi due dati: l'indirizzo e l'header `Authorization`. Non c'è OAuth: un client che accetta solo quello non si collega.

---

## Limiti Applicativi e Costanti di Configurazione

I limiti sui file caricabili e sul funzionamento dell'assistente IA sono definiti a livello di codice nelle costanti dei rispettivi moduli.

### Allegati Spese (`expense_attachments`)
Limiti configurati per il caricamento di scontrini e ricevute delle spese condivise → `lib/attachments.ts`:
* `ATTACHMENTS_BUCKET = 'expense-attachments'`: Nome del bucket di storage privato → `lib/attachments.ts#L3`.
* `MAX_FILES = 5`: Numero massimo di allegati associabili a una singola spesa → `lib/attachments.ts#L5`.
* `MAX_SIZE_BYTES = 10 * 1024 * 1024` (10 MB): Dimensione massima consentita per ciascun file → `lib/attachments.ts#L6`.
* `ACCEPTED_MIME = ['image/jpeg', 'image/png', 'application/pdf']`: Formati file accettati (JPG, PNG e file PDF) → `lib/attachments.ts#L8-L12`.

### Scontrini della Lista della Spesa (`shopping_receipt_checks`)
Limiti del controllo scontrino → `lib/shopping/receipts.ts`:
* `RECEIPTS_BUCKET = 'shopping-receipts'`: Bucket privato, **separato** da quello degli allegati delle spese: uno scontrino controllato non è l'allegato di una spesa, e cancellare una spesa non deve portarsi via la prova di un controllo.
* `MAX_RECEIPT_SIZE_BYTES = 10 * 1024 * 1024` (10 MB).
* `ACCEPTED_RECEIPT_MIME = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']`: WEBP in più rispetto agli allegati, perché è quello che producono alcune fotocamere Android.
* **Pathing**: `YYYY/MM/{uuid}.ext` — raggruppare per mese tiene navigabile il bucket dal pannello Supabase senza interrogare il database.

### App installata (PWA)
Il manifest è un file statico → `public/manifest.webmanifest`:
* **Colori**: `theme_color` è lo sfondo del tema chiaro (`#f1f4f2`, come `THEME_COLOR_LIGHT` in `lib/theme.ts`: lo verifica `tests/pwa.test.mjs`, insieme ai colori della pagina offline in `public/sw.js`); la barra di sistema del tema scuro la gestisce il `themeColor` del viewport in `app/layout.tsx`. `background_color` è invece il verde quasi nero attorno all'icona (`#0c1d15`, lo stesso `background` di `lib/splash-screens.json`): è il fondo della schermata di avvio di Android, che così continua in quella della pagina.
* **Icone** (dal 2 novembre 2026, su richiesta, da un'immagine raster): PNG 192/512 con gli angoli trasparenti, una PNG `maskable` a tutta pagina con il disegno nella zona sicura, e `apple-touch-icon.png` (180 px, senza trasparenza: iOS riempie di nero gli angoli trasparenti). La sorgente unica è `scripts/icon-source.webp`, una piastrella arrotondata su fondo scuro: `node scripts/generate-icons.mjs` (usa `sharp`, già presente come dipendenza di Next) la ritaglia, toglie gli angoli per le icone normali e per quelle a tutta pagina rimpicciolisce il disegno allungando lo sfondo della piastrella fino ai bordi. Da lì escono anche `app/favicon.ico` (PNG a 16, 32 e 48 px in un contenitore ICO), le icone delle scorciatoie e la schermata di avvio (sotto): nessuna va ritoccata a mano. Se cambia l'immagine, vanno rimisurati `TILE`, `RADIUS` e `CONTENT` nello script. Su iPhone icona e immagini di avvio si leggono solo quando si aggiunge l'app alla schermata Home: per vederle nuove va tolta e rimessa.
* **Schermata di avvio**: all'apertura dell'app installata, al posto dello schermo vuoto e poi degli scheletri, si vede l'icona al centro su `#0c1d15` con un indicatore di caricamento sotto. Prima che arrivi la pagina la disegna il sistema: su Android dal `background_color` e dall'icona, su iOS dalle `apple-touch-startup-image` (`public/splash/`, una PNG per ogni misura di iPhone in `lib/splash-screens.json`, collegate da `appleWebApp.startupImage` in `app/layout.tsx`; un iPhone con misure nuove va aggiunto lì e rigenerato). Poi continua `components/AppSplash.tsx`, nella stessa posizione: la accende lo script nell'`<head>` solo in `display-mode: standalone` (nel browser no) e la spegne a `DOMContentLoaded`, che con lo streaming arriva quando la pagina è completa (al più dopo 8 s). Lo stato è `data-splash` su `<html>`, come `data-theme`.
* **Scorciatoie** (`shortcuts`, pressione lunga sull'icona su Android): "Nuova spesa" (`/spese/nuova`) e "Lista della spesa" (`/lista`), con icone 96×96.
* **Condivisione** (`share_target`, Android): l'app compare fra le destinazioni di "Condividi" per foto e PDF (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`, gli stessi del controllo scontrino). Il POST va a `/condividi`, dove lo intercetta `public/sw.js`.
* **Installazione**. Il layout monta `components/AppInstall.tsx` anche sulle pagine pubbliche. Il controllo nel login e in Impostazioni › «Solo su questo telefono» propone il prompt nativo quando disponibile, altrimenti mostra i passi per Safari su iOS/iPadOS e per il menu su Android. Scompare in modalità standalone. Il manifest permette anche la rotazione. Servire su HTTPS o localhost.
* **Service worker**. In produzione `public/sw.js` copre `/`. Una volta attivo sostituisce la vecchia registrazione specifica di `/condividi`, che rimane lo scope di sviluppo. Il worker usa la rete per le navigazioni GET dello stesso sito. Se la rete fallisce, restituisce una pagina italiana autonoma con «Riprova» e ricarica l’URL alla riconnessione. Nessuna cache di saldi, documenti o risposte API. I redirect di autenticazione e gli errori HTTP restano quelli del server. I salvataggi richiedono rete e non vengono accodati.
* **Scontrini Android**. Il solo POST gestito dal worker resta `/condividi`. La Cache Storage temporanea (`casa-nostra-condivisi`, chiave `/condiviso/scontrino`) è condivisa con `lib/share-target.ts`, che toglie il file quando lo legge. Il test `tests/pwa.test.mjs` controlla manifest, immagini, navigazione offline e passaggio del file.

### Assistente IA Chat (`/api/assistant`)
Parametri di esecuzione dell'assistente, condivisi tra la chat nell'app e il bot Telegram → `lib/assistant/run.ts`, `app/api/assistant/route.ts`:
* `MAX_TURNS = 5` → `lib/assistant/run.ts`: Numero massimo di turni interni di chiamata a funzione che l'assistente IA può risolvere in una singola richiesta HTTP prima di forzare l'uscita (previene loop infiniti di tool-calling).
* `maxDuration = 60` → `app/api/assistant/route.ts`: Timeout massimo del serverless handler (60 secondi), allineato ai limiti massimi di runtime delle funzioni Vercel/Next.js Pro.
* `runtime = 'nodejs'` → `app/api/assistant/route.ts`: Configurazione del runtime Node.js, necessaria per consentire le operazioni di I/O (conversione buffer file e download di allegati) richieste dall'SDK Gemini.

### Bot Telegram (`/api/telegram/webhook`)
Costanti che governano la memoria conversazionale del bot → `lib/telegram/conversation.ts`:
* `HISTORY_LIMIT = 20`: numero massimo di messaggi recuperati come contesto per l'assistente.
* `HISTORY_WINDOW_MINUTES = 180`: finestra temporale entro cui un messaggio è ancora considerato parte della conversazione in corso.
* `RETENTION_DAYS = 30`: oltre questa soglia le righe di `telegram_messages` vengono eliminate.
* `CHUNK_LENGTH = 3500` → `lib/telegram/format.ts`: soglia oltre la quale un messaggio viene spezzato, con margine rispetto al limite di 4096 caratteri di Telegram.
* `TIMEOUT_MS = 8000` → `lib/telegram/api.ts`: timeout delle chiamate all'API di Telegram.
