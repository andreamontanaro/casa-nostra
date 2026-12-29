# Superficie delle API (Assistente Chat e Bot Telegram)

Questa pagina descrive i due Route Handler di **Casa Nostra**: l'endpoint dell'Assistente IA usato dalla chat nell'app e il webhook del bot Telegram. Entrambi si appoggiano allo stesso motore condiviso → `lib/assistant/run.ts`.

---

## Endpoint `/api/assistant`

L'applicazione espone un singolo Route Handler Next.js per la chat con l'assistente IA. L'endpoint esegue logica di orchestrazione con Gemini ed esegue query o mutazioni di stato sul database tramite tool calling.

* **Route**: `/api/assistant` → `app/api/assistant/route.ts` (guscio sottile sopra `runAssistant`)
* **Metodo**: `POST`
* **Runtime**: Node.js (`export const runtime = 'nodejs'`)
* **Durata massima esecuzione**: 60 secondi (`export const maxDuration = 60`)

### Protezione ed Autenticazione
1. **Controllo Chiave API**: Se la variabile d'ambiente `GEMINI_API_KEY` non è configurata sul server, l'API risponde con stato `503 Service Unavailable`.
2. **Autenticazione Utente**: Esegue una chiamata a `getCurrentUser()`. Se non è presente una sessione Supabase attiva nei cookie della richiesta, risponde con stato `401 Unauthorized`.

---

## Modelli di Richiesta e Risposta

### Payload di Richiesta (JSON)
L'endpoint riceve un oggetto JSON contenente la cronologia della conversazione:
```json
{
  "messages": [
    { "role": "user", "text": "Aggiungi spesa di 12€ per la cena" },
    { "role": "model", "text": "Riepilogo la spesa... Confermi?" },
    { "role": "user", "text": "Sì, conferma." }
  ]
}
```
* `messages`: Array di messaggi con ruoli alternati (`user` / `model`) contenenti il testo della chat.

### Payload di Risposta (Streaming)
L'endpoint risponde con uno stream di testo in tempo reale (`ReadableStream`) con header `Content-Type: text/plain; charset=utf-8`.
Oltre al testo normale generato dal modello, lo stream può includere marcatori speciali (sentinelle) formati dal carattere nullo `\x00` per comunicare stati operativi al frontend senza sporcare la chat visiva:

1. **Sentinella di Aggiornamento della Pagina (`REFRESH_SENTINEL`)**
   * **Valore**: `\x00REFRESH\x00`
   * **Scopo**: Inviato al client quando una Server Action invocata dall'IA (creazione spesa) va a buon fine. Il frontend intercetta la sentinella e rinfresca la cache di Next.js in background.
2. **Sentinella dell'Azione Corrente (`ACTION_OPEN`/`ACTION_CLOSE`)**
   * **Valore**: Delimitato da `\x00ACTION\x00` e `\x00/ACTION\x00`
   * **Scopo**: Racchiude una frase che descrive l'operazione in corso (es. `\x00ACTION\x00Sto caricando lo scontrino...\x00/ACTION\x00`). Il client la estrae dal flusso e la mostra come loader testuale.

---

## Motore Condiviso (`runAssistant`)

La logica di conversazione non vive nel Route Handler ma in `lib/assistant/run.ts`, così può servire due canali diversi:

```typescript
runAssistant({
  messages,        // cronologia della conversazione
  userId,          // profilo per conto del quale l'assistente agisce
  db,              // client Supabase esplicito (il webhook passa quello service role)
  channel,         // 'app' | 'telegram': cambia le istruzioni di formato
  apiKey,
  onText,          // testo del modello, man mano che arriva
  onAction,        // frase di stato prima dell'esecuzione di uno strumento
  onExpenseCreated, // notifica che una spesa è stata davvero registrata
  onShoppingChanged // notifica che la lista della spesa è cambiata
})
```

Il Route Handler dell'app traduce le callback nelle sentinelle dello stream; il webhook Telegram accumula il testo e lo pubblica come singolo messaggio. `MAX_TURNS = 5` limita i cicli interni di tool calling.

---

## Istruzioni di Sistema (System Instructions)

La system instruction viene compilata dinamicamente prima di interrogare Gemini, iniettando lo stato corrente dell'applicazione → `lib/assistant/instructions.ts`:

* **Contesto Spese e Lista**:
  - Elenco dei profili utenti autorizzati (display name e ID) con indicazione del reddito superiore.
  - Saldo netto complessivo corrente ricavato dalla vista SQL (`v_user_open_balance`).
  - La data odierna in formato ISO (es. `2026-06-13`).
  - L'elenco completo delle spese registrate con i relativi ID, date, importi, categorie, regole di suddivisione e l'indicazione visiva se contengono un allegato (`📎scontrino`).
  - La **lista della spesa** aperta con gli ID di ogni articolo, tipo di prodotto, quantità e urgenza: così «cosa manca?» si risponde dal contesto, senza chiamare nessuno strumento, e spuntare un articolo non richiede prima di cercarlo.
  - Data e negozio dell'**ultimo controllo scontrino** e la lista di ciò che non è stato comprato con quello scontrino (dalla vista `v_shopping_missing_since_last_check`).

  Le query della lista sono avvolte in un `catch` che degrada a valore vuoto: se il modulo non è ancora migrato sul database, il contesto perde una sezione e l'assistente delle spese continua a funzionare.

---

## Firma dei Tool (Function Calling)

L'assistente è configurato per utilizzare il modello `Gemini 3.5 Flash` (o `gemini-flash-lite-latest` da configurazione) e supporta i seguenti strumenti:

### 1. Inserimento Spese (`create_expense`)
Dichiara a Gemini come inserire una spesa condivisa nel database → `lib/assistant/tools.ts`.
* **Regola**: Il modello deve riepilogare la spesa e attendere una conferma esplicita dell'utente prima di effettuare la chiamata a funzione.
* **Parametri**:
  * `amount` (`number`, Obbligatorio): Importo positivo.
  * `description` (`string`, Obbligatorio): Descrizione della spesa.
  * `category` (`string`, Obbligatorio): Una delle 7 categorie ammesse.
  * `paid_by` (`string`, Obbligatorio): L'UUID esatto dell'utente pagatore.
  * `split_rule` (`string`, Opzionale): default calcolato in base alla categoria. `full_other` mette l'intero importo a carico di chi non ha pagato (spesa personale anticipata per l'altra persona).
  * `custom_other_share` (`number`, Condizionale): Quota dell'altro utente se split rule è custom.
  * `expense_date` (`string`, Opzionale): Data in formato `YYYY-MM-DD`.
  * `action` (`string`, Obbligatorio): Descrizione testuale dell'azione (es. "Sto aggiungendo la bolletta...").

Alla creazione, oltre all'inserimento, il tool accoda la notifica nel gruppo Telegram: una spesa registrata dall'assistente è un movimento come gli altri → `lib/assistant/run.ts`.

### 2. Lettura Allegato Spesa (`get_attachments`)
Consente a Gemini di visionare e analizzare il file di uno scontrino → `lib/assistant/tools.ts`.
* **Flusso**:
  1. Gemini invoca `get_attachments` passando l'UUID della spesa.
  2. Il backend recupera i metadati dell'allegato e genera un URL firmato temporaneo di Supabase Storage.
  3. Scarica i byte dell'allegato in memoria dal bucket privato e li converte in formato Base64.
  4. Restituisce i dati multimodali a Gemini come parte di tipo `inlineData` contenente il buffer e il tipo MIME del file.

---

### 3. Lista della spesa (`add_shopping_items`, `mark_shopping_bought`, `remove_shopping_items`)
Strumenti di scrittura sulla lista → `lib/assistant/tools.ts`. A differenza dei tool delle spese, **non riscrivono la logica di dominio**: chiamano `lib/shopping/service.ts`, lo stesso modulo delle Server Action.
* `add_shopping_items({ items: [{ name, category, quantity?, urgency?, note? }] })`: Aggiunge più prodotti in una chiamata sola. **Senza giro di conferma**, a differenza di `create_expense`: aggiungere alla lista non muove soldi e si annulla con un tap, la conferma sarebbe solo un ostacolo fra «serve il latte» e il latte in lista. I doppioni non fanno fallire il resto: vengono riportati e basta.
* `mark_shopping_bought({ item_ids })`: Spunta gli articoli comprati (`bought_via = 'assistente'`).
* `remove_shopping_items({ item_ids })`: Toglie articoli **senza** segnarli comprati. Questo sì con conferma esplicita: elimina.

### 4. Controllo scontrino di una spesa (`check_expense_receipt`)
Confronta con la lista lo scontrino allegato a una spesa (`📎scontrino`), spunta ciò che risulta comprato e riporta cosa resta → `lib/assistant/run.ts`. Scarica l'allegato da `expense-attachments` e passa i byte a `runReceiptCheck`, che ne salva una copia nel bucket dei controlli.

Le tre operazioni di scrittura sulla lista, quando vanno a buon fine, invocano `onShoppingChanged`: nel Route Handler dell'app diventa la stessa `REFRESH_SENTINEL` usata per le spese, così la pagina sotto la chat si aggiorna.

---

## Endpoint `/api/sync`

`GET /api/sync` → `app/api/sync/route.ts` restituisce `{ version }`, l'impronta di `getDataVersion()` (`null` se una query fallisce). Protetto come ogni rotta privata: `proxy.ts` rimanda alla vetrina chi non ha sessione e le query passano dalla RLS. Risposta `no-store`.

Lo usa `SharedDataRefresh` per decidere se ricaricare la pagina: cinque query da una riga ciascuna al posto del render completo della pagina. È un Route Handler e non una Server Action di proposito: le Server Action dello stesso client vengono eseguite in fila, e un controllo periodico farebbe aspettare il salvataggio di una spesa.

---

## Endpoint `/api/energia`

`GET /api/energia` → `app/api/energia/route.ts` restituisce la lettura per la schermata Energia, un `EnergySnapshot` (`lib/energy/readings.ts`):

```json
{
  "status": "ok",
  "realtime": { "watts": 526, "limitKw": 3 },
  "realtimeAt": "2026-10-15T16:02:11.000Z",
  "details": {
    "days": [{ "date": "2026-10-08", "kwh": 11.658 }, { "date": "2026-10-09", "kwh": 5.762 }],
    "weekKwh": 56.513,
    "previousWeekKwh": 56.907,
    "appliances": [{ "code": "fridge", "name": "Frigorifero", "kwh": 10.271 }],
    "plugOnline": true,
    "notices": [{ "at": "2026-10-09T13:00:29Z", "type": "provider_disconnection", "title": "Interruzione di fornitura elettrica", "text": "…" }]
  },
  "detailsAt": "2026-10-15T15:40:00.000Z",
  "history": { "points": [{ "at": "2026-10-19T09:22:44Z", "watts": 165 }, { "at": "2026-10-19T09:23:44Z", "watts": 180 }], "peakWatts": 1671 },
  "historyAt": "2026-10-19T15:21:02.000Z",
  "retryAt": null
}
```

* **`status`**: `ok`; `spento` (mancano le credenziali Fastweb); `captcha` o `rifiutato` (niente login fino a `retryAt`); `errore` (Fastweb non ha risposto come previsto, o manca la configurazione: si restituisce l'ultima lettura, HTTP 503 se non c'è nemmeno quella). La schermata mostra l'ultima lettura attenuata con l'ora e una riga che spiega quando riprova.
* **Protezione**: dietro `proxy.ts` come ogni rotta privata; la rotta ricontrolla l'utente con `getCurrentUser()` prima di creare il client service role, l'unico che legge `energy_fastweb_state`. Risposta `no-store`, runtime Node, `maxDuration` 30 s (il caso lento è sessione scaduta → login → pagina Power Control, circa 4 s per passo).
* **Cache**: la potenza si rilegge da Fastweb al massimo ogni 10 s, la serie delle ultime 6 ore ogni minuto, i dettagli ogni 30 minuti; nel frattempo risponde la riga salvata. Due telefoni aperti sulla schermata fanno una sola chiamata a Fastweb.
* **`?storia=<historyAt>`**: il client dice quale serie ha già. Se è ancora quella, `history` manca dalla risposta (non `null`: manca) e il client tiene la sua; la serie, circa 15 KB, viaggia così una volta al minuto invece che a ogni giro da 15 s. Il confronto è sull'istante, non sul testo (Postgres e JavaScript scrivono la stessa ora in due modi).
* **Formato**: `days` sono i 7 giorni interi prima di oggi; i kWh sono arrotondati al Wh. Come si leggono le risposte di Fastweb è in `07-integrations.md`; la modalità diagnostica usata per scriverli (`/api/energia?forma=1`, mai in produzione: la forma delle risposte senza dati personali) è nel commit `4364c98` e si può rimettere per il tempo di una prova su un'anteprima.

---

## Endpoint `/api/cron/abbonamenti`

La sveglia oraria degli abbonamenti → `app/api/cron/abbonamenti/route.ts`.

* **Metodo**: `GET`, chiamato da `pg_cron` di Supabase con `pg_net` al minuto 2 di ogni ora (job `casa-nostra-abbonamenti`, BLOCCO 2 di `docs/migrations/2026-11-05_abbonamenti.sql`). Funziona anche con Vercel Cron, che manda lo stesso header, ma sul piano Hobby Vercel accetta solo un cron al giorno: per questo la sveglia sta su Supabase.
* **Runtime**: Node.js — `maxDuration = 30`.
* **Esclusione dall'autenticazione**: `proxy.ts` lascia passare `/api/cron/*`.
* **Protezione**: header `Authorization: Bearer <CRON_SECRET>`, confrontato a tempo costante. Senza `CRON_SECRET` risponde `503` e non fa niente (modulo spento); con un secret sbagliato `401`. Il client service role si crea solo dopo il controllo.
* **Risposta**: `{ status: 'early', today, hour, notifyHour }` prima dell'ora scelta, altrimenti `{ status: 'ok', today, charged, reminded, failed }` (solo conteggi). `500` se il database non risponde.

---

## Endpoint `/api/mcp`

Il server MCP (Model Context Protocol) per gli agenti AI → `app/api/mcp/route.ts`, guscio sopra `lib/mcp/server.ts`.

* **Trasporto**: Streamable HTTP senza stato, con `createMcpHandler` di `@modelcontextprotocol/server`: ogni richiesta costruisce il suo server. Risponde sia ai client della revisione 2026-07-28 sia a quelli del 2025; `GET` e `DELETE` danno `405`, gli stream `subscriptions/listen` sono rifiutati (terrebbero occupata una funzione).
* **Runtime**: Node.js — `maxDuration = 60`.
* **Protezione**: `Authorization: Bearer cn_…`, controllata prima di tutto (`lib/mcp/auth.ts`). `401` se manca, è sbagliata o revocata; `503` se il database non risponde o manca la tabella. Il client service role arriva ai tool solo dopo.
* **HTTPS**: lo dà Vercel. Negli agenti va scritto sempre l'indirizzo `https://`: con `http://` la chiave viaggerebbe in chiaro prima del redirect.

**Lettura** (tutte le chiavi): `get_overview` (persone, id, saldo), `list_expenses` (filtri e pagine), `get_spending_summary` (totali per categoria), `get_expense_receipts` (link di un'ora), `list_settlements`, `list_subscriptions`, `list_shopping_items`, `get_chores`, `get_energy` (ultima lettura salvata, non chiama mai Fastweb).

**Scrittura** (solo con `can_write`; altrimenti non compaiono nemmeno nell'elenco): `create_expense`, `delete_expense`, `add_shopping_items`, `mark_shopping_bought`, `remove_shopping_items`, `add_chore`, `delete_chore`.

* Spese e lista passano dagli stessi esecutori dell'assistente (`lib/assistant/run.ts`, canale `mcp`), con le stesse notifiche Telegram; le faccende da `lib/chores/service.ts`, senza notifiche.
* `create_expense` rifiuta una spesa con stesso importo, data e descrizione di una già registrata, a meno di `allow_duplicate`: un agente che riprova dopo un timeout non la registra due volte.
* **Il conguaglio non c'è**, per scelta: vuole la conferma di una persona nell'app.
* La conferma prima di creare o eliminare è chiesta all'agente nelle istruzioni e nelle annotazioni dei tool: è una richiesta, non un vincolo. Il vincolo è la chiave di sola lettura.

---

## Endpoint `/api/telegram/webhook`

Riceve gli aggiornamenti del bot Telegram: notifiche in uscita a parte, è il punto d'ingresso dell'assistente nel gruppo dei due conviventi.

* **Route**: `/api/telegram/webhook` → `app/api/telegram/webhook/route.ts`
* **Metodo**: `POST` (chiamato dai server di Telegram, non dal browser)
* **Runtime**: Node.js — `maxDuration = 60`
* **Esclusione dall'autenticazione**: `proxy.ts` lascia passare `/api/telegram/*` senza il redirect degli utenti non autenticati.

### Protezione
1. **Secret dell'update**: si confronta l'header `X-Telegram-Bot-Api-Secret-Token` con `TELEGRAM_WEBHOOK_SECRET`; se non combacia la risposta è `403`, se il secret non è configurato è `500` (meglio muto che aperto).
2. **Chat ammesse**: solo il gruppo di `TELEGRAM_CHAT_ID` e le chat private con il bot.
3. **Identità**: l'assistente agisce per conto del profilo con `telegram_user_id` corrispondente al mittente. Un account non collegato riceve solo le istruzioni per collegarsi.

### Ciclo di elaborazione
1. Verifica secret, chat e condizioni di intervento (comando, menzione, risposta al bot, chat privata, oppure sempre con `TELEGRAM_REPLY_MODE=all`).
2. Risponde subito `200 {"ok":true}` e prosegue in `after()`: Gemini può impiegare decine di secondi e Telegram ripeterebbe l'update.
3. `claimUpdate` inserisce il messaggio in `telegram_messages` — l'`update_id` UNIQUE fa da lucchetto contro i doppioni.
4. Comandi diretti (`/id`, `/aiuto`, `/saldo`, `/conguaglio`, `/lista`, `/scontrino`) rispondono senza interpellare Gemini.
5. Altrimenti: `sendChatAction('typing')`, ricostruzione della cronologia, `runAssistant({ channel: 'telegram' })`, conversione Markdown → HTML e invio nel gruppo.

### Scontrini inviati in chat
Il webhook accetta anche foto e documenti (immagini o PDF), non solo testo:
* La **didascalia** di una foto vale quanto il testo, quindi decide come sempre `shouldReply`: nel gruppo serve una menzione, un comando o una risposta al bot (in chat privata basta la foto; con `TELEGRAM_REPLY_MODE=all` basta la foto anche nel gruppo). È la scelta che tiene il bot silenzioso davanti a una foto qualsiasi nel gruppo.
* `/scontrino` **in risposta** a una foto già inviata la ripesca da `reply_to_message`: è la strada per controllare uno scontrino mandato prima.
* Delle più risoluzioni in cui Telegram consegna una foto si prende sempre la più grande: su uno scontrino la differenza fra leggere `LT PS 1L` e non leggere niente è tutta lì.
* Il file si scarica con `downloadTelegramFile` (`getFile` + endpoint dei file) e finisce in `runReceiptCheck` con `source = 'telegram'` e `createExpense: true`: chi manda lo scontrino nel gruppo si aspetta che la spesa risulti, non di doverla ribattere nell'app (dettagli e casi di rinuncia in `03-services.md`).
* La risposta nel gruppo riporta la spesa registrata (con saldo aggiornato e link per modificarla), gli articoli spuntati e quelli che mancano ancora; **nessuna notifica separata**, sarebbe la stessa cosa detta due volte nella stessa chat.

### Payload di risposta
Sempre `200` con `{"ok": true}` quando l'update è accettato (elaborato o volutamente ignorato): a Telegram interessa solo che la consegna sia andata a buon fine. Gli esiti per l'utente arrivano come messaggi nella chat, non nel corpo della risposta.
