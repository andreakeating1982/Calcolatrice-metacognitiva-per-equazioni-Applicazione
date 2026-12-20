# Calcolatrice metacognitiva per equazioni

> **Stato attuale: produzione 10140 (20 dicembre 2026)**, checkpoint applicativo `c5c7913` (`c5c79134035acd601da323cb68491a4b45361b4f`). Leggi per prima la sezione «Produzione 10140»: il 20 dicembre lo **schermo intero è stato eliminato per sempre** (pulsante, codice e messaggi), le pagine 2 e 3 hanno una colonna unica larga al massimo 760 px con gli stessi elementi nello stesso ordine, l'icona del robot è sparita da CONFERMA ESERCIZIO e il calcolo riprende con «indietro» del blog (serve il nuovo Codice 2 nel post). Poi la sezione «Produzione 10098», che conserva la base; le voci del 19 dicembre sullo schermo intero (10119, 10123, 10132) sono cronologia superata e **non vanno reintrodotte**. Le sezioni «Produzione 9799» e precedenti sono la cronologia che la 10098 conserva. I commit successivi a `c5c7913` che compaiono nello ZIP modificano soltanto guide Markdown e collaudi (nessun codice dell'app): non sono un nuovo deploy.

Il progetto guida lo studente con box progressivi, input tramite tastiera, lavagna, foto e dettato, barra di accessibilità e quaderno stampabile in PDF. I box dello svolgimento chiedono **calcoli progressivi, senza domande a risposta multipla**: nelle forme verificate un prodotto come 3x·2x oppure (2x−3)·5x viene chiesto per intero in un solo box, con coefficienti e lettere. La notazione visualizzata non inserisce il puntino tra il coefficiente e la lettera del monomio. La produzione **9799** del 30 novembre 2026 (checkpoint runtime `46a45d8`) estende la produzione **9670** del 25 novembre (checkpoint `86eb5a7`), la 9553 del 23 novembre (`39b57a0`) e le precedenti 9458, 9412 e 9390: aggiunge lo **schema grafico progressivo del metodo di Ruffini** (`src/lib/ruffiniSchema.ts`, `src/components/RuffiniDiagram.tsx`, `PROGRESS_PILL_VERSION = 6`) nei box guidati (tabella con due linee verticali, una orizzontale, radice a sinistra, termine noto a destra, etichette «radice» e «termine noto!» nel primo box del turno, frecce rosse di abbassamento/moltiplicazione `×`/somma e segnaposto `?` senza anticipare calcoli), nella pillola blu di riepilogo del turno (tabella completata col resto `0`) e nel PDF stampabile (senza colore rosso). Conserva integralmente la 9670: percorsi guidati per binomi complessi di grado 3–12 e argomenti del 4° anno di liceo scientifico, pulsante facoltativo **COMPLETA ESERCIZIO** in ogni box (con arrivo diretto a **SCARICA PDF** e intero esercizio svolto nel PDF), pillola superiore pre-calcolo con equazione aggiornata ed evidenziazione in rosso (`#C81E1E`) del solo conto corrente, preservazione delle divisioni `:` / `÷` tra monomi sia nella trascrizione/anteprima della seconda pagina sia nelle pillole blu (svolte in un unico box con inversione del divisore, semplificazione e moltiplicazione) ed eliminazione dei riquadri informativi ridondanti/inutili nei box (come *«Dopo i calcoli svolti, raccolgo i termini mantenendo i segni.»* quando non ci sono termini da raccogliere) e delle anticipazioni nei box `Isolo x^k`. Conserva inoltre integralmente tutto ciò che era nella produzione **9553**: raggruppa in un unico box le catene verificabili di moltiplicazioni/divisioni e di addizioni/sottrazioni di termini simili o frazioni compatibili (con istruzioni puramente numeriche quando non compaiono lettere), introduce il percorso guidato con sostituzione di potenza $t=x^k$ e $t=(ax+b)^k$ ($2\le k\le 12$, incluse fratte come $\frac{1}{5-x^4}+\frac{1}{x^4-3}=2$) con radici reali esatte $\sqrt[k]{r}$, ed eredita integralmente l'eliminazione dei box passivi di semplice rilettura dei coefficienti ($a,b,c$ nelle quadratiche/biquadratiche e analoghi passi nelle funzioni elementari), mostrando i coefficienti con il loro segno nella guida visiva sopra il calcolo del delta (così $x^2-5x+6=0$ richiede solo 3 box di calcolo effettivo: $\Delta$, $x_1$, $x_2$), la lettura vocale integrale delle formule multilinea (`\begin{gathered}`, `\begin{cases}`), dei logaritmi con base e degli insiemi numerici senza comandi LaTeX, la gestione non punitiva della scrittura a mano incerta o difforme tra IA e ONNX locale («AVEVO SCRITTO UN ALTRO VALORE»), i messaggi d'errore orientativi non risolutivi per discalculia, il blocco del focus nella calcolatrice, l'ordine algebrico naturale sui casi impossibili in $\mathbb{R}$ (prima $x^2=-1$, poi la spiegazione), l'avviso sulle disequazioni e l'avvio deterministico locale se il servizio IA non risponde. Conserva inoltre il raggruppamento dei prodotti tra polinomi in al massimo `max(m,n)` box, le **forme ridotte** e il **raccoglimento a fattor comune** quando manca un termine, le **formule numeriche complete di delta e incognite** nelle pillole blu e nel PDF, l'assenza di verifiche finali e la non moltiplicazione per l'unità. La soluzione opzionale mostra la notazione matematica e quella da tastiera. Nel primo box dopo la normalizzazione si mostra la forma normale già raggiunta senza ripetere espressioni precedenti non sviluppate; le sessioni prive di box passivi restano invariate, mentre quelle con i vecchi box sui coefficienti migrano preservando le risposte già confermate. Le condizioni originali restano, con controlli esatti interni. Nei casi verificabili sono segmentati anche i calcoli prima della forma normale; per una somma o differenza fra due frazioni verificabili, invece, m.c.m., numeratori e possibile semplificazione restano nello stesso box. Il percorso numerico è più limitato del motore matematico sottostante: non tutte le forme parametriche, simboliche o complesse sono disponibili nell’interfaccia. Per esempi e limiti aggiornati vedere `COPERTURA-EQUAZIONI.md` e la guida PDF. Nuove app per problemi di matematica, geometria o fisica vanno progettate e verificate come varianti; non esistono già come funzionalità universali.

## Produzione 10140 (20 dicembre 2026) — niente schermo intero, colonna unica, ripresa con «indietro»

Tre richieste dell'utente del 20 dicembre, tutte soddisfatte nel deploy **10140** (checkpoint applicativo `c5c7913`, `c5c79134035acd601da323cb68491a4b45361b4f`). Il blog si aggiorna solo incollando nel post il nuovo **Codice 2** (DOCX dei codici) dopo il consenso esplicito dell'utente: fino ad allora il blog mostra ancora il vecchio pulsante e il ritorno con «indietro» riparte dalla prima pagina, ma l'app nuova non si rompe, non si allarga e non cambia ordine neppure con la cornice vecchia (prova una tantum del 20/12 con la cornice vecchia, schermo intero vero e «finto», 1366 e 390 px: colonna 760 px, pulsanti uguali, nessun errore JavaScript).

1. **Pulsante SCHERMO INTERO eliminato definitivamente.** «Il pulsante SCHERMO INTERO ancora non funziona bene: elimina definitivamente questo pulsante. Sul PC l'app si allarga troppo cambiando anche l'ordine degli elementi sia nella seconda che terza pagina. Anche sul pc gli elementi devono comparire sempre nello stesso ordine e non allargarsi troppo.» La cornice (**Codice 2 v5**, `cornice-dinamica/embed-equazioni-dedicata.html`, 24.279 byte, SHA-256 `26c5f6939a5a3de07b6e2923c54cec7d9330fdee32b3e7e5e9ed0f04a4bcee50`) non ha più il pulsante né il suo codice (nessun `requestFullscreen`, `.lf-fs-finto`, `labvisivo:picker`, `labvisivo:gesture`); `src/lib/heightSync.ts` (98 righe) misura solo l'altezza compatta, risponde al `labvisivo:ping` e `openFilePicker()` è un semplice `input.click()`. Le pagine 2 e 3 sono sempre in **colonna unica larga al massimo 760 px** (pulsanti della seconda pagina da 560 px) con **gli stessi elementi nello stesso ordine** a 390, 748, 1024, 1366 e 1920 px (`scripts/test-layout-larghezze-ui.cjs`). Un vecchio messaggio `labvisivo:fullscreen` di una cornice già incollata nel blog è ignorato (si risponde con l'altezza compatta).
2. **Icona del robot tolta** dal pulsante CONFERMA ESERCIZIO (`src/components/EquationInput.tsx`): resta il solo testo; `test-pulsanti-seconda-pagina-ui`, `test-ia-ui-live` e `test-layout-larghezze-ui` falliscono se l'icona ricompare.
3. **Ripresa del calcolo dopo un cambio di pagina del blog** (`src/lib/ripresaCalcolo.ts`). Se lo studente va per errore in un'altra pagina del blog e torna con il pulsante «indietro» del browser, l'app riprende **dal punto esatto**: pagina, esercizio, box già svolti e bozza del box attivo (testo scritto, tratti a mano, tentativi e «MOSTRA SOLUZIONE» aperta). Come funziona: nella cornice la chiave di sessione è stabile (`widget-equazioni-calcoli-v2:cornice`, non più legata al codice casuale che la cornice genera a ogni caricamento); il nuovo Codice 2 legge il tipo di navigazione della pagina del blog e, solo se è `back_forward`, aggiunge `ripresa=1` all'indirizzo dell'app. Con F5, il pulsante RICARICA della cornice, un normale collegamento o una scheda nuova l'app riparte dalla prima pagina e cancella il lavoro precedente. Prova: `scripts/test-ripresa-cambio-pagina-ui.cjs` con la cornice vera in pagine che imitano il blog (`scripts/cornice-prova.cjs`; `FRAME_FILE=<file>` prova un'altra cornice); Chromium senza «bfcache» ricarica la pagina al ritorno, il caso più difficile.

- **Collaudo.** Regressione di 26 prove browser (24 mantenute + 2 nuove) in tre giri: 24 su 26 al primo (2 leggevano la sessione con la vecchia chiave), 12 su 14 al secondo (2 collaudi obsoleti: chiave di sessione e una VERIFICA finale attesa nel PDF, contro la regola BES), 2 su 2 al terzo; `tsc --noEmit`, `scripts/check-source.mjs`, `npm run test:portable` e i 11 test del generatore di cornici superati. Sul sito pubblicato (deploy 10140) superati `test-layout-larghezze-ui` (390, 1024, 1920 px), `test-ripresa-cambio-pagina-ui`, `test-cornice-produzione-live`, `test-pulsanti-seconda-pagina-ui` e `test-cornice-prod-aggiornata` (riscritto: prima leggeva una pagina statica del 14 novembre). Le prove usano IA, microfono e sintesi vocale simulati. **Non provati:** telefoni, iPad e schermi fisici, screen reader, «bfcache» reale dei browser mobili.
- **Eliminati.** `scripts/test-cornice-fullscreen-ui.cjs`, `scripts/test-cornice-schermo-intero-ui.cjs` e `scripts/test-schermo-intero-foto-ui.cjs` (provavano il pulsante eliminato). 17 collaudi usano la nuova chiave di sessione in cornice.
- **Generatore di cornici.** `cornice-dinamica/genera-cornice.py` produce ancora la cornice con schermo intero per le ALTRE app; il Codice 2 di Equazioni è mantenuto a mano e si verifica con `python3 cornice-dinamica/genera-cornice.py --verifica cornice-dinamica/embed-equazioni-dedicata.html --url "https://widget-metacognitivo-equazioni.easy-peasy.site/" --senza-schermo-intero` (già in `npm run test:portable`).
- **Da non reintrodurre:** lo schermo intero in qualsiasi forma (pulsante, `requestFullscreen`, `labvisivo:fullscreen`/`picker`/`gesture`, classi `lf-fullscreen`, `lf-cornice-fullscreen`, `lf-own-tall`, sonde dell'altezza dell'host), colonne multiple o regole che dipendano dalla larghezza dell'host, l'icona del robot.

## Produzione 10098 (18 dicembre 2026) — sistemi per sostituzione, niente frazioni annidate, ascolto di Lingue Facili

Rispetto alla 9799 (30 novembre) l'app si chiama **Calcolatrice metacognitiva per equazioni** (titolo dell'app, del PDF e della cornice: `src/lib/appInfo.ts`). Il dettaglio per file è in `AGENTS.md`, la copertura in `COPERTURA-EQUAZIONI.md`, la cronologia completa in `todo.md`.

- **Cornice Blogger rifatta (1–9 dicembre).** Il codice pronto resta `cornice-dinamica/embed-equazioni-dedicata.html` (SHA-256 `6bb8aea5c2721411b090dfe92d62fca95ea69a22932725327e65e51b389881e6`), ma ora è **generato** da `cornice-dinamica/genera-cornice.py` a partire dal modello verificato della Calcolatrice per proporzioni: (fino al 19 dicembre con lo schermo intero, poi eliminato il 20 dicembre: vedi «Produzione 10140»), immune al wrapper `<div style="text-align: center;">` di Blogger, font isolato `OpenDyslexicEquazioniCornice` da jsDelivr. `embed-equazioni-template.html` è la cornice storica (solo test di compatibilità) e `scripts/genera-cornice-font-inline.py` è storico: il suo `--check` non riconosce più la cornice corrente. Rigenerazione e collaudo: `cornice-dinamica/README.md`, `cornice-dinamica/CORNICE-PORTABILITA-IA.md`, `scripts/qa-cornice.mjs`, `scripts/test-layout-larghezze-ui.cjs`, `scripts/test-ripresa-cambio-pagina-ui.cjs` e `scripts/test-cornice-produzione-live.cjs` (confronta la cornice consegnata con l'app pubblicata).
- **Scrittura a mano più rapida** (9 dicembre): prefetch dell'IA al puntatore, sessione pre-riscaldata, modello rapido lato server, nessun confronto ONNX bloccante.
- **Punti 1–11 del 17 dicembre (deploy 10066).** Totale dei box in alto nella terza pagina; risposte libere nella seconda pagina (nessun feedback immediato: i box successivi partono dai valori scritti, `src/lib/freeBranch.ts`); microfono in ogni box e «DETTATURA VOCALE» accanto a «DIGITA IL VALORE»; «CALCOLATRICE SCIENTIFICA» (`CalculatorPanel.tsx`); invio del PDF per email (`src/routes/api/share-pdf.ts`: link diretto più `mailto`, PDF al massimo 2 MB, controllo `%PDF-`, limiti di frequenza; richiede lo storage descritto in `RENDER.md`); font minimo 14 pt e interlinea 1,5 (`scripts/audit-tipografia-ui.cjs`); formule in grassetto marrone (`src/lib/boxInlineFormulas.ts`); una sola pillola bianca per box.
- **Seconda pagina e pillola dei sistemi (19 dicembre).** I pulsanti della seconda pagina hanno lo stile della Calcolatrice per proporzioni (capsule da 560 × 56 px, terracotta `#A85838`; l'ultimo, con il robot, marrone `#6B2E15`) e «INSIEME DELLE SOLUZIONI» ha un titolo fisso senza «reali/complessi». Nei sistemi la pillola bianca, prima e dopo la risposta e nel PDF, riporta sempre tutte le equazioni (`src/lib/systemPill.ts`; collaudo `scripts/test-pillola-sistemi.ts`: 442 controlli su 14 sistemi e 116 box; censimento dei sistemi dei collaudi: 602 box su 602). Corretti anche `\left(−2\right)²` non evidenziato nella pillola «prima» e i blocchi annidati nel PDF.
- **[SUPERATO il 20 dicembre 2026: lo schermo intero è stato eliminato (deploy 10140); cronologia storica, da NON reintrodurre]** **Schermo intero con la cornice del blog** (19 dicembre). Con il codice già incollato su Blogger la seconda pagina a schermo intero si vedeva solo in parte: Blogger avvolge l'iframe in un `<div style="text-align: center;">` e l'iframe restava a ≈ 640 px. Nessuna modifica al blog: `src/lib/heightSync.ts` misura con una sonda `IntersectionObserver` lo spazio che l'host mostra davvero e porta l'iframe sul bordo dello schermo (nessuna fascia vuota, nessun taglio), si accorge se la finestra cresce dopo il messaggio e, all'uscita, riporta l'iframe all'altezza compatta (642 px) senza oscillazioni. Anche «Ricarica» restando a schermo intero lascia l'iframe sul bordo (la scritta «App online» non fa più perdere 45 px) e la cornice non mostra l'errore «App non raggiungibile». Prova: `scripts/test-cornice-schermo-intero-ui.cjs` (32 scenari: laptop 1366, desktop 1920, iPad e Android verticali × 4 flussi × 2 ordini degli eventi).
- **[SUPERATO il 20 dicembre 2026: lo schermo intero è stato eliminato (deploy 10140); cronologia storica, da NON reintrodurre]** **CARICA UNA FOTO a schermo intero e pulsante CONFERMA ESERCIZIO** (19 dicembre, deploy 10123). Aprire il selettore di file o la fotocamera fa chiudere al browser lo schermo intero vero (su telefono e tablet quasi sempre): la cornice comunicava «uscito» e il widget tornava compatto. Ora l'app avvisa la cornice (`labvisivo:picker`, funzione `openFilePicker()` di `src/lib/heightSync.ts`, usata da CARICA UNA FOTO e SCATTA UNA FOTO) e la **nuova cornice** (`cornice-dinamica/embed-equazioni-dedicata.html`, Codice 2 del DOCX) **resta a tutto schermo «finto»** (classe `.lf-fs-finto`, posizione fissa su tutta la finestra) con la finestra di ritaglio e i suoi pulsanti interamente visibili; al primo tocco nell'app (`labvisivo:gesture`), alla chiusura del ritaglio o con il pulsante «Schermo intero» riprende lo schermo intero vero. Esce dallo schermo intero solo l'utente: con il pulsante «Schermo intero» quando è quello vero, con il tasto Esc o con il gesto di uscita del browser dopo aver ripreso lo schermo intero vero con un tocco. La cornice ricorda inoltre lo stato all'app appena pronta (`labvisivo:ready`): un'app ricaricata, o un pulsante premuto prima del caricamento, non perdono lo schermo intero. **La correzione richiede di incollare nel post il nuovo codice della cornice**: con la cornice vecchia l'app si comporta come prima. L'ultimo pulsante della seconda pagina si chiama **CONFERMA ESERCIZIO** (prima «COSTRUISCI L'ESERCIZIO CON L'IA»; stesso comportamento e stesso `data-testid="costruisci-esercizio"`). Prove: `scripts/test-schermo-intero-foto-ui.cjs` (42 scenari: laptop 1366, iPad e Android verticali × 7 flussi E1–E7 × 2 ordini degli eventi), `scripts/test-cornice-schermo-intero-ui.cjs` (32 scenari), `cornice-dinamica/test_genera_cornice.py` (9 test) e 25 prove prioritarie dell'interfaccia. Nel collaudo è emerso e si è corretto un difetto delle impostazioni massime di accessibilità (font 160%, interlinea 2,6, schermo da 390 px): il menù trasparente «MODALITÀ DI SVOLGIMENTO» (`.clone-mode-select` in `src/clone-widget.css`) aveva il contenuto interno più alto della sua casella e l'eccedenza, invisibile ma sensibile al tocco, copriva la parte alta del pulsante CONFERMA ESERCIZIO (un tocco apriva il menù invece di confermare). Ora il menù ha `overflow: hidden` e `scripts/test-accessibilita-massima.cjs` controlla che alto, centro e basso del pulsante ricevano il tocco.
- **[SUPERATO il 20 dicembre 2026: lo schermo intero è stato eliminato (deploy 10140); cronologia storica, da NON reintrodurre]** **Schermo intero stabile con le barre di scorrimento vere: niente tremolio e niente restringimento dopo CARICA UNA FOTO** (19 dicembre, deploy 10132). Segnalazione dell'utente: «quando metto la modalità schermo intero parte un tremolio dell'app e l'app si restringe erroneamente quando carico una foto». Causa: nei browser per computer le barre di scorrimento sono «vere» (15 px). Quando la cornice mostra o nasconde la sua barra, l'iframe si restringe o si allarga di 15 px; la «firma della finestra» di `src/lib/heightSync.ts` (`hostSignature()`) comprendeva `window.innerWidth`, quindi ogni variazione faceva ripartire la misura dell'altezza (la sonda dello spazio disponibile), l'iframe sporgeva o rientrava, la barra compariva e scompariva di nuovo e l'app oscillava senza fermarsi (nel post reale: 998, 1118, 1238 px) e, dopo CARICA UNA FOTO, poteva restare più bassa dello schermo. Le prove precedenti non lo vedevano perché Playwright in modalità headless nasconde le barre di scorrimento (`--hide-scrollbars`). **Correzione solo nell'app: la cornice resta quella del deploy 10123 e NON serve incollare di nuovo il Codice 2.** La firma non contiene più la larghezza; la larghezza conta solo se cambia di almeno 40 px (`hostChanged()` e `fsSigW`); un freno (`mayRestartMeasure()`) fa partire subito i primi tre riavvii della misura in 8 s (entrata, uscita, selettore di file), poi al massimo uno ogni 3 s, e dopo sei in 30 s non ne parte nessuno per 30 s o finché lo stato di schermo intero non cambia (`resetMeasureBrake()`): al peggio resta l'ultima altezza buona. Prove: le due prove dello schermo intero usano ora le barre di scorrimento vere (`SCROLLBAR=overlay` per tornare alle barre nascoste); `scripts/test-cornice-schermo-intero-ui.cjs` (32 scenari) campiona ogni 25 ms l'iframe e il contenuto e pretende «quiete» (nessun cambio a riposo); `scripts/test-schermo-intero-foto-ui.cjs` (56 scenari) controlla 1,5 s di quiete a ogni passo. Con le barre vere resta un solo ridimensionamento all'ingresso (circa 0,2 s, quando la barra compare): non è tremolio.
- **Sistemi per SOSTITUZIONE** (17 dicembre). I sistemi 2×2 (`numericSubstitution.ts`) e 3×3 (`numericThreeSubstitution.ts`) si risolvono per sostituzione; l'eliminazione resta solo di ripiego. Anche potenze, radici, valori assoluti, numeri complessi e frazioni usano la sostituzione (11 forme). Sistemi prima rifiutati e ora guidati con soli calcoli: `y=x²; y=−1`, `x²=−4; y=x`, `x²+y²=−1; x=y`. Con più di 15 box compare l'avviso iniziale «ATTENZIONE: QUESTA SOLUZIONE HA N BOX DI CALCOLO (PIÙ DI 15)».
- **Niente frazioni annidate.** Se nel percorso compare una frazione si moltiplicano entrambi i membri per il denominatore comune (`numericClearing.ts`, `numericLateClearing.ts`; audit su 2.253 forme: 0 frazioni annidate). Le righe lunghe vanno a capo sul telefono solo ai segni `+ − =` fuori dalle parentesi (`latexWrap.ts`); nel PDF A4 tornano righe intere.
- **Box minimi, senza ridondanze.** Un box «Moltiplico per M» per `x/7=−1`, `x/2=0`, `(1/10)x=−1`, `−(3/4)x=−1` (che altrimenti avrebbero 0 box) e il box «Isolo la x» con la regola dei segni per `−3x=−4`, `−x=3/4` e simili. Sono le uniche eccezioni dichiarate alla regola «nessun box banale»; `scripts/test-nessun-box-senza-calcolo.ts`, `scripts/test-un-box-termine-noto.ts` e `scripts/test-isolo-x-segno.ts` le fissano.
- **Eliminati su richiesta (18 dicembre), da non reintrodurre:** il menù «PROPRIETÀ DELLE EQUAZIONI DA UTILIZZARE» con la sua scheda, lo specchietto sotto «INSIEME DELLE SOLUZIONI», le scritte sui tentativi («CORRETTO AL PRIMO TENTATIVO» e simili), le stelle, i giudizi e «Risposte giuste al primo colpo» da schermata finale e PDF (il conteggio resta solo interno, `data-attempts`), e i file `EquationApp.tsx`, `ocr.ts`, `equationProperties.ts`, `useReadAloud.ts`.
- **Distanze.** I 6 pulsanti della seconda pagina stanno alla stessa distanza (`--clone-action-gap`: 12 px; le cornici a schermo intero compatte non esistono più dal 20 dicembre); gli spazi della terza pagina seguono un solo fattore, ×1,6 (`--p3-k`). Menù di scelta: `ChoiceMenu.tsx` con ripiego `ChoiceMenuFallback.tsx`.
- **ASCOLTO come in Lingue Facili** (deploy 10098). La barra usa lo stesso motore della repository «Lingue-Facili-Applicazione» (commit `5f04407`): legge a blocchi nell'ordine visivo, evidenzia il blocco letto (contorno marrone e alone giallo, attributo `data-lf-reading`) e lo porta in vista anche dentro la cornice, esclude la barra di accessibilità e la privacy chiusa, si ferma se cambiano pagina o contenuto (evento `ascolto:contenuto-cambiato`) e resiste ai difetti dei browser (audio bloccato, voce che non risponde, lettura interrotta, elenco voci vuoto, voce italiana assente con avviso chiaro). Adattamenti propri del widget, marcati `[EQUAZIONI]`: le formule KaTeX si leggono dal LaTeX in italiano parlato con pause prima di «uguale», «più» e «meno». File: `src/lib/readAloud.ts`, `src/hooks/useAccessibleReadAloud.ts`, `src/lib/mathSpeech.ts`. Prove: `scripts/test-ascolto-lettura.ts` (94 verifiche, in `test:portable`), `scripts/test-ascolto-ui.cjs` con `scripts/ascolto-motore-finto.cjs` (sintetizzatore simulato). Una prova con voce vera su un dispositivo resta da fare.
- **Collaudo della 10098.** `tsc --noEmit` senza errori; 57 test portabili senza fallimenti; 61 prove browser verdi; audit tipografico conforme; sul sito pubblicato 37 prove su 37 verdi. Le prove usano IA, microfono e sintesi vocale simulati.
- **Pubblicazioni da 9799:** 9991 (`3a55f3c`), 10066 (`a64f582`, punti 1–11), 10085 (`003d354`), 10087 (`a0939da`), 10092 (`41bf66d`), 10093 (`87b07fe`), 10098 (`224fea8`), 10109 (19 dicembre: pulsanti della seconda pagina e pillola dei sistemi), 10119 (`e496fb3`: schermo intero con la cornice del blog), **10123** (`a1a6f9d`: CARICA UNA FOTO a schermo intero e CONFERMA ESERCIZIO), 10132 (`514ac95`: schermo intero stabile), **10140** (`c5c7913`, 20 dicembre: schermo intero eliminato, colonna unica, icona del robot tolta, ripresa con «indietro»).
- **Lacuna nota da chiudere al prossimo rilascio:** `docs/tipologie-supportate.html` e `public/tipologie-supportate-e-limiti.pdf` (guida PDF scaricabile dall'app) dicono ancora che i sistemi lineari si risolvono con «eliminazioni graduali»; ora il metodo è la sostituzione. Aggiornare insieme sorgente e PDF (`bash scripts/genera-tipologie-pdf.sh`) richiede un nuovo deploy: non è stato fatto per non cambiare gli asset pubblicati.

## Produzione 9799 (30 novembre 2026) — Schema grafico progressivo del metodo di Ruffini

La produzione attiva **9799** (`https://widget-metacognitivo-equazioni.easy-peasy.site/`, checkpoint runtime `46a45d8`) introduce la rappresentazione schematica scolastica della regola di Ruffini per tutte le scomposizioni polinomiali reali e complesse (grado 3–6, inclusi termini mancanti, radici frazionarie e turni multipli):
- **Tabella SVG progressiva nei box (`src/lib/ruffiniSchema.ts`, `src/components/RuffiniDiagram.tsx`, `src/lib/equazioni.ts`, `src/lib/numericComplexHigher.ts`, `src/lib/numericTrace.ts`, `PROGRESS_PILL_VERSION = 6`):** due linee verticali (radice a sinistra, termine noto a destra) e una linea orizzontale; nel primo box del turno compaiono le etichette «radice», «termine noto!» e la freccia di abbassamento del primo coefficiente; per il calcolo corrente compaiono solo i valori già confermati nei box precedenti, le frecce rosse guidate (moltiplicazione `×` verso la radice e somma in colonna) e il segnaposto tratteggiato `?` (supportando sia il passo combinato sia la suddivisione prodotto/somma), senza mai anticipare il risultato del box corrente né colonne future.
- **Pillola blu completata e PDF (`src/components/EquationClone.tsx`, `src/lib/equationPdf.ts`):** alla conferma dell'ultimo box di ciascun turno, la pillola blu mostra lo schema di Ruffini completato (compreso il resto `0`) sopra al quoziente `Q(x)`; nel PDF stampabile lo stesso schema completato viene riportato centrato e senza colore rosso solo per i turni effettivamente confermati.
- **Accessibilità e collaudi (`src/clone-widget.css`, `scripts/test-ruffini-schematico.ts`, `scripts/test-ruffini-ui.cjs`):** supporto completo a tastiera (`←`/`→`/`Home`/`End`), `aria-label` descrittivo e modalità Alto Contrasto (griglia bianca e frecce/evidenziazioni gialle `#ffdf80` su sfondo nero), verificato su desktop 1440 px, mobile 390 px, Alto Contrasto e stampa PDF A4.

## Produzione 9670 (25 novembre 2026) — 4° anno, binomi complessi, pillola rossa pre-calcolo, divisioni `:` / `÷`, COMPLETA ESERCIZIO e rimozione box ridondanti

La precedente produzione **9670** (checkpoint runtime `86eb5a7`, integralmente conservata nella 9799) estende il percorso numerico senza quiz (`buildNumericalEquation`) e l'interfaccia dei box con:
- **Binomi complessi di grado 3–12 e percorsi in $\mathbb{C}$ (`src/lib/numericComplexHigher.ts`):** binomi $ax^n+b=0$ e traslati $a(px+q)^n+b=0$ anche a coefficienti in $\mathbb{Q}(\mathrm{i})$ con radici algebriche esatte o righe di De Moivre, binomi e sostituzioni fratte in $\mathbb{C}$ con esclusione delle C.E., equazioni di 1°/2° grado in $\mathbb{Q}[\mathrm{i}]$, equazioni col coniugato `conj(x)`/$z$, trinomie e polinomi scomponibili in $\mathbb{C}$.
- **Esponenziali, logaritmiche e goniometriche del 4° anno (`src/lib/numericFourthYear.ts`):** esponenziali con basi commensurabili ($4^x=8$), base $\mathrm{e}$, sostituzioni e forme logaritmiche esatte ($2^x=5$, $\mathrm{e}^{2x+1}=7$); logaritmiche con proprietà nella stessa base, cambi di base interi ($\log_2 x+\log_4 x=3$), sostituzioni e C.E.; goniometriche in radianti con angoli notevoli, fasi in `pi`/`π`, potenze `sin^2(x)`/`sen^2(x)`, identità pitagorica, omogenee di 1° e 2° grado, metodo dell'angolo aggiunto ($\sqrt{3}\sin x+\cos x=1$), duplicazione, annullamento del prodotto e confronto. Rimossi inoltre i passi residui `Verifica` da `src/lib/symbolicElementary.ts`.
- **Pillola superiore pre-calcolo in ogni box (`src/lib/equationPreBoxPill.ts`):** subito dopo il titolo `BOX N` e prima del segmento da calcolare, ogni box mostra l'equazione completa aggiornata evidenziando in rosso (`#C81E1E`) soltanto il conto richiesto nel box corrente, senza anticipare risultati futuri (`scripts/test-pillola-rossa-box.ts`: 972 esercizi e 3.874 box verificati).
- **Pulsante facoltativo «COMPLETA ESERCIZIO» (`src/components/EquationClone.tsx`):** disponibile in ogni box della terza pagina; solo se premuto esplicitamente dall'utente, completa tutti i box rimanenti e porta direttamente al pulsante **SCARICA PDF** con l'intero esercizio svolto nel PDF (`scripts/test-completa-esercizio.ts`: 864 esercizi / 3.550 box e 22 PDF completi).
- **Divisioni con `:` / `÷` tra monomi preservate (`src/lib/guidedPolynomialDivision.ts`, `src/components/EquationInput.tsx`, `src/lib/keyboardNotation.ts`, `src/lib/equationNotationLatex.ts`):** divisioni come `5x : 10x` restano in forma esplicita `:` / `÷` sia nella trascrizione e nell'anteprima della seconda pagina (tastiera, foto OCR, dettatura vocale/testo, grafia) sia nelle pillole blu, senza essere trasformate in frazioni impilate; l'utente svolge l'intero calcolo in un unico box invertendo il divisore, semplificando e moltiplicando (`scripts/test-divisione-monomi-box.ts`).
- **Rimozione dei riquadri informativi ridondanti e anti-anticipazione (`src/lib/numericExercise.ts`, `src/lib/equazioni.ts`, `src/lib/numericSystems.ts`, `src/lib/numericComplexHigher.ts`, `PROGRESS_PILL_VERSION = 5`):** eliminato il riquadro *«Dopo i calcoli svolti, raccolgo i termini mantenendo i segni.»* e le altre indicazioni ridondanti/ripetitive nei box e nella schermata finale; rimossa l'anticipazione del risultato sopra i box `Isolo x^k` per $a\neq 1$; le sessioni già salvate si aggiornano automaticamente preservando le risposte confermate (`scripts/test-nessun-box-senza-calcolo.ts`: 914 percorsi e 3.537 box).
- **Nuovi test e PDF statici:** `scripts/test-divisione-monomi-box.ts`, `scripts/test-pillola-rossa-box.ts`, `scripts/test-completa-esercizio.ts`, `scripts/test-complessi-grado-superiore.ts` e `scripts/test-quarto-anno.ts` (inclusi in `pnpm test:portable`) più il confronto indipendente `python3 scripts/test-quarto-anno-sympy.py` (90 equazioni e 423 punti/radici verificati in SymPy). Aggiornati anche `docs/tipologie-supportate.html`, `public/tipologie-supportate-e-limiti.pdf` (7 pagine PDF/UA-1) e `public/guida-notazioni-matematiche.pdf` (5 pagine PDF/UA-1).

## Produzione 9553 (23 novembre 2026) — catene di fattori/addendi in un box e sostituzione di potenza

Nei casi numerici, monomiali e frazionari verificabili, una catena di moltiplicazioni/divisioni o una somma/differenza di termini simili richiede un solo box per l'intero gruppo. Per esempio `2·4·4` e `2·2·2` si calcolano ciascuno in un box (con istruzioni prive di riferimenti a lettere assenti); poi `32+8` in un altro. Lo stesso vale per i coefficienti dei risultanti dei sistemi e per più frazioni compatibili. Si mantengono segni, parentesi, priorità, ordine delle divisioni e C.E.; i gruppi di precedenza diversa rimangono separati quando necessario. Per `1/3+2/5+1/2` si accettano `(10+12+15)/30`, `37/30` e `74/60`. Nella stessa produzione 9553 è attivo il percorso guidato con sostituzione di potenza $t=x^k$ e $t=(ax+b)^k$ ($2\le k\le 12$, `src/lib/powerSubstitution.ts`) per equazioni fratte, binomie e trinomie riconducibili, con C.E. in $t$, ritorno graduale a $x$ e radici reali esatte $\sqrt[k]{r}$ (ad esempio $\frac{1}{5-x^4}+\frac{1}{x^4-3}=2 \implies x=\pm\sqrt{2}$). Le pillole e il PDF mostrano solo quanto confermato, senza anticipare i gruppi successivi. Una sessione già avviata mantiene i box precedenti: avviare un nuovo esercizio per la nuova suddivisione. La copertura resta limitata ai casi verificabili.

## Revisione BES/discalculia, box di solo calcolo effettivo e radicali — produzione 9458

Il generatore evita box di mera ricopiatura, riletture passive di coefficienti già scritti, risultati già mostrati e calcoli inutili nei casi verificati; nei sistemi quadratici a coefficiente unitario snellisce anche la sostituzione finale di $y$ (ad esempio $x^2+y^2=5;\; y=x-1$ passa a 8 box di vero calcolo). L'equazione `(sqrt(x)+2)/(x^(-1)+1)=sqrt(x)` viene risolta con sostituzione `t=sqrt(x)`, condizioni di esistenza e cinque box di calcolo; il percorso esclude `t=0` e porta a `x=1/4`. Altri casi irrazionali/fratti sono documentati in `COPERTURA-EQUAZIONI.md`; radicali e combinazioni arbitrarie non sono tutti supportati. I controlli portabili (`scripts/test-nessun-box-senza-calcolo.ts`, `scripts/test-coefficiente-secondo-grado.ts`, `scripts/test-pillole-equazioni.ts`) e il collaudo UI/PDF `scripts/test-correzioni-bes-terza-liceo-ui.cjs` verificano un campione di 568 percorsi e 2.036 box attivi (zero box privi di calcolo effettivo), oltre a TTS multilinea, disambiguazione grafia, ordine delle spiegazioni, fallback locale e messaggio sulle disequazioni; non dimostrano tutte le espressioni possibili. Per la spuria mostra il fattore da risolvere senza anticipare la risposta; pillole e PDF registrano la formula numerica solo dopo conferma. Le prove in browser su produzione hanno usato dati fittizi e IA simulata; non equivalgono a collaudi su dispositivi fisici, grafie personali o voce reale.

## Somme e differenze tra due frazioni, forme ridotte e formule numeriche nel PDF — revisione della 9390 conservata

Per le coppie di frazioni numeriche o di coefficienti di termini simili supportate, il box mostra il denominatore comune e i prodotti ancora da eseguire al numeratore. Per `2/4+3/2` accetta `(2+6)/4`, `8/4` e `2`; la riduzione è facoltativa e la pillola conserva la forma effettivamente confermata. Nella produzione 9390 i termini ulteriori erano affrontati a coppie; la produzione 9553 del 23 novembre raggruppa invece tutti gli addendi compatibili nello stesso box. La stessa progressione alimenta il PDF; una sessione già avviata conserva i suoi box e le sue risposte. I denominatori letterali e le altre espressioni fuori dai casi verificabili conservano i percorsi specifici del motore: non si promette una copertura universale.

Quando nell'equazione manca il termine noto o un termine intermedio (equazioni monomie $ax^k=0$, spurie $ax^2+bx=0$, pure/binomie $ax^k+c=0$ in $\mathbb{R}$ e $\mathbb{C}$, e polinomiali senza termine noto $x^m\cdot Q(x)=0$ anche in variabile ausiliaria $t$), il percorso usa direttamente l'annullamento della potenza, le forme ridotte o il raccoglimento a fattor comune senza applicare la formula standard, senza chiedere di individuare un termine noto assente e senza chiedere $\sqrt{0}$. Nelle equazioni di secondo grado complete (e biquadratiche complete), sia le pillole blu sia il PDF riportano la formula numerica sostituita seguita dal valore per $\Delta$ e per ciascuna incognita ($x_1$, $x_2$, $t_1$, $t_2$). I test `scripts/test-somme-frazioni.ts` e `scripts/test-forme-ridotte-e-pdf.ts` sono inclusi in `pnpm test:portable`; i confronti indipendenti con SymPy si eseguono con `python3 scripts/test-somme-frazioni-sympy.py` e `python3 scripts/test-forme-ridotte-sympy.py`. Le prove browser usano dati fittizi e IA simulata: non certificano grafia, voce o dispositivi reali.

## INIZIA DA QUI

- **`REBUILD.md`** — ricostruzione della stessa app dalla repository GitHub.
- **`ADATTARE.md`** — indicazioni per IA e sviluppatori per nuove versioni per problemi di matematica, geometria e fisica.
- **`docs/GUIDA-CLONAZIONE-PROBLEMI.md`** — guida completa per clonare l'app e sviluppare varianti, con esempi e test indipendenti per le tre discipline.
- **`scripts/clona-app.py`** — copia isolata e verificabile della sorgente e creazione di un brief per le varianti; non crea un solutore di problemi né pubblica l'app.
- **`RENDER.md`** — trasferimento a Render tramite GitHub e database separato.
- **`ACCESSIBILITA.md`** — misure inclusive, file da riutilizzare e prove.
- **`FILOSOFIA-DSA.md`** — passi progressivi, feedback e non anticipazione delle risposte.
- **`AGENTS.md`** — vincoli per l'agente IA, privacy e sicurezza dei dati.
- **`PROMPT_IA.md`** — prompt pronti per ricostruire o creare nuove varianti di matematica, geometria e fisica.
- **`docs/tipologie-supportate.html`** e **`public/tipologie-supportate-e-limiti.pdf`** — sorgente modificabile e guida PDF taggata scaricabile dall'app. Quando cambia la copertura, aggiorna entrambi; con WeasyPrint rigenera il PDF tramite `bash scripts/genera-tipologie-pdf.sh`, poi controlla pagine, font e collegamento.
- **`docs/guida-notazioni-matematiche.html`** e **`public/guida-notazioni-matematiche.pdf`** — guida scaricabile alla digitazione, con comandi verificati, punto e virgola per sistemi ed esempi originali. Aggiorna il sorgente e rigenera con `bash scripts/genera-guida-notazioni-pdf.sh`; il controllo `scripts/test-guida-digitazione.ts` verifica i comandi, ma un PDF taggato non costituisce una certificazione di accessibilità.
- **`cornice-dinamica/README.md`** — uso e rigenerazione della cornice per Blogger; il codice pronto è `embed-equazioni-dedicata.html`; per portare la cornice su un'altra app leggi anche `cornice-dinamica/CORNICE-PORTABILITA-IA.md`.

La produzione attualmente documentata è la **10140**, pubblicata il 20 dicembre 2026 dal checkpoint applicativo `c5c7913` (`c5c79134035acd601da323cb68491a4b45361b4f`): elimina lo schermo intero, tiene le pagine 2 e 3 in colonna unica di al massimo 760 px, toglie l'icona del robot da CONFERMA ESERCIZIO e fa riprendere il calcolo con «indietro» del blog (con il nuovo Codice 2); aggiunge alla **10098** del 18 dicembre 2026 (checkpoint `224fea8`, `224fea806b6ba5436ceed5a555b9204ae964af60`) i pulsanti della seconda pagina come nella foto, la pillola bianca dei sistemi con tutte le equazioni, il pulsante CONFERMA ESERCIZIO (dal 20 dicembre senza icona del robot) e la cronologia dello schermo intero del 19 dicembre (10119, 10123, 10132), eliminato poi il 20 dicembre, come descritto nelle sezioni «Produzione 10140» e «Produzione 10098». La base che la 10098 conserva è la **9799** del 30 novembre 2026, checkpoint applicativo `46a45d8` (`46a45d8c197214adb99b330b15b4f6be41cefa28`), pubblicata dopo anteprima condivisa e consenso esplicito (precedenti produzioni: **9670** del 25 novembre 2026, checkpoint `86eb5a7`; **9553** del 23 novembre 2026, checkpoint `39b57a0`; **9458** del 20 novembre 2026, checkpoint `42dd752`). Comprende lo schema grafico progressivo del metodo di Ruffini nei box guidati, nella pillola blu di riepilogo e nel PDF (`PROGRESS_PILL_VERSION = 6`), i percorsi guidati del 4° anno e i binomi complessi di grado 3–12, la pillola superiore pre-calcolo con evidenziazione in rosso del conto corrente, il pulsante facoltativo **COMPLETA ESERCIZIO** con PDF svolto, la preservazione delle divisioni `:` / `÷` nella seconda pagina e nelle pillole blu (svolte in un unico box), l'eliminazione dei riquadri informativi ridondanti/inutili nei box, il raggruppamento in un solo box delle catene di fattori e addendi, le sostituzioni di potenza $t=x^k$ / $t=(ax+b)^k$ con radici esatte $\sqrt[k]{r}$ e tutte le revisioni BES/discalculia delle produzioni 9458 e 9412: TTS completo per formule multilinea e simboli, rimozione dei box passivi sui coefficienti con guida visiva sopra il delta, disambiguazione e rettifica non punitiva della scrittura a mano, indicazioni orientative in caso di errore, focus intrappolato nel promemoria calcolatrice, ordine logico per le equazioni pure impossibili in $\mathbb{R}$, avviso dedicato sulle disequazioni, avvio deterministico locale quando il servizio IA non è raggiungibile, forme ridotte e raccoglimento senza coefficienti assenti né $\sqrt{0}$, formule numeriche complete di $\Delta$ e della formula risolutiva nel PDF e nelle pillole blu, somme/differenze di due frazioni in un box con risposte equivalenti, prodotti tra polinomi in al massimo `max(m,n)` box, assenza di verifiche finali, monomi senza puntino tra coefficiente e lettera e preparazione delle fratte senza potenze superflue di 1. La revisione è stata verificata con dati fittizi; nelle prove dell'interfaccia l'IA è stata simulata. I successivi commit di sole note non equivalgono a nuovi deploy. Un nuovo ZIP non implica un nuovo deploy, né la pubblicazione aggiorna automaticamente gli ZIP precedenti. Il pacchetto non contiene credenziali, dati, database o `node_modules`; foto, dettato e riconoscimento visivo IA richiedono configurazione e chiave autorizzata, mentre le equazioni digitate e supportate dal motore possono avviarsi anche con il solo percorso deterministico locale. Le varianti per problemi non sono già implementate e richiedono motori e verifiche specifici.

Comandi di base dalla radice con Node 22, Corepack e Python 3:

```sh
corepack pnpm install --frozen-lockfile --prod=false
corepack pnpm check
corepack pnpm test:portable
# build Cloudflare:
corepack pnpm verify
# build Node/Render separata:
corepack pnpm build:render
```

`pnpm test:portable` (57 script TypeScript e due comandi Python, inclusi `scripts/test-ascolto-lettura.ts`, `scripts/test-un-box-termine-noto.ts`, `scripts/test-isolo-x-segno.ts`, `scripts/test-frazioni-annidate-equazioni.ts`, `scripts/test-limite-15-box.ts`, `scripts/test-ruffini-schematico.ts`, `scripts/test-divisione-monomi-box.ts`, `scripts/test-pillola-rossa-box.ts`, `scripts/test-completa-esercizio.ts`, `scripts/test-complessi-grado-superiore.ts` e `scripts/test-quarto-anno.ts`; per i collaudi browser/PDF vedere `scripts/test-ruffini-ui.cjs`, `scripts/test-pillola-rossa-ui.cjs`, `scripts/test-completa-esercizio-ui.cjs`, `scripts/test-multi-fattori-addendi-ui.cjs`, `scripts/test-equazione-potenza-ui.cjs` e `scripts/test-correzioni-bes-terza-liceo-ui.cjs`) comprende `scripts/test-multi-fattori-addendi.ts`, `scripts/test-nessun-box-senza-calcolo.ts`, `scripts/test-equazioni-potenza-sostituzione.ts`, `scripts/test-equazioni-radicali-sostituzione.ts`, `scripts/test-forme-ridotte-e-pdf.ts`, `scripts/test-somme-frazioni.ts`, `scripts/test-coefficiente-secondo-grado.ts` (prima indicazione dei coefficienti e condizioni), `scripts/test-prodotti-limite-box.ts` (limite max dei monomi, progressione e PDF), `scripts/test-bes-delta-e-verifiche.ts`, `scripts/test-bes-prodotti-divisioni.ts`, `scripts/test-notazione-soluzioni-tastiera.ts` e `scripts/test-unita-denominatori.ts` (fattori unitari superflui nelle fratte), `scripts/test-monomi-unificati.ts`, `scripts/test-prodotti-polinomi-un-box.ts`, `scripts/test-notazione-e-pillole.ts`, `scripts/test-calcoli-numerici.ts`, `scripts/test-pillole-equazioni.ts`, `scripts/test-pdf-pillole.ts` e `scripts/test-forma-normale.ts`, con esempi, condizioni di esistenza, formule progressive senza ripetizioni e corrispondenza delle pillole con il PDF. Dopo i test, `python3 scripts/test-multi-fattori-addendi-sympy.py` e `python3 scripts/test-equazioni-potenza-sympy.py` verificano indipendentemente catene di fattori/addendi e sostituzioni di potenza; `python3 scripts/test-prodotti-limite-sympy.py` confronta indipendentemente i singoli gruppi e le pillole dei prodotti; `python3 scripts/test-bes-sympy.py` confronta indipendentemente i nuovi prodotti, le divisioni e le formule; `python3 scripts/test-calcoli-numerici-sympy.py` confronta le singole operazioni con SymPy e `python3 scripts/test-sistemi-numerici-sympy.py` confronta i sistemi lineari; `python3 scripts/test-forma-normale-sympy.py` controlla la preparazione, `python3 scripts/test-monomi-sympy.py` confronta i prodotti monomiali, `python3 scripts/test-prodotti-polinomi-sympy.py` controlla i prodotti monomio × polinomio e la progressione corrispondente, `python3 scripts/test-pillole-sympy.py` confronta indipendentemente le righe algebriche mostrate e `python3 scripts/test-unita-denominatori-sympy.py` controlla indipendentemente le trasformazioni dopo l’eliminazione dei denominatori. Questi confronti richiedono SymPy installato separatamente. I test UI con Playwright e percorsi locali richiedono adattamento e non sono portabili per impostazione predefinita.

Per preparare una copia isolata da ZIP estratto o Git pulito: `python3 scripts/clona-app.py --dest ../nuova-app --scopo identica`. Per una variante usa `--scopo matematica`, `geometria` o `fisica`; il brief generato è un incarico per l'IA, non un nuovo solutore già funzionante. Vedi `docs/GUIDA-CLONAZIONE-PROBLEMI.md`.

Non eseguire automaticamente migrazioni o seed su un database esistente. Leggere `RENDER.md` prima di impostare `DATABASE_URL` o pubblicare. Le prove con provider IA simulato non certificano il servizio IA reale.

---

## APPENDICE TECNICA GENERICA DELLO SCAFFOLD

La sezione seguente è conservata come documentazione tecnica di partenza per TanStack Start/Workers. **Le guide specifiche qui sopra prevalgono**: gli esempi generici su database, upload, autenticazione, AI e comandi di sviluppo vanno adattati a questa app e non autorizzano modifiche ai dati o deploy. In particolare il percorso Node/Render usa gli adattatori documentati in `RENDER.md`, non direttamente il runtime Workers descritto sotto.

# Web App Template (TanStack Start + Better Auth + Database)

React 19 + Tailwind 4 + shadcn/ui on **TanStack Start 1.x**, with Drizzle + Neon Postgres and Better Auth. Pages are rendered on the server, so search engines, AI search and link previews see real content. Server code runs in **Cloudflare's Workers runtime** (workerd), both in this sandbox and in production. It is not Node, so read "Runtime rules" below.

TanStack Start 1.0 came out in October 2026, after your training data. Several APIs were renamed. Use the API cheat sheet at the end of this file, not your memory, whenever you write routes, server functions or auth code.

---

## Quick Facts

- **File-based routing:** each file in `src/routes/` is a page. The route tree (`src/routeTree.gen.ts`) is generated by the dev server and the build. Never edit that file.
- **Server functions instead of an API layer:** read and write data with `createServerFn` in `src/server/<feature>.ts`. There is no tRPC, Express, axios client or REST layer.
- **Server-only code lives in `*.server.ts` files** (`db`, `auth`, sessions, AI, storage). The build refuses them in browser code. See "Server-only code".
- **Every page sets its own title and description** with `head()`.
- **Pages are prerendered or rendered per request:**
  - Pages that look the same for everyone are prerendered to static HTML at build time.
  - Pages that show database data or depend on the signed-in user are rendered on every request. List them in `PER_REQUEST_ROUTES` in `vite.config.ts`.
- **Auth is ready:** email and password plus Google sign-in, at `/login`.
- **Done means `pnpm verify` passes:** it checks forms, runs the production build and TypeScript.

---

## Build Loop

1. Add tables to `src/db/schema.ts`, then run `pnpm db:push`.
2. Write server functions in `src/server/<feature>.ts`. Each one gets a `.validator()` and a `.handler()`; the handler uses `db` and the session helpers.
3. Add pages in `src/routes/`:
   - Load data in the route's `loader` by calling your server functions.
   - Set `head()`.
   - Add the page to `STATIC_PAGES` in `src/routes/sitemap[.]xml.ts`, or to the database query there.
4. Pages that read the database or the session go in `PER_REQUEST_ROUTES` (`vite.config.ts`).
5. Run `pnpm verify` and fix everything it reports. Then check the pages in the browser (see "Checking your work").

---

## File Structure

```
public/              ← Static files served from "/" (images, favicon.svg)
src/
  routes/            ← Pages and server routes (file-based routing)
    __root.tsx       ← HTML shell: <head>, fonts, global layout, 404 page
    index.tsx        ← "/"
    login.tsx        ← Sign-in/sign-up page with Google (restyle it, keep its logic)
    sitemap[.]xml.ts ← /sitemap.xml (keep it complete)
    robots[.]txt.ts  ← /robots.txt
    api/auth/$.ts    ← Better Auth endpoint (do not change)
    api/upload.ts    ← File uploads (signed-in visitors)
  server/            ← Your server functions (createServerFn), one file per feature
  components/        ← Your components; shadcn/ui lives in components/ui
  db/schema.ts       ← Drizzle tables (Better Auth tables are already there)
  lib/
    db.server.ts       ← Drizzle client
    auth.server.ts     ← Better Auth config
    session.server.ts  ← readSessionUser / requireUser / requireAdmin
    session.ts         ← getCurrentUser (server function for routes and components)
    ai.server.ts       ← Easy-Peasy.AI: chat, text, images, speech, transcription
    storage.server.ts  ← saveFile / deleteFile
    upload.ts          ← uploadFile (browser helper for /api/upload)
    origin.ts          ← siteOrigin(request): the site's public address
    auth-client.ts     ← Better Auth client for components
  styles.css         ← Tailwind + theme tokens
  routeTree.gen.ts   ← GENERATED, never edit
scripts/check-source.mjs ← Form and SEO checks run by pnpm verify
vite.config.ts       ← PER_REQUEST_ROUTES lives here
.env                 ← Secrets; never print or commit
```

---

## Server-only code

A file whose name ends in `.server.ts` runs only on the server. The build fails when browser code imports one, and the error names the file and the import chain.

- **May import `*.server.ts`:** other `*.server.ts` files, the `.handler()` of a server function, and the `server.handlers` of a server route.
- **Must not:** components, route `loader`/`beforeLoad` code, hooks. Loaders also run in the browser when a visitor clicks a link, so a loader calls server functions, never `db` or `requireUser()` directly.
- Code that uses `db`, `auth`, `env`, secrets or `@tanstack/react-start/server` goes in a `*.server.ts` file or inside a handler.
- If the build reports `Import denied in client environment`, move that call into a server function and call the function instead.

## Routing

| File                                                   | URL                                                                              |
| ------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `src/routes/about.tsx`                                 | `/about`                                                                         |
| `src/routes/menu/index.tsx`                            | `/menu`                                                                          |
| `src/routes/blog/$slug.tsx`                            | `/blog/:slug` (param `slug`)                                                     |
| `src/routes/_app.tsx` + `src/routes/_app/settings.tsx` | `/settings`, wrapped in the `_app` layout (pathless layout; render `<Outlet />`) |

- The string in `createFileRoute('/blog/$slug')` must match the file's path. The dev server fixes it when you save, so just write it correctly.
- Links: `<Link to="/blog/$slug" params={{ slug }}>` from `@tanstack/react-router`. Use links (not `onClick` navigation) for anything a visitor or crawler should follow: the prerender crawl finds pages through links.
- A missing record: `throw notFound()` in the loader or the server function. The page then gets the 404 page and a real 404 status.
- Redirect: `throw redirect({ to: '/login', search: { redirect: location.href } })`.

---

## SEO (required on every page)

```tsx
export const Route = createFileRoute("/menu/")({
  head: () => ({
    meta: [
      { title: "Menu | Café Lume" },
      {
        name: "description",
        content: "Seasonal breakfast and lunch, served 8 to 3.",
      },
      { property: "og:title", content: "Menu | Café Lume" },
      {
        property: "og:description",
        content: "Seasonal breakfast and lunch, served 8 to 3.",
      },
    ],
  }),
  component: MenuPage,
});
```

- **Pages from the database:** build `head()` from the loader's data, as in `head: ({ loaderData }) => ({ meta: loaderData ? [{ title: \`${loaderData.name} | Site\` }] : [] })`.
- **Headings:** exactly one `<h1>` per page. Use meaningful link text and `alt` on images.
- **Sitemap:** keep `src/routes/sitemap[.]xml.ts` complete: every public static page, plus database pages from a query.
- **Absolute URLs** (sitemap, canonical links, links in emails): build them with `siteOrigin(request)` from `@/lib/origin`, never `request.url`. Behind the preview and the hosting, `request.url` holds an internal address.
- **Not for search engines:** private pages (dashboard, account, admin, login) get `{ name: 'robots', content: 'noindex' }`.

---

## Data: server functions and loaders

```ts
// src/server/bookings.ts
import { createServerFn } from "@tanstack/react-start";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { bookings } from "@/db/schema";
import { db } from "@/lib/db.server";
import { requireAdmin } from "@/lib/session.server";

const bookingInput = z.object({
  name: z.string().trim().min(1),
  email: z.string().email(),
  date: z.string(),
  guests: z.number().int().min(1).max(12),
});

export const createBooking = createServerFn({ method: "POST" })
  .validator((data: unknown) => bookingInput.parse(data))
  .handler(async ({ data }) => {
    const [row] = await db
      .insert(bookings)
      .values(data)
      .returning({ id: bookings.id });
    return { id: row.id };
  });

export const listBookings = createServerFn({ method: "GET" }).handler(
  async () => {
    await requireAdmin(); // only admins
    return db.select().from(bookings).orderBy(desc(bookings.createdAt));
  }
);
```

```tsx
// in a route
export const Route = createFileRoute("/admin")({
  loader: () => listBookings(),
  component: Admin,
});
function Admin() {
  const bookings = Route.useLoaderData();
  const router = useRouter();
  // after a change: await someMutation({ data }); await router.invalidate()
}
```

- Call a server function with an object: `createBooking({ data: { ... } })`. A GET function without input: `listBookings()`.
- Return plain JSON-friendly data. Dates arrive as `Date`.
- Throwing in a handler rejects the promise in the browser. Catch it and show the message.

## Database

- Neon Postgres through Drizzle (`drizzle-orm/pg-core` tables). Run `pnpm db:push` after each schema change.
- Neon's HTTP driver has no interactive transactions (`db.transaction` throws). Use `await db.batch([db.insert(a)..., db.update(b)...])` for writes that must succeed together.
- The database holds the user's real data, and the preview and the published app share it. Never delete, truncate or reseed tables that have rows without asking the user.
- Without `DATABASE_URL` the site still renders: `hasDatabase` (from `@/lib/db.server`) is false, sign-in is off, and any query throws "This app has no database yet".

## Authentication

- **Client:** `authClient.signIn.email`, `authClient.signUp.email`, `authClient.signOut()`, `authClient.useSession()` from `@/lib/auth-client`. `src/routes/login.tsx` is a working example; restyle it, but keep its Google effect and `method="post"`.
- **Google sign-in** goes through Easy-Peasy.AI's shared sign-in: the button sends the visitor to `https://auth.easy-peasy.site/authorize/google?app_origin=<origin>`, which returns to `/login` with tokens that the page exchanges for a session. It works on the preview, the published address and custom domains. Don't build another Google flow.
- **Server, in a handler:** `readSessionUser()` (user or null), `requireUser()` (throws when signed out) and `requireAdmin()` (throws unless `role === 'admin'`), from `@/lib/session.server`. The `user` row has a `role` column (`'user'` by default); make someone an admin with an SQL `UPDATE`. Never make the first person to sign in an admin automatically: on the live site anyone could be first. The owner signs up (the preview works, it shares the database), then you set their role.
- **Protected pages:**

```tsx
import { getCurrentUser } from "@/lib/session";

export const Route = createFileRoute("/dashboard")({
  beforeLoad: async ({ location }) => {
    const user = await getCurrentUser();
    if (!user)
      throw redirect({ to: "/login", search: { redirect: location.href } });
    return { user };
  },
  component: Dashboard, // read it with Route.useRouteContext().user
});
```

- Every protected page goes in `PER_REQUEST_ROUTES`.
- The UI hiding something is not protection: check the user in the server function too.
- Sign-in trusts the address each request was sent to, so it works on every host without configuration. Don't set `BETTER_AUTH_URL` or a fixed `baseURL`.

## Forms

- Every `<form>` gets `method="post"` and an `onSubmit` that calls `e.preventDefault()`. Server-rendered pages can be used before the JavaScript loads, and a form without a method would send what was typed, passwords included, in the URL. `pnpm verify` fails on a form without a method.
- Validate in the server function's `.validator()`. Show the error in the form, and show success only after the server function resolved.
- Never fake a submit. If something isn't built yet, say so in the UI.

## File uploads

```tsx
import { uploadFile } from "@/lib/upload";

const { url, fileKey } = await uploadFile(file); // a File from <input type="file">
await savePhoto({ data: { url, fileKey } }); // your server function stores both
```

- `/api/upload` takes images (PNG, JPEG, GIF, WebP, AVIF), PDF, audio, video, plain text and CSV, up to 25 MB, from signed-in visitors only. Relax the sign-in rule only when the user asks for anonymous uploads, and then add a limit.
- Files are public to anyone with the URL: not for private documents.
- From server code: `saveFile(blob, { folder })` and `deleteFile(fileKey)` from `@/lib/storage.server`. Before deleting, check that the row holding `fileKey` belongs to the signed-in user.
- Files that ship with the site (logos, photos you add) go in `public/images/`, not in storage.

## AI features (Easy-Peasy.AI)

`src/lib/ai.server.ts` calls Easy-Peasy.AI with this app's key (`EASY_PEASY_API_KEY`). Call it from server functions and server routes only.

| Helper                                                   | Returns                                                                   |
| -------------------------------------------------------- | ------------------------------------------------------------------------- |
| `chat({ messages })`                                     | The reply as text (GLM 5.3 Flash by default; messages may include images) |
| `chatStream({ messages })`                               | A text stream to return from a server route                               |
| `generateText({ preset, keywords })`                     | Texts from one of 50+ templates                                           |
| `generateImage({ prompt, model?, dimensions? })`         | Image URLs                                                                |
| `textToSpeech({ text, voiceID })`                        | An MP3 URL                                                                |
| `startTranscription({ url })` / `getTranscription(uuid)` | Transcribes a public audio or video link (paid plan)                      |
| `easyPeasyApi(path, body)`                               | Any other endpoint in `/home/user/.skills/easy-peasy-api.md`              |

- Every call spends the app owner's credits. When visitors can trigger one, require sign-in (`requireUser()`) and limit input size and frequency.
- Leave `max_tokens` unset for `chat`: the default model reasons first, and a small cap returns an empty reply.
- Streaming chat: a server route returns `new Response(await chatStream({ messages }), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })`, and the page reads `res.body.getReader()`.
- Maps: there is no maps API key. Embed a map (an OpenStreetMap or Google Maps embed `<iframe>`) instead.

## Environment variables

- `.env` holds `DATABASE_URL`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`/`SECRET`, `EASY_PEASY_API_KEY` and `STORAGE_*`; `.env.example` explains each. The dev server reads `.env` and restarts when it changes.
- Read them in server-only code, with `import { env } from 'cloudflare:workers'` and then `env.EASY_PEASY_API_KEY`. Not `process.env`, and never in a component.
- Add your own secrets (an API key for another service) to `.env` the same way.

## Runtime rules (Workers, not Node)

- **Not available:** `fs`, `child_process`, native modules (`sharp`, `bcrypt`, `canvas`), long-running servers, Express, WebSocket servers.
- **I/O:** use `fetch` for HTTP.
- **No state between requests:** the server is restarted often, so module-level variables are not a place for data. Use the database.
- **Finish within the request:** no `setInterval`, and nothing that should keep running after the response is sent.
- **Libraries:** most npm packages that work in the browser or use `fetch` work here. If the dev server logs a module error after you add a package, choose a fetch-based alternative.

## UI & Styling

- shadcn/ui components are in `@/components/ui/*`, `cn()` is in `@/lib/utils`, and theme tokens are in `src/styles.css`.
- Fonts: add Google Fonts `<link>` tags to the `links` array of `head()` in `src/routes/__root.tsx` (with `rel: 'preconnect'` for fonts.gstatic.com).
- Server-rendered pages must render the same HTML on the server and in the browser:
  - Never read `window`, `document`, `localStorage` or `Date.now()` / `Math.random()` while rendering. Use them inside `useEffect` or event handlers.
  - Libraries that need the browser at import time: load them inside `useEffect`, or render them only after mount.

## Design Guide

Design rules live in the `web-design` skill. Read `/home/user/skills/web-design/SKILL.md` before writing page code and follow its workflow: `design.md` first, then the build, then its screenshot check (`scripts/check_site.mjs`).

## Checking your work

1. `pnpm verify` must pass. It runs:
   - `scripts/check-source.mjs`: fails on a form without `method`, warns about a page without `head()`.
   - `vite build`: prints `[prerender] Prerendered N pages` and the list. Database and signed-in pages must not be in that list.
   - `tsc`: TypeScript.
2. With the dev server running, check that pages carry their content in the HTML: `curl -s localhost:3000/menu | grep -c "<h1"` and that the title is right.
3. Test each form once in the preview with the browser tools, then delete that test row.

## Publishing

`webdev_deploy` with `mode="production"` (or the Publish button) runs `pnpm verify`, then publishes in seconds: the files and prerendered pages in `dist/client` go to Cloudflare's edge, and the server code runs on Cloudflare Workers next to the database.

- The live app uses the same `.env` and database as the preview. Delete the rows you create while testing.
- A changed `.env` value reaches the live app only with the next publish.

---

## API cheat sheet (TanStack Start 1.x)

| Do this                                                                                                        | Not this (old or other frameworks)                                                |
| -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `import { createServerFn } from '@tanstack/react-start'`                                                       | `@tanstack/start`, `@tanstack/react-start/server` for createServerFn              |
| `.validator((d) => schema.parse(d))`                                                                           | `.inputValidator(...)`, `.validator(schema)` without a function when unsure       |
| `createFileRoute('/x')({ server: { handlers: { GET: ({ request }) => Response.json(...) } } })` for API routes | `createServerFileRoute`, `createAPIFileRoute`, files under `src/api` or `app/api` |
| `import { getRequestHeaders } from '@tanstack/react-start/server'` (inside a handler or a `*.server.ts` file)  | `getWebRequest`, `getEvent`, `getHeaders` from vinxi                              |
| `import { env } from 'cloudflare:workers'` (server-only code)                                                  | `process.env.X`                                                                   |
| `db` and session helpers from `@/lib/*.server`, called in handlers                                             | calling `db` or `requireUser()` in a loader or component                          |
| `siteOrigin(request)` from `@/lib/origin`                                                                      | `new URL(request.url).origin` for links                                           |
| `Route.useLoaderData()`, `Route.useParams()`, `Route.useSearch()`, `Route.useRouteContext()`                   | `useLoaderData` from react-router-dom, wouter hooks                               |
| `<Link to="/blog/$slug" params={{ slug }}>`                                                                    | `<Link href=...>`, `<a onClick={navigate}>` for real links                        |
| `throw notFound()` / `throw redirect({ to: '/login' })` from `@tanstack/react-router`                          | returning `null` for a missing record                                             |
| `head: () => ({ meta: [{ title }] })`                                                                          | `<title>` in a component, react-helmet                                            |
| `vite.config.ts` → `PER_REQUEST_ROUTES`                                                                        | `ssr: false` everywhere, `app.config.ts`, vinxi                                   |
