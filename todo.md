# Calcolatrice metacognitiva per equazioni

## Produzione 9799 (30 novembre 2026) — Schema grafico progressivo del metodo di Ruffini
- [x] Progettato e implementato lo schema grafico progressivo della regola di Ruffini (`src/lib/ruffiniSchema.ts`, `src/components/RuffiniDiagram.tsx`, `PROGRESS_PILL_VERSION = 6`) fedele alla struttura scolastica allegata dall'utente (due linee verticali, una linea orizzontale, radice a sinistra, termine noto a destra, etichette «radice» e «termine noto!» nel primo box del turno, frecce rosse di abbassamento/moltiplicazione `×`/somma e segnaposto `?`) senza mai anticipare risultati correnti o futuri.
- [x] Integrato lo schema completato (resto `0`) nella pillola blu di chiusura di ciascun turno di Ruffini (`src/components/EquationClone.tsx`) e nel PDF stampabile (`src/lib/equationPdf.ts`, centrato e senza colore rosso), con supporto tastiera (`←`/`→`/`Home`/`End`) e modalità Alto Contrasto (`#ffdf80` su sfondo nero).
- [x] Collaudato con `scripts/test-ruffini-schematico.ts` (aggiunto a `pnpm test:portable`: 45 script TS + 2 Python), `pnpm verify` e Playwright (`scripts/test-ruffini-ui.cjs`) su desktop 1440 px, mobile 390 px, Alto Contrasto e PDF A4 reale.
- [x] Pubblicata la produzione **9799** (`https://widget-metacognitivo-equazioni.easy-peasy.site/`) dal checkpoint runtime `46a45d8` (`46a45d8c197214adb99b330b15b4f6be41cefa28`) dopo anteprima condivisa e consenso esplicito, con verifica live HTTP 200 e corrispondenza SHA-256 byte per byte di tutti e 5 gli asset principali (`index-Df_LS0-o.js`, `routes-tvyqydI3.js`, `styles-B4RIhmOF.css`, `heightSync-Cljg0kGo.js`, `preload-helper-DjonOP-L.js`) e del font `OpenDyslexic-Regular.woff2`.
- [x] Allineate le guide (`README.md`, `REBUILD.md`, `AGENTS.md`, `ACCESSIBILITA.md`, `COPERTURA-EQUAZIONI.md`, `docs/GUIDA-CLONAZIONE-PROBLEMI.md`, `todo.md`) per l'esportazione ZIP della produzione 9799.

## Produzione 9670 (25 novembre 2026) — 4° anno, binomi complessi, pillola rossa pre-calcolo, divisioni `:` / `÷`, COMPLETA ESERCIZIO e rimozione box ridondanti
- [x] Esteso il percorso numerico ai binomi complessi di grado 3–12, $\mathbb{Q}[\mathrm{i}]$, `conj` e agli argomenti del 4° anno di liceo scientifico (esponenziali, logaritmi, goniometria in radianti) in `src/lib/numericComplexHigher.ts` e `src/lib/numericFourthYear.ts`, con confronto SymPy (`90` equazioni / `423` punti-radici) e aggiornamento dei PDF statici `public/tipologie-supportate-e-limiti.pdf` e `public/guida-notazioni-matematiche.pdf`.
- [x] Aggiunto il pulsante facoltativo **COMPLETA ESERCIZIO** in ogni box della terza pagina con arrivo diretto a **SCARICA PDF** e intero esercizio svolto nel PDF (`scripts/test-completa-esercizio.ts`: `864` esercizi / `3.550` box e `22` PDF completi).
- [x] Aggiunta subito sotto il titolo di ogni box la pillola superiore pre-calcolo (`src/lib/equationPreBoxPill.ts`) con l'equazione aggiornata ed evidenziazione in rosso (`#C81E1E`) del solo conto corrente (`scripts/test-pillola-rossa-box.ts`: `972` esercizi / `3.874` box).
- [x] Preservate le divisioni `:` / `÷` tra monomi (es. `5x : 10x`) sia nella trascrizione/anteprima della seconda pagina (tastiera, foto OCR, dettatura vocale/testo e grafia) sia nelle pillole blu, svolgendole in un unico box con inversione del divisore, semplificazione e moltiplicazione (`scripts/test-divisione-monomi-box.ts`).
- [x] Eliminati i riquadri informativi ridondanti/inutili nei box e nella schermata finale (es. *«Dopo i calcoli svolti, raccolgo i termini mantenendo i segni.»* segnalato nello screenshot `non_serve.png`) e le anticipazioni nei box `Isolo x^k` per $a\neq 1$, con migrazione trasparente `PROGRESS_PILL_VERSION = 5` e verifica su `914` percorsi / `3.537` box (`scripts/test-nessun-box-senza-calcolo.ts`) e Playwright mobile sul BOX 5.
- [x] Pubblicata la produzione **9670** (`https://widget-metacognitivo-equazioni.easy-peasy.site/`) dal checkpoint runtime `86eb5a7` (`86eb5a78db080de74aa43e2dcd77af6db731ef08`) dopo anteprima condivisa e consenso esplicito, con verifica live HTTP 200 e asset aggiornati (`index-m6c_jNzw.js`, `routes-DzOvugDZ.js`).
- [x] Allineate le guide (`README.md`, `REBUILD.md`, `AGENTS.md`, `ACCESSIBILITA.md`, `COPERTURA-EQUAZIONI.md`, `docs/GUIDA-CLONAZIONE-PROBLEMI.md`, `todo.md`) per l'esportazione ZIP della produzione 9670.

## Produzione 9553 (23 novembre 2026) — catene di fattori/addendi in un box e sostituzione di potenza
- [x] Esaminata la foto: nel risultante vengono chiesti a coppie i coefficienti di un prodotto e una successiva raccolta, generando box inutilmente frammentati.
- [x] Raggruppate le catene verificabili di moltiplicazioni/divisioni e di addizioni/sottrazioni in un unico box, rispettando parentesi, precedenza, segni e condizioni di esistenza; corrette le divisioni successive impilate. Nei prodotti di soli numeri le istruzioni non chiedono più lettere o esponenti assenti.
- [x] Conservate pillole progressive, PDF e risposte equivalenti; sessioni precedenti mantenute senza cambiare la versione. Aggiornati i test delle tre frazioni e della precedente foto con radice quarta.
- [x] Ricollaudati casi numerici, frazionari, monomiali e risultanti dopo la correzione dei testi nei box numerici; suite portabile (39 script TS + 2 Python), SymPy (196 box raggruppati e 413 frazionari), `pnpm verify`, UI/PDF desktop e mobile e sessioni precedenti superati. La barra conserva i tasti compatti richiesti, con aree inferiori a 44 px: necessaria una prova su dispositivo reale.
- [x] Pubblicata la produzione **9553** (`https://widget-metacognitivo-equazioni.easy-peasy.site/`) dal checkpoint runtime `39b57a0` (`39b57a07136b8bb7d2ae92e512692da21aebc6a9`) dopo anteprima condivisa e consenso esplicito, con verifica byte-per-byte dei 75 asset JS/CSS/font/WASM/PDF, collaudi browser/PDF sul sito live e verifica reale di `/api/ai/prepara` e `/api/ai/transcribe` (HTTP 200).
- [x] Allineate le guide (`README.md`, `REBUILD.md`, `AGENTS.md`, `COPERTURA-EQUAZIONI.md`, `docs/GUIDA-CLONAZIONE-PROBLEMI.md`, `todo.md`) per l'esportazione ZIP della produzione 9553.

## Revisione 23 novembre 2026 (inclusa nella produzione 9553) — Equazioni fratte/trinomie con sostituzione di potenza $t=x^k$ e radici reali di indice $k\ge 2$
- [x] Analizzata la foto allegata (`1/(5-x^4)+1/(x^4-3)=2`), che falliva nelle C.E. di `5-x^4=0` con «LA RADICE REALE DI INDICE 4 NON È ANCORA VERIFICABILE CON RADICALI ELEMENTARI».
- [x] Esteso il campo esatto `Field` in `src/lib/equazioni.ts` a $\mathbb{Q}(\sqrt[k]{r})$ ($2\le k\le 12$), con riduzione canonica di indice e fattori perfetti, valutazione polinomiale esatta in $\mathbb{Q}[\alpha]/(\alpha^k-r)$, confronto di segno esatto e supporto per binomie $ax^k+c=0$ e trinomie $ax^{2k}+bx^k+c=0$ anche quando la radice $k$-esima non è razionale.
- [x] Creato `src/lib/powerSubstitution.ts` e integrato il percorso guidato con sostituzione $t=x^k$ e $t=(ax+b)^k$ per equazioni fratte e riconducibili (es. `1/(5-x^4)+1/(x^4-3)=2` $\to t=x^4\ge 0$, C.E. in $t$, quadratica in $t$, passo intermedio $x^2=\sqrt{4}=2$ e soluzioni $x_{1,2}=\pm\sqrt{2}$), evitando lo sviluppo inutile di grado 8 e rispettando l'invariante «ogni box richiede un calcolo effettivo» e l'assenza di verifiche finali.
- [x] Estese la normalizzazione di radicali nudi (`∜5`, `∛6`, `⁵√2`), la sanificazione LaTeX `\sqrt[k]{...}`, la sintesi vocale (TTS), le pillole blu / PDF e la guida `public/tipologie-supportate-e-limiti.pdf`.
- [x] Verificati test automatici, SymPy, `pnpm verify` e browser/PDF; pubblicata nella produzione **9553** dopo consenso esplicito.

## Produzione 9458 — Correzioni BES / discalculia ed esportazione ZIP (20 novembre 2026)
- [x] Lettura vocale (TTS) completa delle formule multilinea (`\begin{gathered}`, `\begin{cases}`), logaritmi con base e insiemi numerici (`\mathbb{R}`, `\mathbb{Z}`, `\mathbb{C}`).
- [x] Rimossi i box passivi senza calcolo effettivo (lettura di `a, b, c` nelle equazioni di secondo grado e trigonometriche/logaritmiche), trasformati in guida visiva sopra il box di calcolo e mantenuti nelle pillole blu / PDF dove previsto.
- [x] Snellita la sostituzione finale `y = …` nei sistemi quadratici a coefficiente unitario.
- [x] Gestione non punitiva del riconoscimento della scrittura a mano (disaccordo IA/ONNX segnalato come lettura incerta con scelta rapida, più rettifica senza penalità sui tentativi).
- [x] Feedback d'errore incoraggiante e orientativo per studenti con BES/discalculia senza mai anticipare il risultato; focus da tastiera intrappolato nel dialogo della calcolatrice.
- [x] Ordine logico delle spiegazioni conclusive (`x^2 = -1` prima della motivazione sui reali) e messaggio didattico chiaro sulle disequazioni.
- [x] Avvio locale con il motore deterministico anche quando il servizio IA non è raggiungibile.
- [x] Pubblicata la produzione **9458** (`https://widget-metacognitivo-equazioni.easy-peasy.site/`) dal checkpoint runtime `42dd752` dopo anteprima condivisa e consenso esplicito, con verifica live degli asset JS/CSS/font/PDF e collaudo browser/PDF.
- [x] Aggiornate le guide (`README.md`, `REBUILD.md`, `ACCESSIBILITA.md`, `AGENTS.md`, `FILOSOFIA-DSA.md`, `COPERTURA-EQUAZIONI.md`, `RENDER.md`, `docs/GUIDA-CLONAZIONE-PROBLEMI.md`) per l'esportazione ZIP della produzione 9458.

## Esportazione dopo la pubblicazione 9412
- [x] Verificate produzione 9412 e sorgenti runtime `26ed98c` pubblicate dopo consenso.
- [x] Aggiornate le guide di ricostruzione, adattamento e copertura: campione finito dei box, percorso radicale e limiti reali.
Per ogni nuova esportazione: verificare manifest e assenza di dati e credenziali; ricostruire il file ZIP effettivo in un ambiente isolato; provare i quattro scopi di clonazione e documentare separatamente gli esiti. Un nuovo ZIP non modifica automaticamente la produzione né le skill dell'account.

## Revisione richiesta il 19 novembre — eliminazione di tutti i box senza calcolo reale (invariante globale «ogni box contiene un calcolo effettivo»)
- [x] Esaminate le due immagini allegate (`Immagine_2026-11-19_155649.png` e `Immagine_2026-11-19_160624.png`): individuato nel `BOX 7` dell’equazione $\frac{\sqrt{x}+2}{x^{-1}+1}=\sqrt{x}$ l’anticipo di $\frac{1}{2}$ già semplificato in `operationLatex` (perché `qLatex(neg(-1))` produceva `1` e quindi `\dfrac{1}{2}` identico alla risposta attesa) e catalogate su 570 percorsi tutte le altre sorgenti di box privi di calcolo reale (lettura passiva di `a` e `b` nelle spurie, condizioni monomie immediate $x^m=0\implies x\ne 0$ e duplicati di denominatore, radici già irriducibili stampate come operazione, potenze banali $0^k, 1^k, (-1)^k$, operazioni neutre $+0, \cdot 1, /1$ nella traccia numerica e passi numerici banali che bypassavano `isTrivialNumericStep` tramite `noSegment`).
- [x] Eliminati/accorpati in `src/lib/equazioni.ts`, `src/lib/radicalEquations.ts`, `src/lib/numericTrace.ts` e `src/lib/numericExercise.ts` tutti i box privi di calcolo effettivo: l’equazione fotografata $\frac{\sqrt{x}+2}{x^{-1}+1}=\sqrt{x}$ passa da 8 a **5 box** di soli calcoli reali (`t^2·(t+2)`, `t·(1+t^2)`, trasporto a sinistra `2t^2-t=0`, risoluzione del fattore `2t-1=0` con formula numerica `t₂ = -(-1)/2 = 1/2` nella pillola/PDF, ritorno `(1/2)^2 = 1/4`), impaginando le formule promemoria e le C.E. su righe centrate senza alcun taglio su smartphone da 320–390 px.
- [x] Aggiunto il test globale permanente `scripts/test-nessun-box-senza-calcolo.ts` (incluso in `pnpm test:portable`), che verifica 570 percorsi e 2513 box senza alcuna eccezione; superati tutti i 39 script `pnpm test:portable`, i confronti indipendenti SymPy, i collaudi browser/PDF Playwright (`test-equazione-foto-radicale-ui.cjs`, `test-bes-ui.cjs`, `test-forme-ridotte-ui.cjs`, `test-coefficiente-secondo-grado-ui.cjs`) e `pnpm verify`.
- [ ] Condividere l’anteprima aggiornata e attendere il consenso esplicito prima della pubblicazione in produzione.

## Revisione richiesta il 19 novembre — equazione della foto $(\sqrt{x}+2)/(x^{-1}+1)=\sqrt{x}$ e classi irrazionali/fratte con sostituzione radicale
- [x] Esaminata la foto allegata (`Screenshot_20261119_130352_Chrome.jpg`): individuati il rifiuto delle radici non isolate con refuso («SUPPORRTATE»), la mancata normalizzazione di radicali nudi (`√x`), l’assenza di un percorso guidato per equazioni irrazionali/fratte riconducibili a sostituzione $t=\sqrt[k]{A(x)}$ con esponenti negativi ($x^{-1}$) o frazionari, e la limitazione dei validatori monomiali/polinomiali/scrittura alla sola lettera $x$.
- [x] Implementati in `src/lib/radicalEquations.ts` e integrati in `src/lib/equazioni.ts` e `src/lib/numericExercise.ts`: normalizzazione dei radicali atomici senza parentesi (`√x`, `∛x`, `∜x`), sostituzione guidata $t=\sqrt[k]{A(x)}$ per equazioni razionali/polinomiali in $t$ con esponenti negativi o frazionari (incluso il caso fotografato $(\sqrt{x}+2)/(x^{-1}+1)=\sqrt{x}\implies x=1/4$ in 8 box graduali senza verifiche finali ridondanti), singolo radicale in equazione fratta con denominatori in $x$, e combinazione lineare di due radici quadrate $c_1\sqrt{A(x)}+c_2\sqrt{B(x)}=c_0$.
- [x] Esteso il supporto della variabile ausiliaria $t$ in `monomialAnswer.ts`, `guidedNormalization.ts`, `guidedProducts.ts`, `numericTrace.ts`, `handwritingPrompt.ts` (corretto anche il refuso «SUPPORTATE» in `numericExercise.ts`) e aggiornato il PDF statico `public/tipologie-supportate-e-limiti.pdf` da `docs/tipologie-supportate.html`.
- [x] Superati il confronto indipendente SymPy (`scripts/test-equazioni-radicali-sympy.py` su 39 equazioni irrazionali/fratte), l’intera suite `pnpm test:portable` (38 script), `pnpm verify` e il collaudo browser/PDF (`scripts/test-equazione-foto-radicale-ui.cjs`) su mobile 390 px, desktop 1440 px, cornice 320 px al 160% ad alto contrasto e flusso OCR IA reale sul ritaglio dell’equazione fotografata.
- [ ] Condividere l’anteprima aggiornata e attendere il consenso esplicito prima della pubblicazione in produzione.

## Revisione richiesta il 19 novembre — forme ridotte, raccoglimento, pulsante IA e formule numeriche nel PDF
- [x] Esaminate le tre schermate allegate e il PDF svolto (`(x^2*(x^2-1))/3-(x^2+2)/2=(x^2-6)/6`): individuati il box sul termine noto inesistente (`c=0`), la formula standard applicata a equazioni incomplete/non standard, il calcolo inutile di `√0`, il pulsante «COSTRUISCI L'ESERCIZIO CON L'IA» più stretto degli altri elementi e l’assenza delle formule numeriche complete di `Δ` e `x₁/x₂` nel PDF.
- [x] Implementati in `equazioni.ts` i percorsi esatti dedicati per equazioni monomie (`ax^k=0`), quadratiche spurie (`ax^2+bx=0`), quadratiche pure e binomie (`ax^k+c=0`, reali e complessi) e raccoglimento a fattor comune (`x^m·Q(x)=0` anche in variabile ausiliaria `t`), senza mai chiedere coefficienti assenti né `√0`.
- [x] Allineata in `clone-widget.css` la larghezza di «COSTRUISCI L'ESERCIZIO CON L'IA» (`.clone-build-wrap` / `.clone-build`) a quella dei pulsanti principali e del riquadro «INSIEME DELLE SOLUZIONI» anche a 320 px e testo al 160%.
- [x] Aggiornate le pillole blu e il PDF (`equazioni.ts`, `numericExercise.ts`, `PROGRESS_PILL_VERSION = 4`) affinché nelle equazioni complete compaiano sia la formula numerica del discriminante col risultato (`Δ = b² − 4ac = …`) sia la formula risolutiva numerica delle incognite col risultato (`x₁, x₂` e `t₁, t₂`), anche per `Δ = 0` e per il caso complesso.
- [x] Superati `pnpm check`, `pnpm test:portable` (incluso il nuovo `test-forme-ridotte-e-pdf.ts`), i controlli indipendenti SymPy (`test-forme-ridotte-sympy.py` su 260 equazioni + 24 formule numeriche PDF e tutti i 5 script SymPy precedenti) e i collaudi browser/PDF Playwright (`test-forme-ridotte-ui.cjs`, `test-bes-ui.cjs`, `test-coefficiente-secondo-grado-ui.cjs`, `test-scritte-spazi-pillole-ui.cjs`) su desktop 1440 px, mobile 390 px e cornice 320 px al 160%.
- [x] Pubblicata la versione approvata nella **produzione 9390** (`https://widget-metacognitivo-equazioni.easy-peasy.site/`, checkpoint runtime `cd54932aaa4c5c5a68cb3041e30d83a964e1d69a`) e verificati sul sito live titolo, 5 asset JS/CSS, PDF statici, font e collaudo browser/PDF completo; aggiornate le guide del repository per il pacchetto ZIP GitHub/Render.

## Revisione richiesta il 19 novembre — scritte e distanza delle pillole
- [x] Individuate nella foto le tre istruzioni su sistemi, prodotti e radici nel pannello di trascrizione; le guide PDF scaricabili restano disponibili.
- [x] Rimosse dal pannello le tre istruzioni mostrate nella foto; mantenuto il link alla guida e associato correttamente al campo tramite ARIA.
- [x] Aumentata leggermente la distanza sia fra la risposta verde e la pillola blu sia fra la pillola e il messaggio verde di conferma, proporzionalmente al font.
- [x] Verificati pannello, riferimento ARIA e download identico delle guide; digitazione dei sistemi e PDF delle pillole su desktop 1440 px, mobile 390 px e cornice 320 px a font 160% e alto contrasto. La sessione diretta riprende il lavoro; la cornice ricaricata torna alla pagina iniziale come previsto. IA simulata e dati fittizi, non dispositivi fisici o screen reader reali.
- [x] Superati `pnpm check`, `pnpm test:portable`, `pnpm verify`, il test mirato delle nuove distanze e `test-bes-ui.cjs`. Il controllo grafico segnala i pulsanti piccoli della barra inclusiva preesistente, mantenuta nello stile richiesto; non è una verifica di usabilità su un dispositivo fisico.
- [x] Salvato il checkpoint funzionale `bbef77b` e preparata l’anteprima https://3000-ip0aieomcub4dj50dfozj.sandbox.easy-peasy.ai/ ; nessuna pubblicazione in produzione, per la quale serve un nuovo consenso dopo la condivisione.

## Revisione richiesta il 19 novembre — somme e differenze fra due frazioni
- [x] Riprodotti i casi con frazioni e identificati i box separati per m.c.m., fattori, numeratori e riduzione; l'esempio 2/4 + 3/2 genera attualmente tre box anziché uno. Il confronto numerico accetta già le tre risposte richieste, ma la pillola attuale usa sempre il risultato semplificato.
- [x] Raggruppati in un box per coppia i casi verificabili nello stesso membro, fra termini simili in membri diversi e nella segmentazione dei calcoli numerici; mantenuti segni, parte letterale e denominatore comune.
- [x] Il nuovo confronto esatto accetta (2+6)/4, 8/4 e 2, oltre a forme con lettere; riconosce risposte errate e calcoli ancora incompleti. Pillole e PDF usano la forma effettivamente confermata, senza imporre la riduzione.
- [x] Superate la suite portabile generale e `pnpm verify`. Verificati 360 esempi sintetici, 39 pillole con risposte effettive e 415 box/progressioni con SymPy; segni, termini letterali simili, sessioni conservate, PDF e dominio nei casi provati. Collaudo browser con dati fittizi e IA simulata, non dispositivi fisici o grafia reale.
- [x] Verificata interfaccia desktop, mobile e cornice a testo ingrandito: tre risposte richieste, sottrazioni, parte letterale, tastiera, touch simulato, sessioni e PDF fedeli; rieseguiti i controlli dei prodotti e del coefficiente di secondo grado.
- [x] Salvato il checkpoint funzionale `19bd0c2` e preparata l’anteprima https://3000-ip0aieomcub4dj50dfozj.sandbox.easy-peasy.ai/ ; nessuna pubblicazione in produzione, per la quale serve un nuovo consenso esplicito dopo la condivisione.

## Revisione richiesta il 18 novembre — scritta nel box del secondo grado
- [x] Esaminata la foto: nel box del coefficiente a è riproposta come «EQUAZIONE DI LAVORO» una precedente espressione non ancora sviluppata, benché la forma normale sia già mostrata
- [x] Rimossi il duplicato obsoleto e l’istruzione «Porto tutto a sinistra», mantenendo l’indicazione del coefficiente e i controlli necessari; correzione di sola presentazione anche per le sessioni precedenti
- [x] Conservati i percorsi già avviati e collaudati caso fotografato, 10 forme e rami, condizioni, pillole e PDF; superate suite portabile e `pnpm verify`. Interfaccia provata a 390 e 1440 px e in cornice a 320 px con testo al 160%: formula leggibile scorrendo da tastiera o con touch simulato, focus in alto contrasto. Dati fittizi e IA simulata; non sono prove di dispositivi fisici.
- [ ] Collaudi storici da aggiornare separatamente: `test-forma-normale-ui.cjs` e `test-unita-denominatori-ui.cjs` usano vecchie chiavi di sessione e aspettative precedenti al percorso numerico attuale; le esecuzioni si sono fermate sulla sessione assente. Non usarli per dichiarare superata questa revisione; i controlli aggiornati sono quelli mirati al coefficiente, alla suite portabile e ai prodotti.
- [x] Il precedente controllo fallito sui pulsanti mobili è stato ripetuto il 19 novembre con `test-bes-ui.cjs`: larghezze uguali e altezza almeno 44 px a 320 e 390 px, anche in cornice al 160%. Dati fittizi, IA simulata.
- [x] Salvato il checkpoint funzionale `e16adab` e attivata l’anteprima corretta: https://3000-ip0aieomcub4dj50dfozj.sandbox.easy-peasy.ai/ . Nessuna pubblicazione in produzione: attendere il consenso esplicito dopo la condivisione.

## Revisione richiesta il 18 novembre — massimo box per i prodotti tra polinomi
- [x] Riprodurre i due esempi e individuare la distribuzione attuale, che richiede un box per ogni coppia di monomi
- [x] Raggruppare i prodotti e la raccolta dei termini in non più di max(m, n) box per due fattori con m e n monomi, mantenendo il singolo box per monomio × polinomio
- [x] Verificata l'equivalenza esatta con SymPy per 961 box raggruppati, la progressione senza anticipazioni, segni, cancellazioni, frazioni, quadrati e sessioni esistenti
- [x] Collaudati suite portabile e `pnpm verify`, interfaccia desktop 1440 px, mobile 390 px e cornice 320 px al 160%, e PDF stampati confrontati con le pillole. Dati fittizi, IA simulata: non sono prove di grafia o dispositivi fisici.
- [x] Eseguito il controllo grafico generale a 390 e 1440 px e riviste le schermate: il controllo segnala i piccoli comandi mobili della barra accessibilità preesistente, mantenuti nella forma identica alla sorgente; visivamente il testo è leggibile.
- [x] Salvato il checkpoint funzionale `ae2ee12` e avviata l’anteprima verificata: https://3000-ip0aieomcub4dj50dfozj.sandbox.easy-peasy.ai/ . La modifica non è pubblicata in produzione; attendere il consenso esplicito successivo alla condivisione.

## Revisione del 18 novembre — sette indicazioni e sei immagini
- [x] Analizzare le sei immagini e la guida alla notazione allegata
- [x] Uniformare la notazione delle soluzioni mostrate a quella dell'app e della guida
- [x] Mantenere coefficienti e parte letterale nelle operazioni tra monomi
- [x] Eliminare passaggi identitari, ricopiature di radicali e cambi di segno superflui
- [x] Limitare a due box il delta e a due box la formula risolutiva; mantenere sicurezza matematica
- [x] Guidare le moltiplicazioni tra polinomi e le divisioni supportate; monomi in un box
- [x] Eliminare le verifiche finali visibili, mantenendo i controlli interni e le condizioni di esistenza
- [x] Rendere uguali i tre pulsanti del box su cellulare senza ridisegnare l'interfaccia
- [x] Collaudati esempi delle foto e casi limite: suite portabile completa e `pnpm verify`; 613 pillole razionali e 459 formule confrontate con SymPy, oltre a 720 prodotti di monomi, 234 prodotti di monomio e polinomio, 519 ulteriori righe, 225 calcoli e 55 sistemi. 66 PDF HTML completi/parziali confrontati con le pillole; stampa PDF su browser, nessuna verifica. Desktop, 320/390 px, cornice 320 px a 160%, notazione e ripristino provati con dati fittizi e IA simulata. Grafia personale, voce reale e dispositivi fisici non sono stati collaudati.
- [x] Preparare codice, documentazione e prove per il checkpoint della revisione
- [x] Condividere l'anteprima e consegnare ZIP verificato, vademecum e skill; la pubblicazione richiede un consenso separato

## Pubblicazione del 18 novembre — produzione 9380
- [x] Pubblicata la revisione approvata dal checkpoint `77190b2`, dopo anteprima e consenso esplicito nel messaggio successivo.
- [x] Verificati URL pubblico HTTP 200, titolo, stato attivo senza errori recenti, asset JS/CSS identici alla build approvata e PDF statici effettivamente pubblicati identici alla build.
- [x] Riconfermato il test esatto e indipendente SymPy per 40 trasformazioni fratte, inclusa l’equazione dell’immagine. Le prove di interfaccia desktop/mobile/cornice e del PDF dinamico erano state eseguite sull’anteprima con dati fittizi e IA simulata; non sono prove di IA reale o dispositivi fisici.
- [x] Annotazione successiva di documentazione: non implica una seconda pubblicazione né l’aggiornamento automatico dello ZIP precedente.

## Revisione richiesta il 18 novembre — fattore 1² superfluo
- [x] Esaminare l’immagine e individuare la generazione del fattore unitario durante l’eliminazione dei denominatori
- [x] Eliminare le potenze superflue dell’unità dalla preparazione, conservando condizioni e operazioni necessarie
- [x] Collaudati 40 esempi fratti e simbolici con confronto SymPy, segni, potenze necessarie, condizioni di esistenza e suite portabile; 100 PDF completi/parziali. Interfaccia e PDF stampato della foto verificati a 390/1440 px, cornice a 320 px e font 160%, rientro e scorrimento da tastiera, con dati fittizi e IA simulata. Le sessioni precedenti restano conservate senza alterare le risposte.
- [x] Salvato il checkpoint `a1f3466`, eseguito `pnpm verify` con la distribuzione e condivisa l’anteprima HTTP 200; la pubblicazione richiede un nuovo consenso.

## Revisione richiesta il 18 novembre — pillole e prodotti interi
- [x] Esaminare la foto, riprodurre gli esempi e confrontare le pillole con il componente effettivo dell’app di espressioni
- [x] Rimossa la scritta dalla seconda pagina, mantenendo l’informativa generale sulla privacy
- [x] Pillole con progressione aggiornata nell’intera espressione, senza anticipazioni: 99 percorsi e 4.806 pillole; 96 PDF completi/parziali confrontati, con 1.475 pillole identiche e ordinate
- [x] Eliminato nel rendering il puntino tra coefficiente e parte letterale, conservando quello tra fattori distinti; regressioni matematiche superate sui casi sintetici previsti
- [x] Riuniti in un box i prodotti verificabili monomio × monomio e monomio × polinomio; 234 confronti simbolici indipendenti dei prodotti polinomiali, con istruzioni algebriche corrette
- [x] Verificati segni, potenze, condizioni, sessioni, 144 monomi e 234 prodotti/trasformazioni con SymPy; UI a 390 e 1440px, cornice 320px con font 160%, alto contrasto, PDF stampati e margini. Campione polinomiale letto dal provider vision reale tramite route e PostgreSQL locali isolati; preparazione esercizio simulata. Grafia personale e telefoni fisici restano da provare.
- [x] Salvato checkpoint della revisione e predisposta l’anteprima verificata HTTP 200; pubblicazione in produzione subordinata al nuovo consenso dell’utente

## Revisione richiesta il 18 novembre — barra, formule, monomi e scrittura
- [x] Esaminare le quattro foto, la guida allegata, la barra del blog e dell’app di espressioni, e lo stato del progetto
- [x] Riprodurre le dimensioni visibili originali della barra di inclusione mobile e confrontarle con l’app di espressioni
- [x] Eliminare indicazione e frecce dalla pillola blu mantenendo barra e tastiera
- [x] Riunire in un solo box i prodotti di monomi semplici, senza anticipare risultati; 144 esempi sintetici confrontati con SymPy
- [x] Migliorare il riconoscimento manuale della seconda pagina e uniformare la notazione alla guida
- [x] Verificare formule, PDF, progressione, privacy, dispositivi emulati e iframe; route e servizio vision reali su PostgreSQL locale isolato per un campione di frazione e uno di monomio, preparazione simulata; suite portabile e SymPy superate. Grafie personali e telefoni fisici restano da verificare.
- [x] Salvato il checkpoint applicativo `110d69c` e condivisa l’anteprima, senza pubblicare in produzione; la pubblicazione richiede un nuovo consenso.

## Richiesta corrente — ZIP 9368 e varianti per problemi
- [x] Identificare il codice pubblicato e i contratti delle guide esistenti
- [x] Preparare clonazione verificabile e guide IA per matematica, geometria e fisica; test di sicurezza con fixture sintetiche
- [x] Creare ZIP pulito con manifest e ricostruirlo senza credenziali né dati
- [x] Verificare quattro modalità di clone, test portabili, build Workers/Render, server Node, browser con IA simulata e PDF; confrontare sei asset pubblicati
- [x] Aggiornare e convalidare le tre skill pertinenti, preservandone le altre informazioni
- [x] Consegnati ZIP verificato, rapporto e tre skill aggiornate; nessun nuovo deploy

## Richiesta corrente — progressione blu e PDF fedele
- [x] Confrontare le tre immagini con le pillole e il PDF dell’app originale
- [x] Mostrare soltanto la riga matematica in progressione, senza ripetere la forma normale statica
- [x] Generare il PDF con le stesse pillole già confermate, nell’ordine originale e centrate
- [x] Collaudare PDF completi e parziali, verifica, condizioni, sistemi, mobile, desktop e cornice: 95 percorsi, 1.164 righe confrontate con SymPy, 64 PDF completi/parziali con 923 pillole confrontate; stampa browser e IA simulata
- [x] Salvare il checkpoint e condividere l’anteprima e un PDF dimostrativo con dati fittizi
- [x] Pubblicato in produzione dopo consenso esplicito: deployment **9368**, checkpoint applicativo **207e74f**. Verificati HTTP 200, titolo, bundle identico alla build collaudata, font pubblico e assenza di errori recenti.

## Richiesta corrente — equazione completa nelle pillole blu
- [x] Confrontare il dettaglio allegato e il comportamento dell’app delle espressioni
- [x] Costruire la riga completa aggiornata dopo ogni calcolo, senza anticipare risposte e senza cambiare il resto
- [x] Verificare forme normali, calcoli ausiliari, sistemi, verifiche, ripristino, accessibilità e regressioni del PDF (95 percorsi, 4.707 pillole, 1.164 righe confrontate con SymPy; UI desktop, mobile e cornice con IA simulata)
- [x] Salvare il checkpoint e condividere l’anteprima; attendere un nuovo consenso prima della produzione

## Richiesta corrente — soltanto calcoli guidati
- [x] Esaminare le domande a scelta e la struttura dei percorsi esistenti
- [x] Sostituire le domande a scelta con calcoli numerici progressivi, senza rivelare in anticipo i risultati
- [x] Conservare condizioni di esistenza, verifica, inserimento manuale e risposte esatte; dichiarare i limiti delle forme non riducibili a calcoli numerici
- [x] Collaudare matematica esatta e confronti SymPy, PDF completo e parziale, alto contrasto, ripristino e cornice desktop/mobile; foto e preparazione verificate anche con IA reale su database isolato
- [x] Preparare la versione collaudata per checkpoint e anteprima; la produzione richiede una nuova approvazione

## Richiesta corrente — barra mobile, scelte e forma normale
- [x] Esaminare le foto e riprodurre l’equazione iniziale con la forma normale anticipata
- [x] Riprodurre la barra mobile della seconda foto (2 gruppi, 2 gruppi, ASCOLTO centrato), mantenendo pulsanti touch e accessibilità
- [x] Alternare in modo stabile le posizioni delle risposte multiple, senza cambiare soluzione o selezione
- [x] Scomporre i calcoli necessari prima della forma normale, incluso m.c.m., senza anticipare risultati o perdere condizioni di esistenza
- [x] Verificare algoritmi, risposte, progressione, PDF, desktop/mobile e cornice con dati fittizi (252 casi e 2.849 calcoli con SymPy; UI simulata; preparazione IA reale anche in laboratorio isolato)
- [x] Salvare checkpoint e preparare l’anteprima; attendere nuovo consenso per la produzione

## Richiesta corrente — leggibilità, formule, anteprima e guida
- [x] Esaminare i quattro screenshot e la guida di digitazione originale
- [x] Uniformare corpo nero e risposta verde nei box anche con font ingrandito, senza scrollbar del testo
- [x] Semplificare le parentesi superflue nei passaggi numerici dei sistemi generati, conservando segni e raggruppamenti necessari
- [x] Allineare il link PDF delle tipologie allo stile di «PRIVACY E IA» preservando download, focus e contrasto
- [x] Consentire la digitazione dei dati anche con caricamento lento e preservarla durante il ripristino della sessione
- [x] Aggiornare la guida PDF ai comandi effettivi, incluso il punto e virgola dei sistemi
- [x] Collaudare sessioni, formule, PDF e interfaccia su desktop, mobile e iframe, con dati fittizi; prove IA simulate chiaramente distinte dalla prova IA reale precedente
- [x] Salvare il checkpoint e preparare l’anteprima, senza pubblicare in produzione

## Nuova richiesta — sistemi, leggibilità, copertura e Render
- [x] Riconoscere la struttura su più righe dei sistemi fotografati senza unire le equazioni e segnalare i casi ambigui
- [x] Centrare il titolo del ritaglio, adattare le scritte verdi al box e rimuovere le scritte indicate nelle foto 4 e 5 (collaudo visivo nella fase dedicata)
- [x] Ampliare sottoclassi verificabili con parametri, binomi complessi di grado 3–8 e sistemi non lineari triangolari in tre incognite; verifiche indipendenti senza promettere universalità
- [x] Creare un PDF inclusivo taggato delle tipologie supportate e dei limiti, con indice e fonte modificabile, scaricabile dal pulsante dedicato
- [x] Collaudare matematica, OCR, privacy, input, PDF, UI desktop/mobile e font ingrandito; distinguere IA simulata e reale. Le prove touch e di grafia sono campioni sintetici; la voce reale resta da provare.
- [x] Ricostruire e verificare lo ZIP aggiornato in una cartella nuova, con servizi di test isolati; completare nuovamente il controllo per l'archivio finale dopo l'aggiornamento di questa nota
- [x] Preparare l'anteprima della nuova versione; condividere il link al termine del collaudo
- [ ] Attendere accesso e autorizzazione separata prima di pubblicare o configurare il servizio Render

## Nuova richiesta — cornice corretta e ZIP GitHub/Render
- [x] Rimuovere la dipendenza CORS del font esterno nella cornice, preservando protocollo, aspetto e codice 2
- [x] Collaudare font incorporati, cornice su desktop e mobile e app pubblicata (anteprima incrociata)
- [x] Preparare build Node/Render e verificare migrazioni, sessioni e rate limit su PostgreSQL effimero; provider IA simulato
- [x] Gestire il cambio di dominio della cornice, rimuovere l'header IP non attendibile per Render e aggiungere il test portatile
- [x] Scrivere le guide IA REBUILD, ADATTARE (inclusa variante fisica), RENDER, ACCESSIBILITÀ, AGENTS e filosofia didattica
- [x] Preparare controlli per esportare solo sorgenti e asset sicuri, senza credenziali o dati
- [x] Ricostruire e provare l’archivio della precedente revisione da una cartella pulita
- [x] Consegnare lo ZIP della precedente revisione, la cornice e il documento aggiornato senza pubblicare modifiche

## Nuova richiesta — pulsante guida, scrittura a mano e cornice 2
- [x] Confrontare la schermata allegata e il riconoscimento con l’app originale
- [x] Separare e centrare il pulsante delle istruzioni nel box
- [x] Riallineare il riconoscimento della terza pagina all’IA visiva dell’originale con riserva ONNX
- [x] Aggiornare la cornice 2 nell’ultima raccolta DOCX disponibile senza modificare gli altri codici
- [x] Collaudare input a mano, mobile, desktop, cornice, regressioni e build completa
- [x] Salvare checkpoint, condividere anteprima e DOCX; pubblicazione approvata in seguito (rilascio 9249)

## Nuova richiesta — parametriche non lineari e sistemi esclusi
- [x] Analizzare i limiti dei percorsi parametrici e dei sistemi esistenti
- [x] Ampliare i polinomi parametrici non lineari e le condizioni dei denominatori
- [x] Ampliare i sistemi a più incognite/equazioni, con parametri e condizioni di esistenza
- [x] Aggiungere prodotti parametrici con fattori lineari o quadratici e casi degeneri
- [x] Integrare passi guidati, notazione e verifica nel PDF
- [x] Correggere la sovrapposizione della guida alla tastiera documentata nello screenshot e provarla anche con testo ingrandito
- [x] Eseguire confronti indipendenti e regressioni di matematica e interfaccia
- [x] Salvare il checkpoint della versione collaudata
- [x] Condividere l’anteprima, dichiarando i limiti

## Nuova richiesta — sistemi e indici fino a ±99
- [x] Analizzare parser, passaggi, modalità reale/complessa e limiti dei radicali
- [x] Ampliare gli indici interi delle radici da −99 a 99, escluso zero, con dominio esatto
- [x] Aggiungere sistemi quadratici in due incognite con eliminazione, casi degeneri e verifica esatta
- [x] Conservare guida non anticipatoria, notazione leggibile, PDF e accessibilità
- [x] Eseguire confronti matematici indipendenti e regressioni
- [x] Collaudare desktop, telefono, servizio IA e PDF
- [x] Salvare checkpoint e condividere l’anteprima con i limiti verificati

## Nuova richiesta — PDF e copertura matematica
- [x] Aggiungere sempre VERIFICA in grassetto marrone alla sezione finale del PDF
- [x] Ampliare i casi con parametri e più incognite, esplicitando condizioni e variabili libere
- [x] Supportare soluzioni complesse nei casi verificabili, preservando il calcolo nei reali
- [x] Ampliare composizioni di funzioni con trasformazioni e domini verificati
- [x] Collaudare matematica indipendente, regressioni, interfaccia, IA reale (preparazione) e PDF
- [x] Salvare un checkpoint dell’ampliamento prima della consegna
- [x] Condividere l’anteprima; produzione subordinata ad autorizzazione separata

## Correzioni richieste — 14/11/2026
- [x] Confrontare le foto e il PDF allegati con l’app originale e il suo codice
- [x] Far sparire subito gli errori quando si corregge la scrittura
- [x] Far ripartire dalla prima pagina la cornice dopo «Ricarica», senza interferire con altre istanze
- [x] Eliminare le due scritte indicate nell’immagine
- [x] Allineare barra, pulsanti e indicatore di caricamento mobile alla sorgente
- [x] Ricostruire il PDF dello svolgimento effettivo secondo il modello allegato
- [x] Collaudare percorso, due cornici, mobile, PDF e regressioni senza dati reali
- [x] Salvare il checkpoint della versione corretta e collaudata
- [x] Condividere l’anteprima; produzione subordinata ad approvazione separata

## Richiesta — 13/11/2026, ampliamento e raccolta cornici caricata
- [x] Verificare la raccolta DOCX caricata, indice, 15 codici e Codice 2
- [x] Ampliare equazioni con funzioni non isolate e somme esponenziali
- [x] Ampliare il trattamento esatto dei candidati algebrici con condizioni di dominio
- [x] Aggiungere valori assoluti per casi e combinazioni lineari di seno e coseno
- [x] Aggiungere isolamento esatto nelle sostituzioni esponenziali e nei casi con valori assoluti
- [x] Aggiornare esempi e limiti dichiarati, senza promettere copertura universale
- [x] Confrontare indipendentemente i nuovi risultati, collaudare UI/PDF e regressioni
- [x] Salvare checkpoint e preparare l’anteprima collaudata
- [x] Pubblicare in produzione dopo consenso separato (rilascio 9249)

## Nuova richiesta — notazioni della guida e copertura
- [x] Confrontare i due fogli della guida con parser, scrittura progressiva e repository
- [x] Correggere digitazione, cursore, parentesi, frazioni, esponenti e radicali
- [x] Verificare decimali e periodici senza introdurre approssimazioni false
- [x] Ampliare le famiglie verificabili e dichiarare con precisione i limiti matematici
- [x] Collaudare la digitazione in browser desktop e telefono simulato, accessibilità, matematica e PDF
- [x] Condividere l’anteprima
- [ ] Raccogliere la prova del microfono con voce reale

## Richiesta attuale — più fedele alla sorgente
- [x] Correggere le proporzioni tipografiche della barra di inclusività
- [x] Ripristinare il pulsante con robot e la dicitura «COSTRUISCI L'ESERCIZIO CON L'IA»
- [x] Usare IA come impostazione predefinita per costruzione, dettato e foto, proteggendo la chiave
- [x] Rimuovere «MODIFICA EQUAZIONE» dalla pagina di svolgimento
- [x] In ogni box mostrare operazione, risultato verde e pillola progressiva blu verificata
- [x] Ampliare le famiglie supportate mantenendo verifiche esatte e dominio
- [x] Collaudare matematica, IA, accessibilità, PDF, desktop, telefono e cornice
- [x] Correggere il dettato automatico ripetuto e collaudare l'acquisizione con audio simulato
- [x] Eseguire la verifica completa della build (`pnpm verify`)
- [x] Salvare checkpoint e preparare anteprima verificata, senza pubblicare automaticamente

## Riallineamento fedele all'app originale — 13/11/2026
- [x] Confrontare le quattro schermate, l'app originale e la repository alla versione 9213
- [x] Riprendere la pagina di benvenuto, la barra accessibilità e il layout a 640 px
- [x] Riprodurre la trascrizione a pezzi con lavagna, tastiera, audio e foto/ritaglio
- [x] Riallineare i box guidati, la soluzione facoltativa, il feedback finale e il PDF
- [x] Conservare motore esatto, formule, copertura dichiarata e sincronizzazione cornice
- [x] Collaudare i percorsi reali su desktop, telefono e iframe; verificare build e tipi
- [x] Evitare che la cache dell’anteprima mostri il foglio di stile precedente
- [x] Preparare l’anteprima; chiedere consenso separato prima di pubblicare

## Cornice dinamica per Blogger
- [x] Aggiungere sincronizzazione altezza e rispettare il blocco del ritaglio
- [x] Predisporre il caricamento dei font della cornice da altri domini
- [x] Verificare crescita, riduzione, anti-loop e due istanze su desktop/mobile
- [x] Preparare DOCX aggiornato e anteprima; pubblicare solo dopo consenso separato

- [x] Studiare il widget sorgente e la guida di clonazione
- [x] Trapiantare interfaccia e funzionalità di accessibilità compatibili con il progetto
- [x] Progettare e implementare percorsi guidati per le famiglie supportate
- [x] Garantire più box per il primo grado e promemoria delle formule per secondo grado e forme riconducibili
- [x] Verificare i limiti matematici e la correttezza della validazione (copertura parziale, non universale)
- [x] Collaudare input, accessibilità, stampa PDF e interfaccia desktop/mobile
- [x] Eseguire le verifiche del progetto
- [x] Preparare la condivisione dell'anteprima, dichiarando che la copertura è parziale

## Ampliamento delle tipologie
- [x] Equazioni fratte: dominio originale, candidati e verifica
- [x] Equazioni irrazionali con una radice quadrata isolata
- [x] Equazioni con valore assoluto isolato
- [x] Alcune equazioni esponenziali riconducibili alla stessa base
- [x] Alcune equazioni logaritmiche con argomento lineare e stessa base
- [x] Alcune equazioni trigonometriche elementari in radianti
- [x] Test esatti, casi limite, rifiuto dei casi non supportati
- [x] Collaudo di interfaccia e PDF
- [x] Verifica completa della build e dei tipi
- [x] Preparazione dell’anteprima aggiornata

## Ulteriore ampliamento — senza pubblicazione
- [x] Polinomi di grado superiore con scomposizione razionale verificabile
- [x] Radicandi quadratici e valori assoluti con argomenti quadratici
- [x] Esponenziali con basi diverse ma potenze esattamente correlabili
- [x] Aggiornamento dei limiti dichiarati e degli esempi
- [x] Test delle nuove forme, regressioni, verifica desktop/mobile e PDF
- [x] Preparazione della sola anteprima, senza pubblicazione

## Nuove tipologie — sviluppo senza pubblicazione
- [x] Fratte con denominatori e riduzione scomponibili fino al sesto grado
- [x] Uguaglianza di due radici quadrate isolate
- [x] Uguaglianza di due valori assoluti isolati
- [x] Esponenti e argomenti logaritmici quadratici verificabili
- [x] Esponenti razionali dei logaritmi quando la potenza è razionale esatta
- [x] Aggiornamento degli esempi e dei limiti
- [x] Test indipendenti, regressioni, collaudo desktop/mobile e PDF
- [x] Preparazione dell’anteprima senza pubblicazione



## Anteprima 25 novembre 2026 — Binomi complessi (grado 3–12) e 4° anno liceo scientifico
- [x] Implementare `src/lib/numericComplexHigher.ts` per binomi complessi di grado 3–12 (algebrici e De Moivre), traslati, fratti con C.E., equazioni in Q[i], coniugato `conj`, trinomie e polinomi scomponibili in ℂ
- [x] Implementare `src/lib/numericFourthYear.ts` per esponenziali (basi commensurabili, base e, sostituzioni, forme logaritmiche esatte), logaritmiche (proprietà, cambi di base interi, sostituzioni, C.E.) e goniometriche in radianti (angoli notevoli, fasi in `pi`, `sin^2`, pitagoriche, omogenee, angolo aggiunto, duplicazione, prodotto nullo, confronto)
- [x] Rimuovere i passi residui di `Verifica` da `src/lib/symbolicElementary.ts`
- [x] Verificare con `scripts/test-complessi-grado-superiore.ts`, `scripts/test-quarto-anno.ts` e SymPy indipendente (`scripts/test-quarto-anno-sympy.py`: 90 equazioni e 423 punti/radici)
- [x] Rigenerare i PDF statici `public/tipologie-supportate-e-limiti.pdf` e `public/guida-notazioni-matematiche.pdf` (PDF/UA-1, OpenDyslexic) e aggiornare le guide Markdown


## Pulsante «COMPLETA ESERCIZIO» nei box della terza pagina (25 novembre 2026)
- [x] Aggiungere in ogni box (`EquationCanvasAnswer`, sia vista lavagna sia vista tastiera) il pulsante `COMPLETA ESERCIZIO` con lo stesso stile di `DIGITA IL VALORE`, `CALCOLATRICE` e `MOSTRA SOLUZIONE`
- [x] Completare automaticamente tutti i box rimanenti conservando le risposte precedenti e arrivare subito al pulsante `SCARICA PDF`
- [x] Verificare che il PDF scaricabile riporti l'intero esercizio svolto (tutte le pillole blu e `RISULTATO FINALE`) e che `RIVEDI I PASSAGGI` mostri tutti i box svolti
- [x] Eseguire i collaudi automatici (`pnpm test:portable`, `pnpm verify`, Playwright UI/mobile/cornice/PDF) e presentare l'anteprima


## Pillola con equazione aggiornata e calcolo in rosso in ogni box (25 novembre 2026)
- [x] Creare `src/lib/equationPreBoxPill.ts` per ricostruire in ogni box l'equazione aggiornata ai soli passaggi confermati ed evidenziare in rosso (`#C81E1E`) solo il conto richiesto nel box
- [x] Inserire `PreBoxEquationPill` in `StepCard` subito dopo `BOX N` e prima di `operazione-box`, con accessibilità da tastiera, screen reader/TTS puliti e alto contrasto (`#ff9d9d` su `#111`)
- [x] Verificare `pnpm test:portable`, `pnpm verify`, `pnpm build:render` e i collaudi Playwright UI/accessibilità/PDF, quindi aggiornare l'anteprima


## Divisioni con `:` / `÷` tra monomi (es. `5x : 10x`)
- [x] Preservare il simbolo `÷` nelle pillole blu (niente trascrizione in forma fratta `5(x/10)x`) e raggruppare i divisori monomiali impliciti (`groupImplicitColonDivisors` + `implicitMonomial`)
- [x] Far svolgere all'utente l'intera divisione (e l'eventuale catena di divisioni/moltiplicazioni) in un unico box con istruzione esplicita di invertire il divisore, semplificare e moltiplicare, conservando le C.E.
- [x] Aggiungere `scripts/test-divisione-monomi-box.ts` e collaudare UI + PDF su `2(3x - 2x) - 7 + 5x : 10x * 15x - 2 = 0`
- [x] Preservare `:` / `÷` anche nella trascrizione della seconda pagina (foto OCR, dettatura vocale, `ANALIZZA CON IA`, scrittura a mano, anteprima matematica) senza mai convertirlo in frazione impilata (`equationAI.server.ts`, `photoTranscription.ts`, `handwritingPrompt.ts`, `spokenEquation.ts`, `EquationInput.tsx`)


## Punti 1–11 del 17/12/2026 (collaudo e pubblicazione)
- [x] 1 Totale dei box in alto nella terza pagina
- [x] 2 Risposte libere in seconda pagina (nessun feedback immediato; i box successivi usano i valori scritti)
- [x] 3 Menù a tendina «PROPRIETÀ DELLE EQUAZIONI DA UTILIZZARE» (accanto a insieme delle soluzioni e modalità di svolgimento) — ELIMINATO il 18/12/2026 su richiesta dell'utente
- [x] 4 Microfono in ogni box e riconoscimento più rapido (prefetch della scrittura, sessione IA riscaldata)
- [x] 5 Rinomina «CALCOLATRICE METACOGNITIVA PER EQUAZIONI» (app, PDF, cornice, DOCX, post, copertina)
- [x] 6 Controllo generale: 36 test del browser + batteria `test:portable` + `pnpm verify`
- [x] 7 «DETTATURA VOCALE» accanto a «DIGITA IL VALORE»; «CALCOLATRICE SCIENTIFICA»
- [x] 8 Invio del PDF per email con indirizzo modificabile (link diretto + mailto, PDF max 2 MB, limiti di frequenza)
- [x] 9 Font minimo 14 pt e interlinea 1,5
- [x] 10 Formule in grassetto marrone
- [x] 11 Una sola pillola bianca per box (anche con schema di Ruffini completato)
- [x] Test aggiornati di proposito: dominio-accessibile, scritte-spazi-pillole, ruffini, menu-fallback (nuovo)
- [ ] Prova del microfono con voce reale (non eseguibile dal sandbox: serve un dispositivo con microfono)
- [ ] Prova reale dell'apertura del client di posta con il link al PDF (nei test è simulata)


## Frazioni annidate, sistemi 3×3 per sostituzione, sistemi rifiutati, pulizia (17 dicembre 2026)
- [x] Equazioni singole: se nel resto del percorso c'è una frazione si moltiplicano i due membri per il denominatore comune (`numericLateClearing.ts`); «Isolo la x» con coefficiente frazionario usa il fattore capovolto (`equazioni.ts`, `quotientOfQLatex`); 0 frazioni annidate su 132 equazioni polinomiali (30 frazionarie + le 102 della lista precedente)
- [x] Equazioni con radici, valori assoluti, esponenziali, logaritmi, trigonometria con argomento frazionario: da 11 a 2 casi su 30 con frazione annidata (restano il quadratico dentro una radice e il prodotto di due fattori frazionari)
- [x] Sistemi 3×3: metodo di SOSTITUZIONE (`numericThreeSubstitution.ts`), con coefficiente ±1 oppure D qualsiasi (si moltiplicano i due membri per D); l'eliminazione resta solo di ripiego; su ~790 sistemi casuali 100% per sostituzione, 0 errori, 0 frazioni annidate, 0 box di verifica
- [x] Sistemi 3×3 con oltre 15 box (fino a 18): avviso all'inizio «ATTENZIONE: QUESTA SOLUZIONE HA N BOX DI CALCOLO (PIÙ DI 15)»
- [x] Righe lunghe a capo sul telefono, solo ai segni + − = fuori dalle parentesi (`latexWrap.ts`, `alignedat`); nel PDF A4 tornano righe intere (`unwrapLatex`)
- [x] Sistemi prima rifiutati e ora guidati con soli calcoli numerici: `y=x²; y=−1`, `x²=−4; y=x`, `x²+y²=−1; x=y` (zero box e conclusione scritta con le sole formule, anche nel PDF)
- [x] Messaggi di rifiuto in italiano semplice (parametri letterali, coefficienti con i, funzioni dentro il sistema, grado superiore, infinite soluzioni)
- [x] `EquationApp.tsx` eliminato (nessun import, tsc e build verdi)
- [x] Collaudi riscritti: `test-frazioni-annidate-equazioni`, `test-sostituzione-sistemi`, `test-sistemi-numerici`, `test-pillole-equazioni`, `test-pdf-pillole`, `test-completa-esercizio`, `test-free-branch`, `test-pillole-ui`, `test-pillola-rossa-ui`, `test-forme-ridotte-ui`; nuovi: `test-sostituzione-tre-incognite`, `test-pdf-senza-box` (53 test portabili)
- [ ] Ancora fuori: sistemi con parametri letterali o con `i` nei coefficienti, radici/valori assoluti dentro un sistema, sistemi di grado 3 o superiore senza `y` isolata; quadratico con coefficienti frazionari dentro un'equazione irrazionale e prodotto di due fattori frazionari tra le equazioni singole


## Un box «Moltiplico per M» nelle equazioni che restavano senza alcun conto (17 dicembre 2026, sera)
- [x] Scelta dell'utente: x/7 = −1, x/2 = 0, (1/10)x = −1 e −(3/4)x = −1 avevano 0 box (nessun conto da svolgere): ora hanno UN box «Moltiplico per M» sul secondo membro, con il suo segno: 7·(−1) = −7, 2·0 = 0, 10·(−1) = −10, 4·(−1) = −4
- [x] `planClearing(…, { forceKnownTermBox: true })` in `numericClearing.ts`, usato da `numericLateClearing.ts` SOLO quando in tutto l'esercizio non resta nessun altro conto (x/2 = x/3 + 1 ha già la somma delle frazioni e non riceve un box in più)
- [x] Unica eccezione alla regola «nessun box banale»: dichiarata e stretta in `test-nessun-box-senza-calcolo.ts` (titolo, numero di box e forma dell'operazione fissati; qualsiasi altro box banale resta vietato)
- [x] Nuove prove: `test-un-box-termine-noto.ts` (motore: 6 forme × 2 notazioni, guide, pillola, casi invariati, 1.680 equazioni della griglia con almeno 1 box e senza frazioni annidate) e `test-un-box-termine-noto-ui.cjs` (telefono 390 px: banner con 1 box, operazione col segno, risposta senza segno respinta, pillola, PDF con una sola pillola)
- [x] Le due prove diventano rosse se si toglie il box (mutazione provvisoria, poi ripristino byte per byte con lo stesso checksum)
- [x] 1.200 equazioni lineari casuali: 0 risultati errati, 0 frazioni annidate, al massimo 4 box; le equazioni a 0 box sono solo quelle già risolte (x = frazione scritta direttamente)
- [x] Le equazioni a·x = b con a negativo e risultato frazionario (−3x = −4, −2x = −3, −5x = 2) restavano a 0 box: risolto subito dopo, vedi la sezione seguente

## Il box «Isolo la x» con la regola dei segni (−3x = −4 e simili) (17 dicembre 2026, sera)
- [x] Scelta dell'utente: «il box «Isolo la x» anche per −3x = −4 e simili». Con coefficiente intero NEGATIVO e quoziente già irriducibile il motore considerava il solo cambio di segno un «dato» (4/3) e scartava il box: 0 box e nulla da calcolare. Con il coefficiente positivo (3x = 4, 3x = −4) il box c'era già
- [x] `equazioni.ts`: `signOnlyQuotient` (a intero < 0, b intero, quoziente già ridotto) rende «letterale» il box «3 · Isolo la x»: mostra l'equazione (−3x = −4) e chiede x, come per 3x = 4. Istruzione «Divido entrambi i membri per il coefficiente della x e scrivo il valore di x.»; se il termine noto sta dalla stessa parte della x (−7x + 1 = 0) resta «Porto il termine noto a destra cambiandolo di segno e isolo la x.»
- [x] Nessuna modifica a `numericTrace.ts` (`isTrivialNumericStep`): il box con l'equazione non è un'espressione numerica, quindi non viene scartato; i quozienti che si riducono (6 : (−4) = −3/2) o danno un intero (6 : (−2)) restano come prima
- [x] Con coefficienti frazionari (−(3/4)x = −1, −3x/4 = 1) la moltiplicazione per il denominatore sta nella pillola e il box è «Isolo la x» dell'equazione ridotta (−3x = −4), come per (3/4)x = −1: sparisce il box «4·(−1)» / «4·1» (solo da ricopiare) che il codice di oggi pomeriggio aggiungeva per non lasciare l'esercizio vuoto. Restano con il box «Moltiplico per M» x/7 = −1, x/2 = 0, x/6 = 1, (1/10)x = −1
- [x] Confronto prima/dopo su 8.200 equazioni (griglia lineare di 6.108, 1.291 stringhe dei test, 790 dei corpora storici reali e complessi): 0 risposte cambiate; box in più solo dove il quoziente è solo-segno (−12x = −11: 0→1; −6x = −5/2: 1→2) e nell'ultimo passo di famiglie che riducono a −2x + 3 = 0 (1/(x−1) = 2, valori assoluti, logaritmi); nessun cambiamento con i coefficienti positivi, con le parentesi o con x da entrambi i lati
- [x] Nuove prove: `test-isolo-x-segno.ts` (motore: 400 esercizi della griglia a·x = b con a da −9 a −2, termine noto da portare, coefficienti frazionari, casi invariati, numeri complessi, segno perso respinto) e `test-isolo-x-segno-ui.cjs` (telefono 390 px: 7 equazioni, banner 1 box, istruzione, segno perso respinto, pillola con la formula, PDF con una sola pillola). Aggiornate `test-un-box-termine-noto.ts` e `test-un-box-termine-noto-ui.cjs` (−(3/4)x = −1 non è più nell'elenco dei «Moltiplico per M»)
- [x] La prova del motore diventa rossa se si toglie la regola (mutazione provvisoria, poi ripristino byte per byte con lo stesso checksum)
- [ ] Ancora a 0 box con coefficiente −1 e termine noto frazionario (−x = 3/4, −x = −6/5): percorso con «Preparazione» e frazione annidata nel quoziente; se l'utente li vuole, la moltiplicazione per il denominatore (−2x = 9) porterebbe allo stesso box

## 17-18/12/2026 — cinque punti
- [x] Box «Isolo la x» per -x = 3/4 e simili
- [x] Frazioni annidate eliminate (audit 2.253 forme: 0)
- [x] Sistemi: 11 forme per sostituzione (potenze, radici, valori assoluti, complessi, frazioni)
- [x] ocr.ts eliminato
- [ ] Post Blogger (foto + Aggiorna con conferma)

## 18/12/2026 — eliminato il menù «PROPRIETÀ DELLE EQUAZIONI DA UTILIZZARE»
- [x] Tolti dalla seconda pagina il menù, la scheda con enunciato/esempio e il pulsante «USA LA PROPRIETÀ CONSIGLIATA»
- [x] Tolta dalla terza pagina la scritta «PROPRIETÀ DA UTILIZZARE: …» e lo stato `property` (salvataggio di sessione compreso)
- [x] Eliminati `src/lib/equationProperties.ts`, `scripts/test-proprieta-equazioni.ts`, `scripts/test-proprieta-equazioni-ui.cjs`; ripuliti gli stili e aggiornati i test che citavano il menù

## 18/12/2026 — eliminato lo specchietto sotto «INSIEME DELLE SOLUZIONI»
- [x] Tolto il paragrafo `#dominio-nota` («Nei complessi: equazioni di 1° e 2° grado, binomi di grado 3–12, coniugato e forme indicate nella guida.») da EquationInput.tsx
- [x] Tolto anche `aria-describedby="dominio-nota"` dal menù (nessun riferimento orfano); lo stile `.clone-mode-explanation` resta perché serve alla spiegazione della modalità di svolgimento
- [x] test-dominio-accessibile.cjs: ora verifica che la nota NON esista e che nessun aria-describedby punti a un id inesistente
- [x] test-senza-proprieta-ui.cjs esteso: nessuna nota con ℝ e con ℂ, i due menù sono uno sotto l'altro, nessun aria-describedby orfano

## 18/12/2026 — pulsanti della seconda pagina alla stessa distanza
- [x] Causa: la griglia dei tre pulsanti di inserimento aveva 4 righe fisse (`grid-template-rows:repeat(4,1fr)`), quindi sotto CARICA UNA FOTO restava una riga VUOTA (~68 px) + 18 px del contenitore = ~86 px; ancora peggio con il pannello audio aperto (203–298 px di vuoto) e a schermo intero (246–292 px: COSTRUISCI finiva fuori dallo schermo). Spazi prima: 12 / 12 / 86 / 18 / 28 px.
- [x] Un solo contenitore `.clone-action-stack` (flex colonna) per i 3 pulsanti di inserimento, i 2 menù, la spiegazione e COSTRUISCI; un solo valore `--clone-action-gap` = 12 px (8 px nelle cornici a schermo intero compatte: ≤520 px di altezza, oppure ≥900 px di larghezza e ≤760 px di altezza)
- [x] Griglia dei tre pulsanti: `grid-auto-rows:1fr` (altezze uguali, nessuna riga vuota); tolta la regola `:has(> .clone-audio-panel)` ormai inutile; COSTRUISCI senza margini propri (prima 6+4 px sopra e 10 px sotto)
- [x] Nuova prova scripts/test-distanza-pulsanti-ui.cjs: 7 configurazioni (telefono 390, 659, desktop 1280, schermo intero 1366×768 / 1920×1080 / 1280×720 / telefono orizzontale 844×390) × 3 stati (chiusa, con spiegazione, pannello audio aperto); fallisce sul sito vecchio

## 18/12/2026 — terza pagina: via le scritte sui tentativi + più aria
- [x] Tolte «CORRETTO AL PRIMO TENTATIVO» e «CORRETTO DOPO N TENTATIVI» dal box risolto (EquationClone.tsx); restano «SOLUZIONE CONSULTATA» e «COMPLETATO AUTOMATICAMENTE»; il dato resta in data-attempts (stelle finali e PDF invariati)
- [x] Spazi della terza pagina ×1,6 con un solo fattore `--p3-k` (1 nella cornice a schermo intero compatta); pillola sempre a blocco centrato, distanze uguali prima e dopo la risposta
- [x] Nove collaudi vecchi riscritti con scripts/esito-box.cjs; nuova prova scripts/test-terza-pagina-aria-ui.cjs (fallisce sul sito vecchio, passa sul nuovo)
- [x] Pubblicato in produzione (deploy 10092, checkpoint 41bf66d) e verificato sul sito pubblicato (vedi NOTE-11-PUNTI.md)
- [x] Pubblicato in produzione (deploy 10093, checkpoint 87b07fe): tolti stelle, giudizi e «Risposte giuste al primo colpo» da schermata finale e PDF; verificato sul sito pubblicato, 35 prove su 35 verdi (vedi NOTE-11-PUNTI.md)
- [x] Richiesta dell'utente: tolte anche «Risposte giuste al primo colpo» e le stelle (e il giudizio ECCELLENTE!/…) dalla schermata finale e dal PDF (EquationClone.tsx, equationPdf.ts, equationPdfDoc.ts); il dato resta solo interno (data-attempts)
- [x] Schermata finale a 320 px con testo al 160%: titolo ed etichette email non escono più dallo schermo (CSS min()/overflow-wrap)
- [x] Nuova prova scripts/test-esito-finale-ui.cjs (21 percorsi; fallisce sul sito vecchio, passa sul nuovo); test-clone, test-pdf-equazioni, test-pdf-famiglie, test-pdf-email, test-terza-pagina-aria-ui aggiornati
- [x] Collaudo completo e pubblicazione in produzione (deploy 10093, vedi NOTE-11-PUNTI.md)

## 18/12/2026 — ASCOLTO come in Lingue Facili
- [x] Studiata la repository Lingue-Facili-Applicazione (commit 5f04407) e il vecchio `useReadAloud.ts` del widget
- [x] Portato il motore: `src/lib/readAloud.ts`, `src/hooks/useAccessibleReadAloud.ts`, `src/lib/mathSpeech.ts` (formule in italiano); barra aggiornata; evidenziazione del blocco letto in `clone-widget.css` (4 regole identiche al riferimento); vecchio hook rimosso
- [x] Evento `ascolto:contenuto-cambiato` lanciato da `EquationClone.tsx` quando cambiano risposte, schermata finale o modalità
- [x] `reveal()` anche dentro la cornice di Blogger (IntersectionObserver sulla finestra vera dell'utente)
- [x] Nuove prove: `scripts/test-ascolto-lettura.ts` (94 verifiche, in `test:portable`), `scripts/test-ascolto-ui.cjs` + `scripts/ascolto-motore-finto.cjs`; i due test portabili che importavano il vecchio hook ora importano `mathSpeech`
- [x] Documenti aggiornati: design.md, ACCESSIBILITA.md, COPERTURA-EQUAZIONI.md, docs/GUIDA-CLONAZIONE-PROBLEMI.md
- [x] Collaudo completo (tsc, 57 test portabili, 61 prove browser, audit tipografico) e pubblicazione in produzione (deploy 10098, checkpoint 224fea8); sul sito pubblicato nuovo codice servito e 37 prove su 37 verdi

## 18/12/2026 — pacchetto ZIP e skills aggiornati
- [x] Guide allineate alla produzione 10098: README.md, REBUILD.md, AGENTS.md, RENDER.md, ADATTARE.md, ACCESSIBILITA.md, COPERTURA-EQUAZIONI.md e il commento sullo storage in `.env.example` (il link del PDF per email richiede tutte le variabili `STORAGE_*`, compreso `STORAGE_KEY_PREFIX`)
- [x] REBUILD.md §5 e RENDER.md: la cornice si rigenera con `cornice-dinamica/genera-cornice.py`; `scripts/genera-cornice-font-inline.py` è storico (il suo `--check` non riconosce più la cornice corrente)
- [ ] Da aggiornare al prossimo rilascio: `docs/tipologie-supportate.html` e `public/tipologie-supportate-e-limiti.pdf` dicono ancora «eliminazioni graduali» per i sistemi lineari (ora: sostituzione); richiede rigenerare il PDF e un nuovo deploy

## 19/12/2026 — pulsanti della seconda pagina e pillola bianca dei sistemi
- [x] Punto 1: pulsanti della seconda pagina come nella foto (Calcolatrice per proporzioni): capsule 560 × 56 px, raggio 12, `#A85838`; ultimo «COSTRUISCI L'ESERCIZIO CON L'IA» = `.clone-action-main.clone-confirm-exercise` marrone `#6B2E15` con robot; eliminati `.clone-build` e `.clone-build-wrap`
- [x] Punto 1: «INSIEME DELLE SOLUZIONI» con titolo fisso (mai «NUMERI REALI»/«NUMERI COMPLESSI»); la scelta si vede nel menù aperto
- [x] Punto 1: nuovo `scripts/test-pulsanti-seconda-pagina-ui.cjs` (390, 716 e 1280 px; normale e Alto Contrasto); adattati `test-distanza-pulsanti-ui.cjs`, `test-forme-ridotte-ui.cjs`, `test-modalita-libera-ui.cjs`
- [x] Punto 2: nei sistemi la pillola bianca ha sempre TUTTE le equazioni (graffa), prima e dopo la risposta, a schermo e nel PDF: `src/lib/systemPill.ts`, `Step.systemKeepLatex`, annotati sostituzione 2×2, sostituzione 3×3, triangolari, riduzione/risultante, sistemi delegati
- [x] Punto 2: corretti `\left` scambiato per `\le` in `isPreStepEquationCandidate`, evidenziazione di `\left(−2\right)^{2}`, definizione `t=x²` come equazione di lavoro, riga di servizio `P(1)=4` come equazione di lavoro, ambienti annidati nel parser del PDF e `&` letterali nel PDF
- [x] Nuovo `scripts/test-pillola-sistemi.ts` (442 controlli, 14 sistemi, 116 box) aggiunto a `test:portable`; censimento dei sistemi dei collaudi: 602 box su 602 con tutte le equazioni prima e dopo

## 19/12/2026 — schermo intero: la seconda pagina si apre bene
- [x] Causa trovata: il `<div style="text-align: center;">` che Blogger mette attorno all'iframe impedisce a `flex: 1 0 auto` di allargarlo; a schermo intero l'iframe restava a ≈ 640 px (anche su 1080 px)
- [x] `src/lib/heightSync.ts`: a schermo intero chiede un'altezza abbondante, misura lo spazio visibile con `IntersectionObserver` e si porta sul bordo dello schermo; attende 4,5 s dalla prima altezza (scritta «App online»); ogni 400 ms riconfronta la firma della finestra dell'host
- [x] All'uscita: `lf-own-tall` resta finché l'iframe è più alto del contenuto compatto (prima la misura oscillava a 60 Hz tra 642 e ≈ 916 px e l'iframe restava alto)
- [x] Nessuna modifica alla cornice incollata sul blog (verificato con la cornice pubblicata, scaricata dal post)
- [x] Nuovo `scripts/test-cornice-schermo-intero-ui.cjs`: 32 scenari (4 profili × flussi A/B/C/D × ordini prima/dopo), nessuna fascia vuota, uscita all'altezza compatta, nessuna oscillazione, pulsanti raggiungibili su telefono
- [x] «Ricarica» restando a schermo intero (flusso D): prima l'iframe restava 45 px più basso dello schermo (la scritta «Caricamento…» faceva misurare meno spazio e nessuno lo riallargava); ora si accettano solo gli aumenti di spazio e, nel documento ricaricato, l'app invia una volta l'altezza in uso perché la cornice non mostri «L'app non è raggiungibile» dopo 15 s

- [x] Pubblicato in produzione: deploy **10119** (19 dicembre 2026) dal checkpoint `e496fb3`; sul sito pubblicato il bundle nuovo è servito (marcatori `data-lf-fs-probe`, `labvisivo:fullscreen`, `INSIEME DELLE SOLUZIONI` presenti)
- [x] Collaudo sul sito pubblicato: `TEST_URL=https://widget-metacognitivo-equazioni.easy-peasy.site/ node scripts/test-cornice-schermo-intero-ui.cjs` → 32 scenari su 32; stessa prova sul codice locale finale → 32 su 32
- [x] Prova di servizio sul POST VERO del blog (cornice incollata dall'utente, scaricata dal feed pubblico, app pubblicata): laptop 1366, desktop 1920, iPad e Android, flussi A e B → 8 scenari su 8 senza anomalie (non è nel repository: richiede la rete e il post)
- [x] Prima della pubblicazione: regressione di 25 prove browser su 25 (0 fallite) e 7 prove finali su 7 (cornice, cornice clone, mobile, barra mobile, menù, pulsanti della seconda pagina, pillola dei sistemi); `pnpm verify` superato dal deploy
- [x] Cornice dedicata invariata: nessun codice da incollare su Blogger e nessun «Aggiorna» necessario per questa correzione; il DOCX dei codici non cambia
- [ ] Non provati: voce vera dell'ascolto su un dispositivo, schermo intero su telefoni/iPad fisici, screen reader (le prove usano browser simulati, IA, microfono e sintesi vocale simulati)
- [x] Punto 1 (19/12): CARICA UNA FOTO / SCATTA UNA FOTO non fanno più uscire dallo schermo intero: `openFilePicker()` in `src/lib/heightSync.ts`, nuova cornice (`.lf-fs-finto`, `labvisivo:picker`, `labvisivo:gesture`, stato ricordato alla `labvisivo:ready`) generata da `cornice-dinamica/genera-cornice.py`; il codice nuovo va incollato nel post (Codice 2 del DOCX)
- [x] Prova nuova `scripts/test-schermo-intero-foto-ui.cjs` (42 scenari: 3 profili × flussi E1–E7 × 2 ordini): con la cornice vecchia E7 riproduce il difetto (manca `lf-fullscreen`), con la nuova passa; `scripts/test-cornice-schermo-intero-ui.cjs` 32 scenari; `cornice-dinamica/test_genera_cornice.py` 9 test; regressione di 25 prove
- [x] Punto 3 (19/12): pulsante dell'ultimo passo della seconda pagina rinominato **CONFERMA ESERCIZIO** (era «COSTRUISCI L'ESERCIZIO CON L'IA»): `EquationInput.tsx`, CSS, prove, guide; `data-testid` invariato
- [x] Difetto trovato dalla regressione e corretto (19/12): con font 160% e interlinea 2,6 a 390 px il menù trasparente «MODALITÀ DI SVOLGIMENTO» copriva la parte alta di CONFERMA ESERCIZIO; `.clone-mode-select { overflow:hidden }` e controllo del punto di tocco in `scripts/test-accessibilita-massima.cjs` (verificato: senza la correzione la prova fallisce)
- [x] Pubblicato in produzione: deploy **10123** (19 dicembre 2026) dal checkpoint `a1a6f9d`
- [x] Punto (19/12, secondo giro): tremolio a schermo intero e app che si restringe dopo CARICA UNA FOTO con le barre di scorrimento vere: `hostSignature()` senza larghezza, `hostChanged()` (tolleranza 40 px), `mayRestartMeasure()` e `resetMeasureBrake()` in `src/lib/heightSync.ts`; cornice invariata (nessun nuovo Codice 2)
- [x] Prove con le barre di scorrimento vere: `scripts/test-cornice-schermo-intero-ui.cjs` (campionatore da 25 ms, quiete) e `scripts/test-schermo-intero-foto-ui.cjs` (quiete di 1,5 s); `SCROLLBAR=overlay` per le barre nascoste
- [x] Pubblicato in produzione: deploy **10132** (19 dicembre 2026) dal checkpoint `514ac95`

## 20 dicembre 2026 — schermo intero eliminato, colonna unica, icona del robot, ripresa con «indietro» (deploy 10140)

- [x] Richiesta 1: pulsante SCHERMO INTERO eliminato definitivamente (Codice 2 v5 senza pulsante né codice; `src/lib/heightSync.ts` di 98 righe senza schermo intero, sonde dell'altezza dell'host e messaggi `labvisivo:picker`/`labvisivo:gesture`; `openFilePicker()` = `input.click()`)
- [x] Pagine 2 e 3 in colonna unica di al massimo 760 px con lo stesso ordine a 390, 748, 1024, 1366 e 1920 px (`scripts/test-layout-larghezze-ui.cjs`); un vecchio `labvisivo:fullscreen` è ignorato; prova una tantum con la cornice VECCHIA e l'app nuova (schermo intero vero e «finto», 1366 e 390 px): colonna 760 px, pulsanti uguali, nessun errore
- [x] Richiesta 2: icona del robot tolta da CONFERMA ESERCIZIO (`EquationInput.tsx`); i collaudi controllano che non ricompaia
- [x] Richiesta 3: ripresa del calcolo con «indietro» del blog (`src/lib/ripresaCalcolo.ts`, chiave `widget-equazioni-calcoli-v2:cornice`, `ripresa=1` aggiunto dal nuovo Codice 2, bozza del box attivo: testo, tratti, tentativi, MOSTRA SOLUZIONE); F5, RICARICA, collegamento normale e scheda nuova ripartono dalla prima pagina (`scripts/test-ripresa-cambio-pagina-ui.cjs`, `scripts/cornice-prova.cjs`)
- [x] Eliminati i collaudi del pulsante: `test-cornice-fullscreen-ui.cjs`, `test-cornice-schermo-intero-ui.cjs`, `test-schermo-intero-foto-ui.cjs`
- [x] 17 collaudi aggiornati alla chiave di sessione `...:cornice`; `test-quarto-anno-ui` e `test-prodotti-polinomi-ui` corretti (nessuna VERIFICA nel PDF, regola BES); `test-cornice-prod-aggiornata` riscritto con la cornice vera
- [x] `genera-cornice.py --verifica ... --senza-schermo-intero` (profilo nuovo) e `test_genera_cornice.py` (11 test); `npm run test:portable` usa il profilo nuovo
- [x] Prima della pubblicazione: regressione di 26 prove browser (24 + 2 nuove) con secondo e terzo giro verdi; `tsc --noEmit`, `scripts/check-source.mjs` e `test:portable` superati
- [x] Pubblicato in produzione: deploy **10140** (20 dicembre 2026) dal checkpoint `c5c7913`; sul sito pubblicato superati layout (390, 1024, 1920 px), ripresa, cornice live, pulsanti della seconda pagina e cornice del DOCX
- [ ] DA FARE DELL'UTENTE: incollare nel post «Matematica» del blog il nuovo Codice 2 (DOCX `Codici_html_delle_cornici_dinamiche_del_blog_aggiornato_Codice-2-senza-schermo-intero.docx`, SHA-256 della cornice `26c5f6939a5a3de07b6e2923c54cec7d9330fdee32b3e7e5e9ed0f04a4bcee50`) e premere «Aggiorna» solo dopo l'ultimo ok; fino ad allora il blog mostra ancora il vecchio pulsante e il ritorno con «indietro» riparte dalla prima pagina
- [ ] Non provati: telefoni, iPad e schermi fisici, screen reader, «bfcache» reale dei browser mobili (le prove usano Chromium simulato senza bfcache, IA, microfono e sintesi vocale simulati)
