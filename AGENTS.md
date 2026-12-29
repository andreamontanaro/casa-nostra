<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# AGENTS.md — Casa Nostra

Questo file ti serve da briefing prima di scrivere codice. Prima di avviare modifiche, fai sempre riferimento alla **Wiki dello Sviluppatore** in `docs/wiki/00-index.md` per una comprensione completa del sistema senza leggere il codice sorgente.

I documenti di riferimento e le guide del progetto sono:
- `docs/Casa_Nostra_Requisiti_MVP.docx` — requisiti funzionali completi
- `docs/casa_nostra_schema.sql` — schema Supabase definito e applicato
- `docs/wiki/00-index.md` — Wiki dello Sviluppatore (Architettura, Modelli, Servizi, API, Accesso Dati, Pattern)
- `docs/telegram-setup.md` — guida alla configurazione del bot Telegram (notifiche, assistente nel gruppo, scontrini inviati in chat)

Leggili prima di iniziare. Questo file riassume le cose più importanti e aggiunge convenzioni tecniche e raccomandazioni pratiche.

## Cosa stiamo costruendo

Casa Nostra è un'app web mobile-first per due persone conviventi che vogliono gestire le spese di casa in modo trasparente. L'idea è semplice: ogni spesa inserita nell'app è, per definizione, condivisa. Esistono due sole regole di divisione: 50/50 per l'affitto, e 60/40 per tutto il resto (dove il partner con reddito maggiore paga il 60%). L'app mostra in ogni momento chi deve quanto all'altro — il "saldo" — e permette di chiudere tutto con un "conguaglio" quando uno dei due bonifica all'altro la differenza.

È pensata esclusivamente per due utenti fissi. Non serve un sistema di registrazione pubblico: i due account vengono creati manualmente in Supabase prima del primo avvio.

## Stack tecnico

Il progetto è inizializzato con lo stack seguente (verificato nel `package.json` → `package.json`):
- **Next.js** 16.2.4 (App Router, compiler Turbopack)
- **React** 19.2.4
- **Tailwind CSS** v4.0.0 (configurazione via CSS in `app/globals.css` tramite `@theme`)
- **Supabase** (Postgres + Auth + Storage via `@supabase/ssr` 0.10.2 e `@supabase/supabase-js` 2.103.3)
- **Google Gemini SDK** (`@google/genai` 2.7.0) per l'assistente IA chat
- **TypeScript** abilitato

## Regole di dominio (le più importanti)

Le regole di business sono già codificate nel database, ma l'app deve rispettarle coerentemente anche lato client.

**Default della regola di divisione all'inserimento.** Quando l'utente sceglie la categoria `affitto`, il default proposto è `fifty_fifty`; per ogni altra categoria il default è `sixty_forty`. Il default deve sempre essere modificabile dall'utente prima del salvataggio.

**Spesa a carico di una persona.** Dal 19 ottobre 2026, su richiesta, esiste anche la regola `full_other`: l'intero importo va a chi **non** ha pagato (una spesa personale anticipata per l'altra persona, es. Andrea paga la farmacia di Fede). È sempre l'altra persona rispetto a `paid_by`: non c'è una colonna per sceglierla. Non è mai un default e i suggerimenti di descrizione non la ricopiano, perché non portano chi aveva pagato. Le quote le calcola `v_expense_shares`, come per le altre regole.

**Spese future.** Le spese datate dopo oggi (di solito bollette inserite appena arriva l'importo, con la data dell'addebito) stanno in cima a Oggi e a Spese, nella sezione **«In arrivo»**: dal 23 dicembre 2026 è un elenco solo, insieme agli abbonamenti con l'addebito vicino (`components/UpcomingList.tsx`, `lib/arrivals.ts`). Dal 13 novembre 2026, su richiesta, una spesa futura **entra nel saldo il giorno della sua data**, a meno che non si scelga di contarla subito (`expenses.count_early`, default `false`: si sceglie toccando la riga, in `components/ArrivalSheet.tsx`, o nel form quando la data è futura). La regola è una sola, sul database: `v_expense_shares.in_balance` (aperta e non futura in attesa, giorno Europe/Rome), che usano `v_user_open_balance`, `register_settlement` (chiude solo le spese nel saldo: una futura in attesa resta aperta e arriva nel conguaglio dopo la sua data) e le query dell'app. Non rifare il confronto delle date lato client per decidere cosa pesa: `waitsForDate` in `lib/upcoming-expenses.ts` serve solo a mostrarlo. Migrazione: `docs/migrations/2026-11-13_spese_future_nel_saldo.sql`.

**Abbonamenti in arrivo.** Dal 5 novembre 2026, su richiesta, la home mostra gli abbonamenti attivi con il prossimo addebito ancora da registrare fra oggi e 4 giorni (`HOME_UPCOMING_DAYS` e `dueWithin` in `lib/subscriptions/schedule.ts`, lettura `getUpcomingSubscriptions`), nella stessa sezione «In arrivo» delle spese future. Non sono spese: non pesano sul saldo finché il cron non le registra, o finché non si anticipa l'addebito (un tocco sulla riga). Se la lettura fallisce restano solo le spese future.

**Calcolo del saldo.** Non calcolarlo lato client sommando le spese a mano. Esiste già la vista `v_user_open_balance` che fa tutto: per ogni utente restituisce `total_anticipated`, `total_owed` e `net_position`. Il saldo da mostrare in home è semplicemente il valore assoluto di uno dei due `net_position`, con l'indicazione di chi deve a chi (chi ha `net_position` positivo è in credito, l'altro gli deve soldi).

**Conguaglio.** Non scrivere logica transazionale custom. Esiste la funzione RPC `register_settlement(p_notes text)` che in un'unica transazione crea la riga in `settlements` e marca tutte le spese aperte come saldate. Chiamala con `supabase.rpc('register_settlement', { p_notes: ... })`. Solleva un'eccezione se il saldo è zero, quindi gestisci quel caso a monte disabilitando il bottone.

**Spesa aperta vs saldata.** Una spesa è "aperta" quando `settlement_id IS NULL`, "saldata" altrimenti. Solo le aperte entrano nel saldo corrente. Le saldate restano nello storico, visibili ma con stato distinto.

**Validazioni.** Lo schema ha già i check constraints giusti (importo > 0, descrizione non vuota, `from_user_id <> to_user_id`, ecc.) e ha RLS attivo su tutte le tabelle. Non duplicare questi vincoli lato client come se fossero la sicurezza — però fai comunque validazione lato form per dare una UX decente: feedback immediato, niente submit che falliscono al round-trip.

## Autenticazione

Gestita interamente da Supabase Auth. I due utenti sono creati manualmente dal pannello Supabase e i rispettivi record in `public.profiles` sono inseriti a mano (vedi sezione 9 dello schema SQL). Non devi implementare signup né reset password — solo login.

L'integrazione usa il pacchetto `@supabase/ssr`. I client sono in `lib/supabase/` (browser e server). Il middleware di refresh sessione e reindirizzamento degli utenti non autenticati è implementato in `proxy.ts` (Next.js 16 sostituisce `middleware.ts` con `proxy.ts`).

## Architettura ed Organizzazione

L'architettura del progetto è documentata dettagliatamente in `docs/wiki/01-architecture.md`. 

L'applicazione segue la struttura standard di Next.js App Router:
- **Routing**: `/login` (pubblica), `/landing` (pubblica), `/` (privata), `/spese` (storico privata), `/conguaglio` (conguaglio privata), più i moduli `/lista`, `/faccende`, `/energia`, `/abbonamenti`, `/saldo` (dettagli del saldo), `/statistiche`, `/impostazioni`.
- **Mutazioni**: Implementate tramite Server Actions in `app/actions/`.
- **Query**: Caricate nei Server Component tramite funzioni di utility in `lib/queries.ts` e `lib/queries-cars.ts`.
- **Interattività**: Isolata nei Client Component (es. `HomeShell.tsx`, `ExpenseForm.tsx`).

## Stile grafico e UI

L'app è mobile-first, comoda con una sola mano, e segue lo **UI kit di dicembre 2026** (approvato e portato nell'app il 23 dicembre): superfici piene, neutri, un colore per persona, una cifra grande e una azione principale per schermata. Ha sostituito il «liquid glass»: niente sfocature, riflessi o gradienti. Principi, token e componenti sono in `docs/wiki/08-patterns.md`: leggila prima di disegnare qualcosa.

Alcune linee guida concrete:

**Tipografia.** Manrope locale per l’interfaccia, Bricolage Grotesque locale per titoli e cifre grandi (`font-display`). Fallback system font stack. Vedi `docs/wiki/08-patterns.md`.

**Touch target.** Minimo 44px (linea guida iOS) / 48dp (Android). Con Tailwind, `h-11` è il minimo ragionevole per bottoni e row tappabili.

**Safe area e tastiera.** iOS ha notch e home indicator, Android ha la gesture bar: tutto quello che è fisso rispetta `env(safe-area-inset-*)`, anche con il telefono di traverso. In fondo allo schermo usa `--safe-bottom`, `--dock-clearance` e `--strip-clearance` (`app/globals.css`), che si azzerano a tastiera aperta. Un campo di testo ha almeno 16 px di carattere, altrimenti iOS ingrandisce la pagina. Ogni schermata nuova va provata a 320, 360 e 390 px, di traverso e con la tastiera aperta.

**Colori.** Neutri uguali per tutti e **un colore per persona**, scelto in Impostazioni fra cinque (Menta, Lavanda, Oceano, Lampone, Ambra) e salvato su `profiles.color`, così lo vede anche l'altro telefono; i due sono sempre diversi (indice unico). Il colore dice di chi è una cosa: il riquadro dell'icona di una spesa ha quello di chi ha pagato, il proprio lato è nel tono pieno (`accent`), l'altro nel tono medio (`accent-mid`). Le righe diagonali (`.hatch`) vogliono dire solo «devi». Chi ha quale colore lo decide solo `personColors` in `lib/theme.ts`; per vestire un pezzo con il colore di un'altra persona basta `data-accent` su quell'elemento. Un colore nuovo va aggiunto insieme in `lib/theme.ts`, in `app/globals.css` e nel vincolo della colonna — lo verifica `tests/theme.test.mjs`. Non c'è un rosso: errori, urgenze ed eliminazioni usano `--warning`, sempre con le parole accanto. Tema chiaro, scuro o automatico, scelto sul dispositivo. Migrazione: `docs/migrations/2026-12-23_colore_persona.sql`; senza la colonna l'app funziona con i colori di partenza (menta a chi paga il 60%, lavanda all'altra persona).

**Componenti.** Ti consiglio di valutare [shadcn/ui](https://ui.shadcn.com) — componenti copia-incolla basati su Radix e Tailwind, accessibili e stilabili. Si sposano bene con il look neutro descritto sopra. Non è un obbligo: Tailwind puro va benissimo. Questa è una raccomandazione mia.

**Feedback.** Ogni salvataggio, eliminazione o conguaglio deve dare feedback visivo immediato (toast, cambio stato del bottone, loading). Le azioni distruttive — eliminazione di una spesa e conferma di un conguaglio — richiedono sempre una seconda conferma tramite dialog. Questo è nei requisiti.

**Lingua e formati.** Tutta l'UI in italiano. Importi in euro con due decimali e separatore virgola: `Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' })`. Date in formato italiano con `Intl.DateTimeFormat('it-IT')`. Non serve un sistema di i18n complesso — stringhe inline o un semplice modulo di costanti bastano.

**Input importo.** Nella spesa l'importo si scrive con il **tastierino disegnato** (dal 23 dicembre 2026, su richiesta: `components/expense/AmountKeypad.tsx`, regole pure in `lib/amount-keypad.ts`). Il campo è un input vero con `inputMode="none"`: cursore, incolla, tastiera fisica e screen reader devono continuare a funzionare. Negli altri form (abbonamenti) usa `components/ui/AmountInput.tsx`, con `inputMode="decimal"`. Valida che sia un numero positivo con al massimo due decimali.

## Navigazione

**Non c'è un menu** (dal 23 dicembre 2026, su richiesta). Le sezioni sono cinque, uguali nella **barra in basso** e nella colonna desktop: Oggi, Spese, Lista, Faccende, Energia (`NAV_ITEMS` in `lib/nav.ts`). Cinque è il massimo: oltre, le etichette non stanno a 320 px. **Spese** ha tre schede, che sono pagine vere: Movimenti (`/spese`), Andamento (`/statistiche`), Abbonamenti (`/abbonamenti`), con la testa comune `components/SpeseTabs.tsx`. In cima a ogni sezione `PageHeader` (`components/HeaderActions.tsx`) mette il titolo, l'assistente e il **cerchio con l'iniziale**, che porta alle impostazioni; le schermate interne (regola il saldo, come si forma il saldo, impostazioni, dettaglio) hanno `BackHeader` con la freccia e niente barra in basso. Una schermata nuova o è una scheda, o si apre da una riga di una sezione: va aggiunta in `lib/nav.ts` (`covers`, e `isInnerScreen` se si chiude con la freccia), e usa la stessa intestazione anche nello scheletro. Il vecchio modulo Casa (XP, kudos, obiettivo condiviso) è stato rimosso e non va reintrodotto; le faccende oggi sono `/faccende` (vedi "Faccende domestiche" più sotto).

## Schermate principali

Le schermate del MVP. I dettagli di ognuna sono in `docs/wiki/08-patterns.md`.

La **home** («Oggi») ha in cima il saldo, una fascia nel colore di chi guarda: «Devi a Fede» o «Fede ti deve», l'importo, «Regola» e la **barra del conto**, due blocchi soli (a righe quello che devi, pieno quello che ricevi). Icone delle categorie e importi dentro la barra sono stati provati e scartati perché troppo pesanti: non riproporli. Scorrendo la fascia si accorcia e il saldo resta sempre a vista (`components/BalanceHero.tsx`, `lib/balance-hero.ts`). Sotto, tre riquadri (lista, faccende, energia: quello dell'energia mostra solo l'ultima lettura salvata, **la home non chiama mai Fastweb**), la sezione «In arrivo» quando serve e le ultime venti spese in un elenco solo. Il + in basso a destra apre "Nuova spesa".

La schermata di **inserimento spesa** è a schermo intero: importo grande in cima, «Per cosa?», suggerimenti, quattro riquadri già compilati (categoria, chi ha pagato, divisione pre-selezionata in base alla categoria, data di oggi) da toccare solo se serve, e in fondo il tastierino o le scelte del riquadro aperto. Bottone salva sempre in vista. La stessa schermata (`components/expense/ExpenseComposer.tsx`) serve a modificare.

Lo **storico** (Spese › Movimenti) è una lista dalla più recente, a gruppi: oggi, ieri, questa settimana, settimana scorsa, poi i mesi (`lib/history-groups.ts`). In cima la ricerca e quattro filtri: stato, mese, categoria, chi ha pagato. Con poche decine di righe non serve virtualizzazione — se mai crescesse molto, si può aggiungere dopo. Tap su una riga apre il dettaglio.

Il **conguaglio** («Regola il saldo», si apre dal saldo di Oggi) dice a chi guarda cosa fare: chi deve legge l'importo del bonifico, da copiare con la causale; chi riceve può mandare un promemoria su Telegram. Da un foglio si tolgono le spese da lasciare aperte, con il loro contributo al saldo. In fondo un bottone solo, «Ho fatto il bonifico» o «Ho ricevuto il bonifico», che chiede sempre una seconda conferma e poi chiama `register_settlement`. A cose fatte si arriva a `/conguaglio/fatto`.

## Cose da NON fare

Queste sono scritte come lista apposta perché sono il tipo di errore che è facile commettere per inerzia e che costa tempo riparare:

- Non ricalcolare il saldo lato client: usa `v_user_open_balance`
- Non scrivere logica custom per il conguaglio: chiama la RPC `register_settlement`
- Non creare una pagina di signup pubblica: i due utenti sono gestiti manualmente
- Non aggiungere funzionalità fuori scope MVP (export CSV, budget mensili): la sezione 8 dei requisiti le elenca esplicitamente come evoluzioni future. Le spese ricorrenti automatiche erano in quell'elenco ma sono state realizzate su richiesta esplicita il 5 novembre 2026: vedi "Abbonamenti ricorrenti" più sotto. Grafici e statistiche sono stati realizzati su richiesta esplicita: oggi sono la scheda Andamento di Spese. Le notifiche e le foto degli scontrini erano in quell'elenco ma sono state realizzate su richiesta esplicita: vedi "Integrazione Telegram" qui sotto. Stesso discorso per la lista della spesa: vedi "Lista della spesa" più sotto
- Non modificare lo schema SQL senza aggiornare anche `casa_nostra_schema.sql`
- Non creare o riscrivere una vista senza `WITH (security_invoker = on)`: ignorerebbe la RLS e si leggerebbe senza login
- Non duplicare le policy RLS con controlli client-side come se fossero sicurezza: la sicurezza è in DB

## Convenzioni di codice

Giusto una manciata per tenere le cose consistenti. File e cartelle in `kebab-case`, tranne i componenti React che sono `PascalCase.tsx`. Client Supabase separati in `lib/supabase/` (browser, server, middleware). Tipi TypeScript generati da Supabase con `supabase gen types typescript` e messi in `types/database.ts`. Componenti UI generici in `components/ui/`, quelli specifici del dominio in `components/`. Evita `any`: se ti serve una scappatoia usa `unknown` e poi restringi.

## Criteri di successo

Dai requisiti, in ordine di importanza: inserire una spesa in meno di 30 secondi, saldo sempre coerente e aggiornato in tempo reale, conguaglio completo in meno di un minuto, storico fluido con decine di voci, e — il più importante — i due utenti la usano davvero nella vita di tutti i giorni. L'ultimo non dipende dal codice; i primi quattro sì, quindi tienili a mente mentre implementi.

## Integrazione Telegram

Un bot Telegram opzionale collega l'app al gruppo dei due conviventi. Fa due cose: **notifica** ogni movimento (spesa creata/modificata/eliminata, conguaglio registrato o richiesto) con il saldo aggiornato, e **risponde** nel gruppo con lo stesso assistente IA della chat interna, potendo quindi registrare spese o fare riepiloghi da Telegram.

Cose da sapere prima di metterci mano:

- **Il motore dell'assistente è condiviso**: sta in `lib/assistant/` (tool, system instruction, ciclo di tool calling) e accetta un client Supabase esplicito. `app/api/assistant/route.ts` e `app/api/telegram/webhook/route.ts` sono due gusci sottili sopra `runAssistant`. Se aggiungi un tool o cambi il prompt, lo fai una volta sola lì — non duplicare la logica in un canale solo.
- **Il webhook non ha sessione**: usa il client service role (`lib/supabase/service.ts`), che bypassa RLS. L'autorizzazione la fanno il secret dell'update e il collegamento `profiles.telegram_user_id`. Non usare quel client altrove (le uniche altre eccezioni sono il modulo Energia, compreso il suo riquadro in home, il cron degli abbonamenti e il server MCP, sotto) e non esporre mai `SUPABASE_SERVICE_ROLE_KEY` al browser.
- **Le notifiche non stanno nel percorso critico**: si preparano nella Server Action e si inviano con `after()`. Non aggiungere `await` su Telegram prima di rispondere all'utente (l'unica eccezione voluta è `requestSettlementOnTelegram`, dove l'esito serve per il toast).
- **L'integrazione è spegnibile**: senza `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID` tutto il codice Telegram esce subito e l'app si comporta come prima. Mantieni questa proprietà.
- **Configurazione e troubleshooting**: `docs/telegram-setup.md`. Schema: sezione 10 di `casa_nostra_schema.sql` e `docs/migrations/2026-09-03_telegram.sql`.

## Lista della spesa

Il modulo `/lista` tiene traccia di cosa manca in casa: articoli con tipo di prodotto, quantità in testo libero e urgenza, più il **controllo scontrino** che confronta una foto con la lista e spunta in automatico quello che è stato comprato. Documentazione completa nella wiki (sezioni 02, 03, 04, 05); qui le cose da sapere prima di metterci mano:

- **La logica di dominio sta in `lib/shopping/service.ts`, non nelle Server Action.** È la stessa scelta dell'assistente: quel modulo riceve sempre un client Supabase esplicito, così Server Action (sessione), assistente e webhook Telegram (service role) eseguono la stessa identica logica. Se aggiungi un'operazione sulla lista, aggiungila lì e chiamala dai tre lati — non duplicarla nei tool come è successo per le spese.
- **Lo stato è sul database, come il saldo.** "Cosa manca dall'ultimo scontrino" è la vista `v_shopping_missing_since_last_check`, il controllo scontrino è la RPC transazionale `register_receipt_check`. Non ricostruire quelle risposte lato client confrontando date.
- **Un articolo è aperto se `bought_at IS NULL`**, esattamente come una spesa è aperta se `settlement_id IS NULL`. I doppioni tra gli articoli aperti li blocca un indice unico parziale: l'errore `23505` si traduce in un messaggio, non si previene con una SELECT.
- **Aggiungere alla lista non chiede conferma**, né nell'app né via assistente: non muove soldi e si annulla con un tap. La conferma resta dove serve — eliminare un articolo, svuotare lo storico.
- **La barra rapida si legge da sola.** Nell'unico campo si scrive una riga e basta: nome, quantità e tipo di prodotto li ricava Gemini (`readQuickItemInput` in `lib/shopping/service.ts`, stesse definizioni di categoria del tool dell'assistente), quindi «x2 mele» diventa `mele` con quantità `2`. Il toast dice come è stata interpretata. Se il modello manca, tarda o sbaglia, si ripiega sulla riga così com'è, senza quantità e in `cibo` — l'IA qui è un comfort, non una dipendenza: non far mai fallire un'aggiunta perché l'interpretazione non è arrivata.
- **Le notifiche Telegram della lista sono volutamente poche**: solo l'esito di un controllo scontrino e l'aggiunta di un articolo urgente. Notificare ogni prodotto renderebbe rumore anche le notifiche delle spese.
- **Il riconoscimento dei prodotti sullo scontrino lo fa Gemini**, in una sola chiamata che legge l'immagine e la confronta con la lista. Gli id che il modello restituisce vengono sempre riverificati contro la lista reale prima di scrivere.
- **Uno scontrino mandato su Telegram registra anche la spesa** (`lib/shopping/receipt-expense.ts`), con le opzioni di default del form: totale e data dello scontrino, pagante chi manda la foto, `DEFAULT_SPLIT` per la categoria, foto allegata alla spesa. Non succede per il controllo fatto dall'app, dove il form è a un tap di distanza. Non creare mai la spesa in silenzio: il messaggio deve sempre dire cosa è stato registrato o perché no (totale illeggibile, doppione dello stesso importo in quella data).

## Faccende domestiche

Il modulo `/faccende` (dal 30 settembre 2026, su richiesta e schizzo di Fede) tiene traccia di chi fa cosa con **due bottiglie**, una per persona. Ogni faccenda riempie una tacca, dal basso, con il nome scritto dentro. Documentazione nella wiki (02, 03, 05, 08); qui le cose da sapere prima di metterci mano:

- **Tutte le faccende valgono uguale.** Non c'è peso, durata né XP: conta solo quante. Le **azioni** del pannello sono solo scorciatoie per il nome, raggruppate per ambito per trovarle prima. **Non ci sono azioni predefinite, per scelta di Fede**: il codice definisce solo gli ambiti (`lib/chores/presets.ts`), le azioni le create voi man mano nella tabella `chore_presets` (condivise, eliminabili). Non riempire gli ambiti con azioni di esempio. L'ambito non pesa e non finisce sulla faccenda segnata. La scheda **Recenti** elenca i nomi delle ultime faccende segnate; toglierne uno (`chore_recent_dismissals`) lo nasconde soltanto, finché non viene rifatto: **non cancellare mai faccende da lì**, cambierebbero bottiglie e arretrato. Un ambito nuovo va aggiunto sia in `presets.ts` sia nel vincolo `group_id` della tabella: lo verifica `tests/chores.test.mjs`.
- **La cosa importante è che le bottiglie siano allo stesso livello.** Andrea ha 5 tacche e Fede 6 dal lunedì al venerdì, perché lavora da casa (`profiles.works_from_home`, non il nome). Quella tacca in più è un **bonus**: è la prima faccenda del giorno e non entra mai nel confronto. Nel weekend le bottiglie sono uguali, 5 e 5. Le bottiglie sono allineate in alto, così la tacca bonus sta sotto il fondo dell'altra e "pari" vuol dire piene fino alla stessa altezza: una linea tratteggiata le attraversa per farlo vedere. 0 a 0 è pari.
- **Il debito c'è, ed è voluto.** Chi resta indietro se lo porta ai giorni successivi, senza limite; le bottiglie si svuotano comunque a mezzanotte (Europe/Rome). Vale in entrambe le direzioni. Il calcolo sta nella vista `v_chore_balance`: non ricontare le faccende lato client, come per il saldo delle spese.
- **La bottiglia piena è un limite vero.** Non si segna la sesta tacca di Andrea o la settima di Fede: lo rifiuta il trigger sul database (`chore_bottle_full`), e l'app disattiva solo il bottone.
- **Nessuna notifica, di nessun tipo**, e nessun legame con i soldi. Il modulo serve a tenere traccia, non a mettere pressione: il testo resta neutro (niente rosso, niente "sei avanti").
- Segnare non chiede conferma: un tocco su un'azione riempie subito la tacca, e si annulla dal toast. Si può segnare anche per l'altro o per ieri. Eliminare chiede conferma, e si elimina solo quello che si è fatto o segnato (RLS).
- **Suggerimenti** (`chore_hints`): il "+" sulla bottiglia dell'altra persona le suggerisce una faccenda, che compare sbiadita nella sua prima tacca libera. Chi lo riceve lo conferma (RPC `accept_chore_hint`, che in una transazione lo toglie e segna la faccenda), lo scarta, oppure fa altro e il suggerimento sale di una tacca. Non conta per la parità finché non è confermato, occupa comunque una tacca (il trigger non lascia suggerire oltre la bottiglia piena) e scade a mezzanotte. Non è una notifica: arriva solo con il refresh della pagina (`getDataVersion` guarda anche `chore_hints`). Non trasformarlo in un sollecito.
- **Il disegno delle bottiglie è fermo, per scelta.** Il liquido simulato che seguiva il movimento del telefono e la vista 3D con three.js erano un esperimento, tolto il 23 dicembre 2026 su richiesta: non reintrodurli. Le tacche sono HTML semplice (`components/chores/ChoreBottle.tsx`), nel colore di ognuno.
- La logica sta in `lib/chores/service.ts` con un client esplicito, come la lista: se un giorno l'assistente dovrà segnare faccende, chiama quello.

## Energia (Fastweb Power Control)

Il modulo `/energia` (dal 15 ottobre 2026) dice per prima cosa **quanto si può ancora accendere** prima del massimo sopportabile dal contatore (3 kW se Fastweb non lo dice), con una barra a pezzi da 1 kW, poi il grafico della potenza nelle ultime 6 ore (dal 19 ottobre), i consumi degli ultimi 7 giorni, la ripartizione per apparecchio, lo stato della presa e gli avvisi di distacco. Documentazione nella wiki (01, 02, 04, 05, 06, 07, 08, 09); qui le cose da sapere prima di metterci mano:

- **Fastweb non ha API pubbliche**: `lib/energy/fastweb.ts` rifà i passi della dashboard di MyFastweb (login con username e password, pagina Power Control, chiamate `ajax/`). Il flusso è collaudato: non cambiarlo senza una prova su un'anteprima. Se Fastweb chiede il captcha (`needRecaptcha`) ci si ferma, **non si aggira mai**.
- **I dati personali non passano.** Le risposte contengono codice fiscale, email, POD e numero cliente (`realtime_sin`). `lib/energy/readings.ts` legge solo i campi in elenco e costruisce oggetti nuovi: niente spread di `data`, niente corpi di risposta nei log.
- **Login il meno possibile.** La sessione MyFastweb si riusa tra le invocazioni: sta, cifrata con una chiave derivata dalle credenziali, nella riga unica di `energy_fastweb_state` (RLS senza policy, solo service role). Le letture recenti si riusano (10 s la potenza, un minuto la serie delle ultime 6 ore, 30 minuti il resto), un login ogni 5 minuti al massimo con un lucchetto sul database, dopo un captcha 6 ore di pausa. Non aggiungere percorsi che facciano login fuori da `lib/energy/service.ts`.
- **Service role solo dopo la sessione di Casa Nostra.** `/api/energia`, la pagina e il riquadro in home verificano l'utente con `getCurrentUser()` e solo dopo creano il client service role. La rotta resta dietro `proxy.ts`.
- **Si legge solo a pagina aperta.** La home mostra l'ultima lettura salvata e non interroga Fastweb. Polling ogni 15 s a pagina visibile, nessun cron e nessuna notifica: avvisi su Telegram per la soglia superata sarebbero un'evoluzione, da chiedere prima.
- **Spegnibile**: senza `FASTWEB_USERNAME` e `FASTWEB_PASSWORD` tutto esce subito e la schermata dice che il collegamento non è configurato. Attivazione in `docs/wiki/06-configuration.md`.
- **Se Fastweb cambia formato** si correggono i parser in `lib/energy/readings.ts` e i loro test (`tests/energy.test.mjs`, con risposte che hanno la forma vera); la modalità diagnostica usata per scriverli (`/api/energia?forma=1`, mai in produzione: la forma delle risposte senza dati personali) è nel commit `4364c98` e si può rimettere per il tempo di una prova su un'anteprima.

## Abbonamenti ricorrenti

Il modulo `/abbonamenti` (dal 5 novembre 2026, su richiesta: «Internet a casa, ogni 8 del mese, 45 €, 50/50») registra da solo le spese che si ripetono. Documentazione nella wiki (02, 03, 04, 06, 08, 09); qui le cose da sapere prima di metterci mano:

- **Un abbonamento è lo stampo di una spesa più una cadenza**: un giorno del mese (`charge_day`), ogni 1, 2, 3, 6 o 12 mesi, dal mese di `start_month`. Il 29-31 nei mesi corti diventa l'ultimo giorno del mese. Le date le calcola solo `lib/subscriptions/schedule.ts` (puro, testato in `tests/subscriptions.test.mjs`): non rifare i conti altrove. Una frequenza nuova va aggiunta lì e nel vincolo della tabella insieme (lo verifica il test).
- **La spesa creata è una spesa normale**, con la data dell'addebito, `paid_by` e `created_by` = chi paga, la divisione dell'abbonamento: entra nel saldo e nel conguaglio come le altre, si modifica e si elimina dallo storico. Eliminare o sospendere un abbonamento non tocca le spese già create.
- **Niente doppioni, mai**: `subscription_charges` con `UNIQUE (subscription_id, due_on)` e la presa in carico (`UPDATE … WHERE charged_at IS NULL`) sono il lucchetto. Non creare spese da abbonamento senza passare da `runSubscriptionJobs` in `lib/subscriptions/service.ts`. Una spesa eliminata a mano non torna (il registro la ricorda).
- **Tutto su Telegram, per scelta** (era stato chiesto WhatsApp per l'addebito; si è scelto di non aggiungere un canale): all'ora scelta il messaggio dell'addebito con il saldo, 3 giorni prima il promemoria. L'ora è **una sola per tutti** (`subscription_settings.notify_hour`) e si cambia in Impostazioni › Avvisi. Le Server Action degli abbonamenti non notificano: creare o correggere un abbonamento non muove soldi.
- **La sveglia è `pg_cron` di Supabase**, ogni ora, verso `/api/cron/abbonamenti` (Vercel Hobby non permette cron orari). La rotta è esclusa da `proxy.ts` e si autentica con `CRON_SECRET`; solo dopo crea il client service role (la terza eccezione, dopo webhook ed Energia). Prima dell'ora scelta non fa niente; dopo, ogni chiamata è idempotente.
- **Anticipare un addebito** (dal 5 novembre 2026, su richiesta): con il prossimo addebito entro 4 giorni, dalla home o dal foglio di modifica si registra subito la spesa. **La data la sceglie chi anticipa, ogni volta** (oggi o il giorno dell'addebito: non c'è un default, tranne quando coincidono). Quell'addebito risulta fatto: niente doppione dal cron, niente promemoria, e il «prossimo addebito» passa al successivo (`nextUnchargedDueOn`). La spesa resta **aperta** come le altre e si chiude con il conguaglio normale: «saldata per quel mese» vuol dire addebito fatto, non conguagliato. Spesa e registro li scrive insieme la RPC `anticipate_subscription_charge` (SECURITY DEFINER, perché dall'app il registro si legge soltanto); che la data sia davvero il prossimo addebito lo controlla `anticipateCharge` in `lib/subscriptions/service.ts`. L'anticipo crea una spesa, quindi notifica Telegram come ogni spesa.
- **Spegnibile**: senza `CRON_SECRET` la rotta risponde 503 e la schermata resta un elenco; senza Telegram le spese si registrano comunque, senza avvisi. Attivazione in `docs/wiki/06-configuration.md`.

## Agenti AI (server MCP)

La rotta `/api/mcp` (dal 29 dicembre 2026, su richiesta) è un server MCP per collegare agenti AI, dentro la stessa app. Documentazione nella wiki (02, 04, 06, 09); qui le cose da sapere prima di metterci mano:

- **È il terzo guscio sullo stesso motore**, dopo chat e Telegram: i tool stanno in `lib/mcp/server.ts` e chiamano gli esecutori di `lib/assistant/run.ts` (canale `mcp`) e i servizi di dominio. Non riscrivere lì la logica.
- **La chiave si controlla prima di tutto** (`lib/mcp/auth.ts`), poi si crea il client service role, che non passa da RLS: ogni scrittura porta l'`userId` della chiave, e le regole che di solito fa la RLS vanno ripetute nella query (vedi `onlyFor` in `deleteChoreEntry`).
- **Le chiavi sono personali** (`mcp_api_keys`), si creano e si revocano in Impostazioni › Agenti AI. Sul database c'è solo l'impronta; non scrivere mai una chiave nei log. Sola lettura per default: senza `can_write` i tool che scrivono non si registrano.
- **Niente conguaglio e niente letture dal vivo di Fastweb** da qui: il primo vuole la conferma di una persona, le seconde rischiano il captcha.
- **Un tool gira dentro lo stream della risposta**: non usare `after()`, le notifiche Telegram si attendono.

## Workflow di fine sessione

Quando ti viene chiesto di chiudere una sessione, pushare su GitHub e/o pubblicare in produzione su Vercel, segui **sempre** questo ordine:

1. **Scrivi il dev log del giorno** in `docs/dev-log-YYYY-MM-DD.md` seguendo il formato dei log esistenti (sezioni con titolo, motivazione, soluzione tecnica dove rilevante). Guarda i file già presenti in `docs/` come riferimento stilistico.
2. **Committa tutto** — incluso il dev log appena creato.
3. **Pusha su GitHub** (se richiesto).
4. **Deploy su Vercel** (se richiesto), con i preflight check di rito.

Non saltare o invertire i passi: il dev log deve essere nel commit di chiusura sessione, non in uno separato dopo.

---

Se trovi ambiguità tra questo file, i requisiti e lo schema SQL, fermati e chiedi prima di inventare. In caso di conflitto la fonte autoritativa sono i due file originali (requisiti e SQL), non questo AGENTS.md.