# Clonazione IA e nuove app per problemi

## Indice

1. [Che cosa contiene il pacchetto](#1-che-cosa-contiene-il-pacchetto)
2. [Copia identica e separata](#2-copia-identica-e-separata)
3. [Preparazione di una variante](#3-preparazione-di-una-variante)
4. [Architettura e contratto del percorso](#4-architettura-e-contratto-del-percorso)
5. [Tre ambiti e casi di prova](#5-tre-ambiti-e-casi-di-prova)
6. [Accessibilità, privacy e quaderno](#6-accessibilità-privacy-e-quaderno)
7. [Test, consegna e pubblicazione](#7-test-consegna-e-pubblicazione)

## 1. Che cosa contiene il pacchetto

L'archivio contiene la sorgente completa della versione **per equazioni**
pubblicata nella produzione **9799** (30 novembre 2026, checkpoint runtime `46a45d8`; precedenti: 9670, `86eb5a7`; 9553, `39b57a0`; 9458, `42dd752`),
più queste guide e gli strumenti di clonazione. La copia ricostruisce il codice e l'interfaccia, non le credenziali,
il database, le sessioni, i dati degli studenti o i servizi a pagamento.

**Importante:** matematica testuale, geometria e fisica non sono già risolte
da questa app. I comandi di seguito preparano copie identiche con un brief
per una futura variante: un'agente IA deve ancora progettare, programmare e
collaudare il motore del dominio. Non definire universale il risultato.

Leggi nell'ordine `AGENTS.md`, `REBUILD.md`, `FILOSOFIA-DSA.md`,
`ACCESSIBILITA.md`, `ADATTARE.md`, questa guida e `PROMPT_IA.md`. Il
`README.md` specifico prevale sugli esempi generici dello scaffold. Per
trasferire una nuova copia su Render leggi anche `RENDER.md`.

## 2. Copia identica e separata

1. Parti dallo ZIP estratto o da una repository Git pulita corrispondente ad
   esso. Per un nuovo repository GitHub carica **il contenuto della cartella
   interna** alla radice, non lo ZIP stesso. In alternativa, dopo che la
   repository esiste, usa `git clone <URL_REPOSITORY_GITHUB>`.
2. Apri la directory contenente `package.json`. Scegli una **cartella nuova**
   al di fuori della sorgente; la cartella genitore deve già esistere.
3. Esegui questo comando con Python 3.9+; non serve Git nello ZIP estratto:

```sh
python3 scripts/clona-app.py --dest ../widget-equazioni-copia --scopo identica
```

Lo script copia tutti i file di sorgente, asset e guide elencati nel manifest,
controllando dimensioni e SHA-256, oppure copia i file tracciati da una
repository Git **pulita**. Verifica anche la presenza dei file indispensabili,
rifiuta collegamenti simbolici, segreti noti, destinazioni già esistenti e
percorsi nella sorgente. Esclude dati, file `.env` reali, `.git`, `node_modules`,
build e log; conserva `.env.example` con valori vuoti. Non sovrascrive né
cancella la sorgente e non pubblica. Se si interrompe dopo aver creato la
cartella, avvisa e lascia la copia parziale per una verifica manuale.

```sh
cd ../widget-equazioni-copia
corepack pnpm install --frozen-lockfile --prod=false
corepack pnpm check
corepack pnpm test:portable
corepack pnpm verify        # build Cloudflare Workers
corepack pnpm build:render  # build Node/Nitro, distinta dalla precedente
```

Il risultato è lo stesso **codice**, non una copia automatica dei servizi:
l'IA della copia richiede una chiave autorizzata e una sessione/database
configurati separatamente. Senza credenziali si possono verificare build e
interfaccia di base; un test con IA simulata non certifica il provider reale.
Il manifest copiato descrive lo ZIP sorgente; dopo modifiche al clone è
storico e va rigenerato attraverso un nuovo export verificato.

Per una repository distinta, dopo aver controllato il contenuto della nuova
cartella e le impostazioni di privacy, inizializza un **nuovo** repository e
collegalo solo all'URL scelto dall'utente. Non copiare la cartella `.git` né
il remote della sorgente. Controlla `render.yaml`, `wrangler.jsonc`, il contesto
Easy-Peasy, le chiavi di storage browser e la cornice **prima** di distribuire:
la cornice contenuta nella copia punta inizialmente all'app originale.

## 3. Preparazione di una variante

Dalla radice originale, scegli una sola destinazione nuova per ogni variante:

```sh
python3 scripts/clona-app.py --dest ../widget-problemi-matematica --scopo matematica
python3 scripts/clona-app.py --dest ../widget-problemi-geometria --scopo geometria
python3 scripts/clona-app.py --dest ../widget-problemi-fisica --scopo fisica
```

Ogni comando copia la stessa app e crea solo `BRIEF-VARIANTE.md`, che specifica
l'incarico alla futura IA. La copia **non è ancora** una nuova applicazione
funzionante per problemi. Da ciascuna nuova cartella:

1. Definisci con il docente età, prerequisiti, esempi, tipi di input, famiglie
   accettate, unità e limiti. Se l'enunciato è ambiguo o mancano dati, chiedi
   chiarimenti invece di indovinare una formula o un valore.
2. Conserva aspetto e struttura guidata; modifica in modo mirato **dominio,
   modello, generatore di passi, verificatori, UI, TTS e PDF**. Cambiare solo
   nome o prompt non crea un solutore affidabile. Non cambiare la sorgente.
3. Crea per la variante nomi e chiavi univoci per `package.json`,
   `render.yaml`, `wrangler.jsonc`/progetto hosting, `SESSION_KEY` e
   `STORAGE_KEY`; valuta eventuale migrazione di sessioni senza leggere o
   cancellare quelle di un'altra app. Usa repository e database nuovi, mai
   l'ambiente dell'app originale per le prove.
4. La cornice `cornice-dinamica/embed-equazioni-dedicata.html` resta legata
   alla sorgente finché non la rigeneri con il nuovo URL, il titolo e una
   famiglia font dedicata: `python3 cornice-dinamica/genera-cornice.py --url ...`
   (opzioni e verifica in `cornice-dinamica/README.md`; `scripts/genera-cornice-font-inline.py` è storico).
   Non incollare nel blog la cornice non adattata e non modificare il post
   dell'utente senza una richiesta separata.
5. Implementa le famiglie definite e rifiuta in modo chiaro quelle non
   verificate. Riporta nel README del clone ciò che realmente funziona.

## 4. Architettura e contratto del percorso

### Dati e verificatori proposti, da implementare nella variante

Mantieni separati i moduli in `src/lib/` (questi nomi sono proposte, **non**
file già presenti): `problem/types.ts`, `problem/units.ts`,
`problem/parser.ts`, `problem/engine.ts`, `problem/steps.ts`,
`problem/progress.ts`, `problem/pdf.ts`. Prevedi tipi equivalenti a:

```ts
// Schema progettuale: un'implementazione va scritta e verificata nel clone.
type Razionale = { numeratore: string; denominatore: string }; // esatto, denominatore ≠ 0
type Grandezza = { nome: string; valore: Razionale; unita: string;
  dimensione: string; fonte: 'enunciato' | 'confermato' };
type Problema = { testoOriginale: string; dati: Grandezza[];
  incognita: string; ipotesi: string[]; famiglia: string };
type Passo = { id: string; consegna: string; operazione: string;
  rispostaAttesaInterna: Razionale; dimensioneAttesa?: string;
  unitaAmmesse?: string[]; suggerimentoNonRisolutivo: string;
  rigaDopoConferma: string };
```

Il motore deve rappresentare esattamente frazioni e decimali finiti, impedire
valori fuori limite o denominatori zero, gestire parentesi e segni; aggiungi
regole specifiche se servono radicali, approssimazioni o vettori. Non usare
`eval` su input non fidato. Se il dominio necessita di arrotondare, documenta
il momento, la precisione e la tolleranza; non arrotondare silenziosamente.

Trascrizione originale → revisione dell'utente → riconoscimento della famiglia
verificata → dati, ipotesi e unità esplicite → piano deterministico → un
calcolo per box → controllo locale delle risposte e delle dimensioni →
pillola progressiva → risultato e PDF, senza verifica finale a carico dello studente. Le fasi di identificazione non devono
richiedere quiz a scelta multipla: usa indicazioni verificabili o input
compatibili col percorso approvato. L'IA può proporre trascrizioni/indicazioni,
ma non decide se una soluzione è corretta e non deve inventare dati.

### Adattamento dei punti reali del progetto

| Componente attuale | Cosa preservare o sostituire nella variante |
|---|---|
| `src/components/EquationClone.tsx` | Conserva flusso e tentativi; integra il nuovo modello senza mostrare risposte future, nemmeno a TTS, ARIA o nel DOM. Mantieni accesso tramite tastiera e aiuto volontario. |
| `src/lib/numericExercise.ts`, `numericTrace.ts`, `equazioni.ts` | Sono specifici delle equazioni. Riusa calcolo esatto solo dopo controlli; costruisci parser, vincoli e generatore di passi del nuovo ambito. Non forzare un problema testuale dentro `buildNumericalEquation`. |
| `src/lib/equationProgress.ts` | Le sue euristiche cercano equazioni e sistemi: crea una progressione specifica delle quantità e formule. Mostra solo il passo confermato, senza ripetere intestazioni statiche. |
| `src/lib/equationPdf.ts` | Usa la **stessa sequenza** di pillole confermate, in ordine e centrata, più l'enunciato iniziale; niente calcoli verdi o risultati futuri. Non aggiungere verifiche finali nel percorso o nel PDF; mantieni i controlli matematici interni. |
| `EquationInput.tsx`, `EquationCanvasAnswer.tsx`, `MathDrawCanvas.tsx` | Mantieni digitazione, lavagna e riserva ONNX ove idonei; aggiungi input/unità verificabili e controlla il comportamento reale per simboli non previsti. |
| `src/lib/equationAI.server.ts`, `src/routes/api/ai/$action.ts` | I prompt attuali trascrivono **equazioni**. Adattali per trascrizione fedele del testo/unità, con incertezze correggibili, senza soluzioni né dati identificativi; preserva sessione, rate limit e segreti server-side. |
| `src/hooks/useAccessibleReadAloud.ts`, `src/lib/readAloud.ts`, `src/lib/mathSpeech.ts`, `AccessibilityToolbar.tsx`, `AccessibilityContext.tsx` | Conserva controlli e focus; verifica voce di unità, potenze e simboli, annunci e lingua. Usa chiavi di preferenza distinte per il clone. |
| `heightSync.ts`, `cornice-dinamica/` | Conserva postMessage, token per istanza, font e anti-loop; aggiorna la destinazione solo per la nuova app e prova due iframe. |

## 5. Tre ambiti e casi di prova

Gli esempi e i risultati di seguito sono **fixture per docente/test**, non
contenuti da rivelare prima della risposta dello studente. Usare dati fittizi.

### A. Matematica: problemi aritmetici

Parti da problemi con operazioni su interi/decimali e, se previste, frazioni e
prezzi nella stessa valuta. Modella dati, operazioni e quantità richieste senza
trasformare il testo ambiguo in un dato certo. Esempio: tre quaderni costano
2,50 € ciascuno; calcola il costo totale. Atteso nel test indipendente: 7,50 €.
Controlla cambio di numero, prezzo zero/negativo secondo il contesto, virgola,
frazione equivalente, dato mancante, unità errata, input non numerico,
risposta rivelata su richiesta e PDF parziale senza l'esito futuro. Non
promettere la risoluzione di tutti i problemi verbali.

### B. Geometria: rettangoli

Inizia con rettangoli le cui due misure siano esplicite; distingui perimetro,
area e unità. Test: lati 3 cm e 5 cm, perimetro 16 cm e area 15 cm²;
15 cm² equivale a 0,0015 m². Verifica conversioni di lunghezza **prima**
della formula, dimensioni quadratiche, valori non positivi, cifre mancanti e
input con unità incompatibili. Un disegno è d'aiuto ma non è prova di misura:
non dedurre lunghezze da un'immagine non quotata. Se il clone mostra diagrammi,
fornisci una descrizione testuale equivalente e controlla contrasto e lettura.
Non generalizzare automaticamente a figure, solidi o teoremi non testati.

### C. Fisica: moto rettilineo uniforme e dinamica

Definisci grandezze e dimensioni, conversioni esatte e convenzione di segno.
Per moto rettilineo uniforme: distanza 120 m, tempo 20 s → 6 m/s (21,6 km/h);
36 km/h → 10 m/s. Per `F = m·a`: 2 kg e 3 m/s² → 6 N, dove
1 N = 1 kg·m/s². Confronta valori equivalenti solo dopo la conversione;
controlla tempo zero, unità/dimensioni incompatibili e dati incerti. Non
rifiutare automaticamente una velocità/accelerazione negativa se il problema
specifica una convenzione orientata. Richiedi ipotesi fisiche appropriate:
non inventare gravità, attrito, verso, unità o valori mancanti. Le famiglie e
le tolleranze ammesse vanno concordate e verificate con un docente.

## 6. Accessibilità, privacy e quaderno

Mantieni OpenDyslexic e licenza, barra a cinque gruppi, contrasto, ingrandimento,
interlinea, righello, ascolto e focus da `ACCESSIBILITA.md`. Prova tutte le
modalità di input realmente offerte e il ritaglio mobile; descrivi ogni limite.
La comprensione incerta di voce, foto o scrittura è correggibile e non conta
come errore dello studente. Il tasto «MOSTRA SOLUZIONE» resta volontario per
il singolo passo. Nome e classe restano locali; non inviare dati identificativi
al provider IA. Verifica informativa e uso scolastico con l'istituto.

Il PDF parziale mostra soltanto l'enunciato e le pillole già confermate;
quello completo conserva ordine, formule e unità senza una verifica finale. I
risultati di prova devono confrontare contenuto e ordine del PDF con le righe
blu, senza inserire calcoli non svolti. La stampa browser e l'uso con screen
reader vanno provati: un PDF non è automaticamente PDF/UA.

## 7. Test, consegna e pubblicazione

- [ ] Esegui installazione dal lockfile, `pnpm check`, `pnpm test:portable`,
      `pnpm verify` e, per Render, `pnpm build:render`.
- [ ] Testa ogni famiglia dichiarata con riferimento indipendente, casi limite,
      unità equivalenti/errate, approssimazioni, dati mancanti, sicurezza e rifiuti.
- [ ] Testa assenza di anticipazioni nel testo, DOM, TTS/ARIA e PDF parziale;
      PDF completo senza verifica finale, ordine delle pillole, tentativi e rientro.
- [ ] Prova 320/390/768/1440 px, zoom, tastiera, screen reader e due iframe;
      distingui ambiente simulato da prove fisiche o IA reale.
- [ ] Fai rivedere esempi, ipotesi e risultati a un insegnante competente;
      dichiara i limiti e le prove non eseguite.
- [ ] Crea ZIP nuovo con guide, asset, lockfile e manifest; escludi credenziali,
      `.git`, database, dati di studenti, build e dipendenze.
- [ ] Condividi preview e fermati: produzione solo dopo nuovo consenso esplicito.

Nessuna di queste istruzioni crea un'app diversa o pubblica un servizio da sé.

