# Pattern di design e UI/UX

L'aspetto attuale viene dallo **UI kit di dicembre 2026**, approvato e portato nell'app il 23 dicembre 2026. Ha sostituito il «liquid glass», l'anello delle categorie, il menu a foglio e le bottiglie con il liquido: se li incontri nei dev log, sono storia. Il vecchio modulo **Casa** (XP, kudos, obiettivo condiviso) resta rimosso e non torna.

## I principi

- **Il colore dice di chi è una cosa, le parole dicono quanto e perché.** Ogni persona ha un colore. Il riquadro dell'icona di una spesa ha il colore di chi ha pagato; il proprio lato è sempre nel tono pieno, quello dell'altra persona nel tono medio.
- **Righe diagonali = «devi».** La classe `.hatch` vuol dire solo quello. Pieno = «ricevi».
- **Superfici piene.** Niente sfocature, trasparenze, riflessi o gradienti. Una card si stacca dallo sfondo perché è di un altro tono, senza bordo né ombra. L'ombra ce l'ha solo ciò che galleggia: il + e i fogli.
- **Una cifra grande e una azione principale per schermata.** La cifra è `BigAmount` (o l'importo della hero), l'azione sta nella fascia in fondo.
- **Non c'è un rosso.** Urgenze, errori, limite del contatore ed eliminazioni usano `--warning` (arancio scuro), sempre con le parole accanto.
- **Frasi intere, in italiano corrente.** «Devi 41,04 € a Fede», non «Saldo: −41,04».

## Colori

Le sorgenti sono in `app/globals.css`; i valori letterali che servono fuori dal CSS (barra di sistema, script del primo paint, test) in `lib/theme.ts`.

- **Neutri**, uguali per tutti: sfondo `#f1f4f2`, testo `#15211c`, superfici `#ffffff` / `#e6ebe8` / `#d9e0dc`; in scuro `#0e1512`, `#edf3f0`, `#18211d` / `#26322c` / `#32403a`. I valori scuri si definiscono una volta sola come `--dk-*`.
- **Un colore per persona**: Menta, Lavanda, Oceano, Lampone, Ambra. Ognuno è una famiglia di token: `accent` (tono pieno), `accent-foreground`, `accent-mid` (tono medio, per l'altra persona), `accent-muted`/`accent-soft` (contenitore e testo sopra), `hero`, `hero-muted`, `hero-bar`, `hero-stripe` (la fascia del saldo).
- **`data-accent` funziona su qualunque elemento.** Su `<html>` è il colore di chi guarda; su una riga, un'icona o mezza barra è quello di un'altra persona. Non servono classi diverse: `data-accent={colors[expense.paid_by]}` e dentro `bg-accent-muted`. Sul tono medio si scrive sempre in scuro (`text-[#15211c]`): il medio è uguale nei due temi.
- **La scelta sta sul profilo** (`profiles.color`), così la vede anche l'altro telefono; i due colori sono sempre diversi (indice unico). `personColors(profiles)` in `lib/theme.ts` è l'unico posto che decide chi ha quale colore: chi non ha scelto ha menta se paga il 60%, lavanda altrimenti. Non rifare quel conto altrove.
- **Primo paint**: lo script nell'`<head>` (`app/layout.tsx`) usa la copia salvata sul dispositivo (localStorage `accent`), poi `components/People.tsx` la allinea al profilo. `getPeople()` parte dal layout come promise non attesa: nessuna pagina aspetta una query in più.
- **Barra di sistema**: `syncThemeColor()` ci mette lo sfondo, o il fondo della hero quando si è su Oggi (`data-top="hero"`).
- **Il tema** (automatico, chiaro, scuro) resta sul dispositivo: `ThemeToggle` in Impostazioni › «Solo su questo telefono».

**Aggiungere un colore** vuol dire toccare tre posti: `ACCENTS` in `lib/theme.ts`, il blocco `[data-accent="…"]` in `app/globals.css`, il vincolo `profiles_color_known` (schema e migrazione). `tests/theme.test.mjs` controlla che combacino e che ogni colore tenga i contrasti: pieno su sfondo e superficie ≥ 4,5:1, testo su pieno e contenitore ≥ 4,5:1, bianco sulla hero ≥ 7:1.

## Caratteri e misure

- **Manrope** per l'interfaccia, **Bricolage Grotesque** per titoli e cifre grandi (`font-display`). WOFF2 locali in `app/fonts`, con le licenze OFL: nessun download durante la build.
- Scala in `@theme`: `text-display` (una sola per schermata, si stringe con lo schermo), `text-page` (titolo di sezione), `text-title`, `text-row` (15 px, le righe), `text-detail` (13 px). Le cifre che si confrontano hanno `tabular-nums`.
- Raggi: 12 px chip e riquadri delle icone, 14 campi (`rounded-field`), 16 bottone principale, 18 card (`rounded-card`), 28 fogli (`rounded-sheet`).
- Un campo di testo ha almeno 16 px di carattere: sotto, iOS ingrandisce la pagina quando lo si tocca.

## Componenti

| Componente | A cosa serve |
|---|---|
| `components/HeaderActions.tsx` | `PageHeader` (titolo di sezione, assistente, cerchio con l'iniziale) e `BackHeader` (freccia e titolo piccolo, schermate interne) |
| `components/ui/Card.tsx` | `Card`, `Panel` (elenco con i divisori), `SectionTitle` |
| `components/ui/ListRow.tsx` | La riga di un elenco: link con `href`, bottone con `onClick`, altrimenti ferma |
| `components/ui/Button.tsx` | `primary` (una per schermata), `secondary`, `outline`, `ghost`, `destructive` (arancio tenue) |
| `components/ui/Sheet.tsx` | Foglio dal basso (`auto`) o a schermo intero (`full`, con `FullSheetHeader`) |
| `components/ui/Dialog.tsx` | La seconda conferma: in fondo sul telefono, al centro dal tablet in su |
| `components/ui/BigAmount.tsx` | La cifra della schermata; si stringe per restare su una riga a 320 px |
| `components/ui/Fab.tsx` | Il + in basso a destra: aggiunge, e solo quello |
| `components/ui/RadioRow.tsx`, `Checkbox.tsx`, `Chip.tsx`, `SegmentedControl.tsx` | Scelte. Sotto il disegno ci sono sempre controlli veri |
| `components/CategoryIcon.tsx` | L'icona dice la categoria, il riquadro dice chi ha pagato |
| `components/ShareBar.tsx` | Una somma divisa fra le due persone |

**Fascia dell'azione** (`.action-strip`): l'azione principale sta sempre alla stessa altezza, sopra la barra di navigazione o, nelle schermate interne, sul fondo. Con la tastiera aperta sale con lei; se durante la scrittura non serve prende `hide-on-keyboard`.

**Maniglia dei fogli**: `Sheet` cattura il puntatore solo nella fascia centrale in alto. Trascinando giù o con un lancio breve il foglio si chiude come con la ×; se la corsa non basta, o un salvataggio impedisce la chiusura, torna al suo posto. Soglie in `lib/sheet-drag.ts`.

## Navigazione

- **Non c'è un menu.** Cinque sezioni: Oggi, Spese, Lista, Faccende, Energia (`NAV_ITEMS` in `lib/nav.ts`), uguali nella barra in basso e nella colonna desktop. Cinque è il massimo: oltre, le etichette non stanno a 320 px.
- **Spese** ha tre schede, che sono tre pagine vere con il loro indirizzo: Movimenti (`/spese`), Andamento (`/statistiche`), Abbonamenti (`/abbonamenti`). Titolo e schede (`components/SpeseTabs.tsx`) non si muovono passando dall'una all'altra.
- **Il cerchio con l'iniziale**, in cima a ogni sezione accanto all'assistente, porta a `/impostazioni`. Su desktop è lo stesso.
- **Schermate interne** (`isInnerScreen`): regola il saldo, come si forma il saldo, impostazioni, dettaglio di una spesa. Hanno la freccia per tornare e niente barra in basso, perché il fondo è della loro azione.
- **Una schermata nuova** o è una scheda, o si apre da una riga di una sezione. Va aggiunta in `lib/nav.ts`: `covers` della sua sezione, così la voce giusta resta accesa, e `isInnerScreen` se si chiude con la freccia.
- `PageTransition` anima solo l'entrata, solo in opacità e mai al primo caricamento: un `transform` lì sopra diventerebbe il riferimento di tutti i `position: fixed` (saldo, fascia, +), e un `opacity: 0` iniziale lascerebbe la pagina invisibile fino all'idratazione.

## Telefono: iPhone e Android

- **Safe area** da tutti i lati, anche con il telefono di traverso. Chi sta in fondo usa `--safe-bottom`, `--dock-clearance` e `--strip-clearance`, non `env(...)` da solo: con la tastiera aperta quelle variabili si azzerano.
- **Tastiera**: su Android `interactive-widget=resizes-content` accorcia la pagina da solo; su iOS non succede, e `KeyboardInsets` pubblica `--keyboard-height` (da togliere alle altezze) e `--keyboard-inset` (dove appoggiare un `fixed`). Con la tastiera aperta `<html>` ha `data-keyboard="open"` e la barra si nasconde.
- **Data, mese, categoria nei filtri** usano i selettori del telefono: il disegno è nostro, il controllo vero è steso sopra, invisibile (`.date-overlay`, `FilterChip`). Su iOS è la rotella, su Android il calendario o l'elenco.
- **Trascina per ricaricare**: si muove solo l'indicatore, non la pagina.
- **Di traverso** (`orientation: landscape`, altezza fino a 30 rem) la nuova spesa va su due colonne: campi a sinistra, tasti e bottone a destra.
- Bersagli da almeno 44 px. L'unica eccezione sono le colonne dei 12 mesi in Andamento, larghe 18–24 px a 320–390 px: sotto c'è «Mese per mese», con righe da 44 px.
- Le misure da ricontrollare quando si tocca il layout: 320, 360, 390, 768, 1440 px e 844×390 di traverso, chiaro e scuro, con tastiera aperta.

## Oggi

**Il saldo** (`components/BalanceHero.tsx`): una fascia nel colore di chi guarda, con la frase («Devi a Fede», «Fede ti deve»), l'importo, «Regola» e la **barra del conto**. La barra ha solo due blocchi: a righe quello che si deve, pieno quello che si riceve, larghi quanto pesano. Niente icone di categoria né importi dentro: provati e scartati perché troppo pesanti. L'importo è `net_position` di `v_user_open_balance`; i due blocchi sommano i contributi già calcolati dal database (`balanceParts` in `lib/spending.ts`).

**Scorrendo, la fascia si accorcia** e la barra ne diventa il bordo inferiore: il saldo resta sempre a vista. L'avanzamento è una funzione pura (`heroProgress` in `lib/balance-hero.ts`, `tests/balance-hero.test.mjs`); il componente scrive solo la variabile `--p`, una volta per fotogramma e senza passare da React, e tutte le misure ne derivano in `.balance-hero`. Le altezze stanno in due posti: `HERO_FULL`/`HERO_PLAIN` e i valori in CSS. Su desktop è una card in cima alla colonna e non si chiude.

**I tre riquadri** (`components/HomeTiles.tsx`): cose da prendere, faccende di oggi, potenza. Un dato che non arriva toglie il suo riquadro, non la pagina. Quello dell'energia mostra **solo l'ultima lettura salvata**: la home non chiama mai Fastweb, e se la lettura è vecchia dice di quando è.

**In arrivo** (`components/UpcomingList.tsx`): un elenco solo con le spese datate dopo oggi e gli abbonamenti con l'addebito entro 4 giorni, dal più vicino (`lib/arrivals.ts`). Un tocco apre `components/ArrivalSheet.tsx`, che dice come cambia il saldo e chiede quando farla entrare:

- una **spesa futura** ha già la sua scelta (`count_early`): il giorno della data, o subito;
- un **abbonamento** non è ancora una spesa: lo si anticipa, scegliendo ogni volta con che data registrarlo. **Niente è preselezionato**, tranne quando l'addebito è oggi;
- una spesa futura **già saldata** non ha più niente da decidere e porta al dettaglio.

**Ultime spese**: le venti più recenti fino a oggi, in un elenco solo con il giorno in ogni riga. Le spese future non tolgono posto a quelle già avvenute.

**L'effetto sul saldo** in ogni riga aperta (`Effect` in `components/ExpenseRow.tsx`) è a parole: «devi 41,04», «ricevi 16,80», «dovrai» e «riceverai» per ciò che non pesa ancora, «saldata» quando è chiusa. Il valore è anticipato meno quota, da `v_expense_shares`.

## Nuova spesa

La stessa schermata per inserire e correggere (`components/expense/ExpenseComposer.tsx`), a schermo intero: importo grande, «Per cosa?», suggerimenti, quattro riquadri già compilati (categoria, chi ha pagato, divisione, data) e in fondo un pannello solo, che è il tastierino o le scelte del riquadro toccato.

- **Tastierino disegnato** (`components/expense/AmountKeypad.tsx`). Il campo è un input vero con `inputMode="none"`: il telefono non apre la sua tastiera, ma cursore, incolla, tastiera fisica e screen reader funzionano. Le regole del testo sono pure (`lib/amount-keypad.ts`, `tests/amount-keypad.test.mjs`): al massimo sei cifre intere e due decimali, si incolla anche `1.234,50 €`. Lo stesso tastierino scrive le quote a mano. Gli altri importi dell'app (abbonamenti) usano `components/ui/AmountInput.tsx`, con la tastiera numerica del telefono.
- **Default di dominio invariati**: affitto a metà, il resto 60/40, sempre modificabili. Le quote si vedono nella barra e in euro mentre si scrive, e una riga dice come sarà il saldo dopo la spesa.
- Con una data futura il pannello della data ha **Conta subito nel saldo**, spenta di serie.
- I suggerimenti sono «come l'ultima volta»: compilano anche categoria e divisione (una quota a mano non si ricopia).
- Bozza recuperabile da sessionStorage, per utente. Dopo un errore i campi restano. Gli allegati si caricano sull'id restituito; i tentativi successivi caricano solo i file mancanti.
- Se lo spazio non basta si accorciano prima i tasti (mai sotto i 44 px), poi scorre il resto.

## Spese

**Movimenti** (`app/(app)/spese/SpeseFiltri.tsx`):

- Ricerca sempre in vista e quattro filtri: stato, mese, categoria, chi ha pagato. Stanno nell'URL, insieme agli intervalli `da`/`a` che arrivano da Andamento. La ricerca ha uno stato suo: l'URL si aggiorna in ritardo e un campo controllato da lì perdeva lettere.
- **Gruppi** (`lib/history-groups.ts`, testati): Oggi, Ieri, Questa settimana, Settimana scorsa, poi i mesi. Il totale del gruppo conta solo le spese.
- **Conguagli** al loro posto nel tempo (`SettlementRow`), con riquadro neutro: non sono di nessuno e non entrano nei totali. Un tocco apre `/spese?conguaglio=<id>`, le sole spese che ha chiuso.
- **In arrivo** in cima, con le sole spese future.
- Le righe precaricano il dettaglio solo all'intenzione (`IntentLink`), non appena entrano nello schermo.

**Dettaglio** (`/spese/[id]`): importo, come la si divide con l'effetto sul saldo, i fatti, gli allegati, chi l'ha inserita e quando. «Modifica» apre la stessa schermata della nuova spesa; da lì si elimina, con conferma. Una spesa saldata non si modifica e rimanda al suo conguaglio. Un conguaglio aggiorna `updated_at` delle spese che chiude nella stessa transazione: quando coincide con `settled_at` non lo si mostra come modifica.

**Andamento** (`/statistiche`): totale del periodo e confronto con quello prima, dodici mesi a colonne (ognuna è un link alle sue spese) con la tabella «Mese per mese», categorie, saldi regolati. Gli intervalli sono sui giorni Europe/Rome; il confronto si ferma al giorno equivalente e non dà percentuali quando il termine precedente è zero. Le funzioni pure sono in `lib/spending.ts`.

**Abbonamenti**: media al mese (un annuale pesa un dodicesimo), poi gli addebiti per mese, i sospesi in fondo. Il riquadro a sinistra è il giorno del prossimo addebito, nel colore di chi paga. L'ora di addebiti e promemoria si cambia in Impostazioni › Avvisi. Il foglio di modifica sospende, riattiva, elimina (con conferma: le spese già registrate restano) e, entro 4 giorni dall'addebito, lo anticipa.

## Regola il saldo

`/conguaglio` è scritta per chi guarda: chi deve legge «Fai un bonifico a Fede di…», con importo e causale da copiare; chi riceve legge «Andrea deve farti un bonifico di…» e può mandare un promemoria su Telegram. L'app non sposta soldi e lo dice.

- Di serie sono comprese tutte le spese nel saldo; da un foglio se ne toglie qualcuna, e quelle restano aperte. Con la selezione completa l'importo è quello della vista; con una parziale è un'anteprima, e la RPC `register_settlement` ricalcola e registra in una transazione.
- La **nota** è facoltativa (fino a 200 caratteri): resta nello storico e nel messaggio Telegram.
- La conferma chiede se il bonifico è già stato fatto. Se nel frattempo le spese sono cambiate, chiede di ricontrollare invece di procedere.
- A cose fatte si arriva a `/conguaglio/fatto?id=…`. «Siete in pari» lo dice solo se è vero adesso; dopo una selezione parziale dice quanto resta.

`/saldo` («Come si forma il saldo») si apre da lì e da Andamento: quanto ha anticipato ognuno, quanto era la sua parte, le categorie con il loro effetto. Tutto da `v_user_open_balance` e dalle quote già calcolate.

## Lista e scontrini

- **Si aggiunge da una riga sola**, ferma in fondo: Gemini ne ricava nome, quantità e tipo (ripiego: la riga così com'è, in Cibo), e il toast dice cos'ha capito. Il campo si svuota al tocco e **non si disabilita mai**: perderebbe il fuoco e la tastiera si chiuderebbe a ogni prodotto. Se l'aggiunta fallisce il testo torna nel campo, a meno che non sia un doppione.
- Le cose sono raggruppate per tipo. La casella spunta con un tocco, in modo ottimistico e con «Annulla» nel toast; il resto della riga apre la modifica, da cui si elimina con conferma.
- In cima, quando c'è, quello che è **rimasto fuori dall'ultimo scontrino** (vista `v_shopping_missing_since_last_check`). In fondo, richiudibili, i comprati di recente.
- **Controllo scontrino**: fotocamera e scelta del file separate. «Crea spesa da questo scontrino» apre la nuova spesa già compilata; solo il salvataggio la registra. Un importo già presente in quella data viene segnalato con un link: è una verifica preventiva, non una garanzia contro richieste simultanee. WEBP è accettato dal controllo ma non dal bucket degli allegati.
- **Condivisione verso l'app** (Android, app installata): il service worker parcheggia la foto nella Cache Storage e manda a `/lista?condiviso=1`; la lista la riprende una volta sola (`takeSharedReceipt` in `lib/share-target.ts`) e apre il controllo. iOS non supporta questa destinazione per le web app.

Il comportamento su Telegram è in `telegram-setup.md`.

## Faccende

Due bottiglie affiancate, disegnate su uno schizzo di Fede, **allineate in alto** e con le tacche alte uguali. Dal lunedì al venerdì quella di chi lavora da casa ha una tacca in più, che sta **sotto il fondo** dell'altra: è il bonus. Così due bottiglie pari sono piene fino alla stessa altezza, e una **linea tratteggiata** le attraversa per farlo vedere.

- `components/chores/ChoreBottle.tsx` disegna tappo, collo e tacche nel colore della persona. Le misure in px sono in `lib/chores/bottle.ts`, perché servono anche alla linea e allo scheletro. Una faccenda nuova riempie la sua tacca dal basso; all'apertura della pagina è già tutto pieno.
- **Il disegno è fermo, per scelta** (23 dicembre 2026, su richiesta). Il liquido simulato, i sensori di movimento e la vista 3D con three.js erano un esperimento e sono stati tolti: non reintrodurli.
- Ogni tacca è un bottone trasparente (tocco, nome accessibile, fuoco) sopra il suo disegno. Una tacca piena apre il dettaglio, con l'eliminazione se la faccenda è propria; la prima vuota ha il «+».
- Sotto, un messaggio solo con le parole di `parityMessage`: «Siete pari», «Ti manca 1 faccenda per la parità», l'eventuale arretrato. Niente punteggi e niente «sei avanti». I giorni scorsi sono dietro la riga «Ieri».
- **«Ho fatto…»** (`components/chores/AddChoreSheet.tsx`): in cima chi e quando, che valgono per ogni tocco sotto; poi un campo che cerca o accetta un nome nuovo; poi i Recenti e i sette ambiti. **Un tocco su un'azione riempie subito la tacca**, con «Annulla» nel toast. Gli ambiti partono vuoti, per scelta.
- **Suggerimenti**: il «+» sulla bottiglia dell'altra persona apre la stessa schermata in modalità «Suggerisci». Compaiono tratteggiati nella prima tacca libera; chi li riceve li conferma, li scarta o fa altro. Non contano per la parità finché non sono confermati e scadono a mezzanotte.

## Energia

La prima cifra risponde alla domanda con cui si apre la schermata: **quanto potete accendere ancora** (`components/energy/PowerMeter.tsx`), cioè il limite del contatore meno la potenza di adesso. Sotto, una barra a pezzi da 1 kW che si riempie con quello che si sta usando.

- **Tre fasce, mai solo colore** (`batteryLevel` in `lib/energy/readings.ts`): sotto il 70% del limite la barra è nel colore di chi guarda; dal 70% passa a `--warning` e compare una frase; sopra il limite la cifra diventa «Oltre il limite di…». La barra è un `role="meter"` con il valore in parole.
- **In diretta**: `EnergiaShell` chiede `/api/energia` ogni 15 s solo a pagina visibile e in rete, una richiesta alla volta. Se Fastweb non risponde l'attesa raddoppia fino a 5 minuti; dopo un captcha o un rifiuto aspetta l'ora detta dal server. Una lettura più vecchia di 2 minuti si mostra attenuata, con la sua ora.
- **Ultime 6 ore** (`PowerHistoryChart`): una serie sola, un punto al minuto. Un buco di misura spezza la linea e non entra nei kWh. Dito in orizzontale, mouse e tastiera muovono un cursore; la tabella sotto ha media e picco per mezz'ora. Funzioni pure in `lib/energy/history.ts`.
- **Ultimi 7 giorni** (`DailyBars`): sette colonne con il loro numero sopra. Oggi non c'è, perché Fastweb chiude i giorni a fine giornata.
- **Per apparecchio** e **avvisi di distacco** stanno in due fogli.

## Impostazioni

Nome e colore in cima, poi righe: quelle con la freccia aprono un foglio, le altre dicono soltanto. Le **regole di casa** (60/40, affitto a metà, bonus faccende) **si leggono e non si cambiano**: vengono dal database. In «Solo su questo telefono» ci sono il tema e l'installazione dell'app.

**Agenti AI** (`AgentKeys`) apre l'elenco delle proprie chiavi per `/api/mcp`. Il default di una chiave nuova è la sola lettura. Appena creata, la chiave prende tutto il foglio con il bottone per copiarla: non si rivede più. La voce non compare se la tabella non c'è.

I form (`ProfileForm`, `PasswordForm`, `TelegramForm`) condividono `useSettingsForm`: al successo un toast e il foglio si chiude, all'errore i campi restano.

## Assistente

Foglio a tutta altezza con focus contenuto, chiusura da tastiera e textarea. I pulsanti contestuali aprono un messaggio modificabile e non lo inviano da soli. Un solo invio attivo fino alla fine dello stream. Gli errori di rete conservano il testo e ricordano di verificare eventuali operazioni confermate.

Le istruzioni di presentazione nell'app chiedono una tabella Campo/Valore per il riepilogo prima della conferma di una spesa. La conferma resta esplicita; tool e motore sono condivisi con Telegram, che mantiene messaggi brevi.

## Attesa e scheletri

Ogni schermata privata ha il suo `loading.tsx`.

- **Lo scheletro ricalca il layout fisso della pagina che carica**: stesse classi del contenitore, stessi elementi fermi (intestazione vera, schede, fascia) e stesso numero di righe atteso. Quando arrivano i dati non si sposta niente sotto il dito.
- **Le altezze si fissano con `min-h-*` sul contenitore** e le barre dentro restano più sottili: sembrano testo, non blocchi pieni.
- **Quello che è disegnato dal fondo resta disegnato**: chip, bottoni e pista del `SegmentedControl` hanno la superficie vera, shimmera solo l'etichetta.
- Niente segnaposto per il +: è fisso, e un cerchio che non risponde confonde. Nemmeno per le sezioni che di solito non ci sono («In arrivo»).
- Primitive in `components/ui/Skeleton.tsx` (`Skeleton`, `SkeletonPage`, `SkeletonListRow`, `SkeletonIconButton`, `SkeletonChip`, `SkeletonSegmented`) e `components/ExpenseRowSkeleton.tsx`. Le barre sono `aria-hidden`; `SkeletonPage` annuncia l'attesa una volta sola.

## Accessibilità e aggiornamenti

- Focus visibile, nomi accessibili, errori collegati ai campi. Con «riduci movimento» le animazioni si spengono (`MotionConfig reducedMotion="user"` e regole CSS); con il contrasto elevato i bordi si rinforzano.
- `SharedDataRefresh`: ogni 30 secondi a pagina visibile e in rete, e al ritorno nella finestra, chiede a `/api/sync` l'impronta dei dati; ricarica (`router.refresh()`) solo se è cambiata o non è leggibile. Sospeso mentre si scrive e con un foglio aperto.
- Dopo una Server Action che chiama `revalidatePath` non serve `router.refresh()`. Gli esiti passati con `?ok=` (`FlashToast`) si tolgono dall'URL con `history.replaceState`.
- Importi: `formatEur` forza il separatore delle migliaia (`useGrouping: 'always'`). Node 22 e i browser hanno dati CLDR diversi per l'italiano, e il testo diverso rompeva l'idratazione. I formatter `Intl` si creano una volta sola in `lib/fmt.ts`.
- Senza rete compare un avviso sopra la barra (`.offline-note`): in cima c'è il saldo, che è fermo e lo coprirebbe.
- Icona dell'app (dal 2 novembre 2026): sorgente unica `scripts/icon-source.webp`; PNG, favicon e schermata di avvio si generano da lì (vedi `06-configuration.md`). Non seguono il colore della persona.

## Verifica

`npm test`, `npm run lint`, `npx tsc --noEmit` e `npm run build`. La prova a schermo deve comprendere le misure elencate in «Telefono», i due temi, entrambe le persone, importi e nomi lunghi, casa vuota, tastiera aperta e fogli. Esiti e limiti di ogni sessione sono nel dev log.
