# REBUILD — ricostruire la stessa app da GitHub

Questa guida è per una persona o un agente IA che parte dallo **ZIP o da questa repository**, non dall'app pubblicata. Ricostruisce lo stesso codice e la stessa interfaccia, senza clonare automaticamente database, credenziali, servizi o dati della produzione. La base applicativa pubblicata è la produzione **10140** del 20 dicembre 2026 (checkpoint runtime `c5c79134035acd601da323cb68491a4b45361b4f`), che aggiunge alla **10098** del 18 dicembre 2026 (checkpoint `224fea8`, `224fea806b6ba5436ceed5a555b9204ae964af60`) le revisioni del 19 e 20 dicembre 2026 descritte nel README (10109, 10119, 10123, 10132 e 10140); i commit dello ZIP successivi al checkpoint runtime modificano soltanto guide Markdown (precedenti produzioni: **9799** del 30 novembre 2026, checkpoint `46a45d8`; **9670** del 25 novembre 2026, checkpoint `86eb5a7`; **9553** del 23 novembre 2026, checkpoint `39b57a0`; **9458** del 20 novembre 2026, checkpoint `42dd752`). Verificare sempre quale commit si sta ricostruendo: guide, ZIP e anteprima non implicano un deploy. Una variante per problemi di matematica, geometria o fisica richiede sviluppo e verifiche: vedi `ADATTARE.md` e `docs/GUIDA-CLONAZIONE-PROBLEMI.md`.

## 1. Contenuto indispensabile

La radice contiene `package.json`, `pnpm-lock.yaml`, `.env.example`, `vite.config.ts`, `vite.render.config.ts`, `server.render.ts`, `render.yaml`, `drizzle/`, `src/`, `public/`, `scripts/` e `cornice-dinamica/`. Conserva anche i file nascosti, in particolare `.gitignore` e `.env.example`. I font, i modelli ONNX, WASM, KaTeX e i dati OCR sono asset dell'app: non eliminarli per ridurre lo ZIP. Il manifest dell'archivio registra hash e dimensioni. Dopo l'estrazione puoi controllare lo ZIP originale con `python3 scripts/verify-archive.py /percorso/pacchetto.zip`, senza eseguirne il contenuto. `PROMPT_IA.md` contiene istruzioni pronte per il clone identico e le tre varianti di problemi. `scripts/clona-app.py` effettua la copia di tutti i file previsti dal manifest o dal Git pulito, senza includere credenziali o dati.

**Mai caricare** `.env` reali, `.dev.vars`, chiavi, token, database, dati degli studenti, `node_modules`, `.output`, `dist` o log di sessione. `.env.example` contiene solo nomi e valori vuoti. I file di prova usano dati fittizi; verificare gli script storici prima di eseguirli, perché alcuni richiedono servizi reali o Playwright e alcuni hanno percorsi locali non portabili.

## 2. Da ZIP a repository

1. Estrai lo ZIP. Apri **la cartella interna** che contiene direttamente `package.json`, non il contenitore superiore.
2. Crea una nuova repository GitHub e carica tutti i file della cartella, compresi quelli nascosti. Evita di annidare la cartella dentro una seconda directory. Verifica sul sito GitHub che `package.json`, lockfile e `public/models/` siano alla radice e integri; controlla il limite GitHub per i file grandi. Non caricare direttamente solo lo ZIP.
3. Conserva l'app originale separata. Prendi nota di commit e hash per confronti; non riutilizzare il database dell'app pubblicata per prove o varianti.
4. Sulla macchina di destinazione, clona la repository e apri la radice in un terminale. Per Node 22 è disponibile Corepack; il progetto fissa pnpm nel campo `packageManager`.

```sh
corepack pnpm install --frozen-lockfile --prod=false
corepack pnpm check
corepack pnpm test:portable
```

Quest'ultimo comando richiede anche Python 3 per la verifica del codice della cornice e degli strumenti ZIP. Usa test sintetici e non necessita di database o chiavi. Non dimostra copertura matematica universale né accuratezza della scrittura reale.

### Copia locale completa senza toccare la sorgente

Dalla radice dello ZIP estratto o della repository Git pulita esegui:

```sh
python3 scripts/clona-app.py --dest ../widget-equazioni-copia --scopo identica
```

La destinazione deve essere nuova e separata; il comando verifica i file prima di copiarli. Crea un'app con lo stesso codice, senza Git, database e segreti. La cornice punta ancora all'URL della sorgente e va adattata prima di usarla con un nuovo dominio. Per varianti usa `--scopo matematica`, `geometria` o `fisica`; i brief non implementano già le nuove discipline. Vedi `docs/GUIDA-CLONAZIONE-PROBLEMI.md`.

## 3. Due runtime: non confonderli

### Easy-Peasy / Cloudflare Workers

```sh
corepack pnpm verify
corepack pnpm dev
```

La build `vite.config.ts` usa Cloudflare Workers, `cloudflare:workers` e Neon HTTP; è quella dello scaffold Easy-Peasy. Senza servizi/variabili alcune route IA e autenticazione sono disabilitate. Il README generico dello scaffold, sotto questa guida nella radice, è solo riferimento tecnico: non usare i suoi esempi di migrazione sul database reale alla cieca.

### Render / Node

```sh
corepack pnpm build:render
NODE_ENV=production PORT=3000 corepack pnpm start:render
```

`vite.render.config.ts` usa Nitro, alias server-only per le variabili, e `dbRender.server.ts` usa PostgreSQL TCP. `server.render.ts` rimuove l'header IP Cloudflare non attendibile su Render, adottando una quota condivisa: vedi i limiti in `RENDER.md`. **Non** sostituire queste configurazioni con la build Workers. Senza variabili la pagina, le risorse e il percorso deterministico locale per le equazioni digitate supportate funzionano, mentre revisione IA, foto, dettato, riconoscimento visivo IA e sessione tecnica non sono operativi. Per un servizio funzionante servono un database PostgreSQL separato con migrazioni, un segreto e una chiave IA autorizzata: istruzioni e cautele in `RENDER.md`.

## 4. Controlli dopo la ricostruzione

- La pagina iniziale, la barra di accessibilità e l'inserimento si aprono sia su telefono sia desktop; non c'è overflow orizzontale accidentale.
- Prima pagina e PDF utilizzano gli asset `public/fonts/`, `public/katex/`, `public/models/` e `public/wasm/`. L'impossibilità di caricare un asset deve essere segnalata, non nascosta.
- Esegui un esercizio noto con dati fittizi: box progressivi, tentativo, aiuto, scelta volontaria di mostrare la soluzione e PDF parziale/completo. Per la preparazione serve un servizio IA realmente configurato oppure una prova esplicitamente **simulata**.
- Controlla contrasto, focus, lettura, zoom e la cornice; la guida precisa è `ACCESSIBILITA.md`. Il codice pronto per il blog è `cornice-dinamica/embed-equazioni-dedicata.html`.
- Confronta famiglie e limitazioni con `COPERTURA-EQUAZIONI.md`. Una build riuscita non è prova di correttezza matematica universale.
- Nei campioni chiave controlla `2(3x-2x)-7+5x:10x*15x-2=0` (divisione `:` / `÷` preservata nella seconda pagina e nelle pillole blu, svolta in un solo box, pillola superiore con conto corrente in rosso e BOX 5 pulito senza riquadri ridondanti), `x+2*4*4+2*2*2=0` in tre box (`32`, `8`, `40`, istruzioni numeriche senza lettere), `1/(5-x^4)+1/(x^4-3)=2` con sostituzione `t=x^4>=0` (`t!=5,3`, soluzione `x=±sqrt(2)`), `(sqrt(x)+2)/(x^(-1)+1)=sqrt(x)` in cinque box con soluzione `x=1/4` (`t=0` escluso), il pulsante facoltativo «COMPLETA ESERCIZIO» con PDF completo e i percorsi del 4° anno/binomi complessi. Il test `scripts/test-nessun-box-senza-calcolo.ts` esamina un campione (914 percorsi / 3.537 box), non tutti i possibili esercizi.
- **Campioni del 19 dicembre.** In ogni box di un sistema la pillola bianca ha il blocco `\begin{cases}` con TUTTE le equazioni (per `x+y=5; x-y=1`: `y=5−x` / `x−(5−x)=1`, … , `x=3` / `y=5−3`); i pulsanti della seconda pagina sono sei capsule da 560 × 56 px (l'ultimo marrone `#6B2E15`) e «INSIEME DELLE SOLUZIONI» non nomina reali/complessi. Verifica: `pnpm exec tsx scripts/test-pillola-sistemi.ts` e `node scripts/test-pulsanti-seconda-pagina-ui.cjs`.
- **Campioni dopo il 30 novembre (produzione 10098).** `x/7=-1` ha UN box «Moltiplico per M»; `-3x=-4` ha il box «Isolo la x» con la regola dei segni; un sistema 2×2 e uno 3×3 si risolvono per **sostituzione** (nessuna frazione annidata: si moltiplicano i due membri per il denominatore comune); una soluzione con più di 15 box mostra l'avviso iniziale; la terza pagina mostra il totale dei box in alto; nella schermata finale e nel PDF non compaiono stelle, giudizi, scritte sui tentativi né «Risposte giuste al primo colpo»; non esistono il menù «PROPRIETÀ DELLE EQUAZIONI» né la nota sotto «INSIEME DELLE SOLUZIONI».
- **ASCOLTO.** Premi ASCOLTO nella barra: legge a blocchi nell'ordine visivo, il blocco in lettura ha contorno marrone e alone giallo (`data-lf-reading`), STOP la ferma, la barra stessa non viene letta e un cambio di pagina interrompe la lettura. `scripts/test-ascolto-lettura.ts` (portabile) e `scripts/test-ascolto-ui.cjs` (browser, sintetizzatore simulato `scripts/ascolto-motore-finto.cjs`) lo verificano; la voce vera va provata su un dispositivo.
- **Prove browser.** Le prove `scripts/test-*-ui.cjs` e `scripts/audit-tipografia-ui.cjs` usano Playwright con Chromium e, in testa a ogni file, un percorso locale di `playwright` (`require('/usr/lib/node_modules/playwright')`) da adattare. Si lanciano con `TEST_URL=http://127.0.0.1:3000/ node scripts/<prova>.cjs` dopo `corepack pnpm dev` (o con l'URL pubblicato); simulano l'IA, il microfono e la sintesi vocale.

## 5. Ricostruire la cornice

Il codice pronto per Blogger è `cornice-dinamica/embed-equazioni-dedicata.html` (SHA-256 `6bb8aea5c2721411b090dfe92d62fca95ea69a22932725327e65e51b389881e6`): punta all'app di origine, quindi non modificarlo se continui a usare quella. È **generato** da `cornice-dinamica/genera-cornice.py` dal modello verificato della Calcolatrice per proporzioni (`cornice-dinamica/embed-proporzioni-dedicata.html`, che non va modificato né pubblicato). Per una nuova istanza rigenera con il nuovo URL, il titolo e una famiglia font dedicata (mai `OpenDyslexic` generico):

```sh
python3 cornice-dinamica/genera-cornice.py \
  --url "https://<nuovo-dominio>/" --titolo "<TITOLO DELLA CORNICE>" \
  --famiglia-font "<FamigliaFontDedicata>" --font-source cdn \
  --force --out cornice-dinamica/embed-<nome>-dedicata.html
python3 cornice-dinamica/genera-cornice.py --verifica cornice-dinamica/embed-<nome>-dedicata.html \
  --url "https://<nuovo-dominio>/" --titolo "<TITOLO DELLA CORNICE>" --famiglia-font "<FamigliaFontDedicata>"
python3 cornice-dinamica/test_genera_cornice.py
```

Incolla nel blog il file generato completo. Collaudalo con `node scripts/qa-cornice.mjs --app-url <URL dell'app> --cornice <file> --font-family <famiglia>` (due istanze, 1440 e 390 px, font isolati, token distinti, microfono e altezza; lo schermo intero non esiste più dal 20 dicembre 2026) e con `scripts/test-layout-larghezze-ui.cjs` e `scripts/test-ripresa-cambio-pagina-ui.cjs`; il Codice 2 di Equazioni (`embed-equazioni-dedicata.html`) è mantenuto a mano e si verifica con `genera-cornice.py --verifica ... --senza-schermo-intero`; `scripts/test-cornice-produzione-live.cjs` confronta la cornice consegnata con l'app pubblicata. Non rimuovere token né protezioni anti-loop. Dettagli e motivi in `cornice-dinamica/README.md` e `cornice-dinamica/CORNICE-PORTABILITA-IA.md`.

`scripts/genera-cornice-font-inline.py` e `cornice-dinamica/embed-equazioni-template.html` sono **storici**: producono la vecchia cornice e il `--check` del primo segnala giustamente che la cornice corrente non corrisponde al vecchio modello. Non usarli per il blog.

## 6. Stato reale dei servizi

Le credenziali e l'accesso a servizi esterni non sono trasportati automaticamente. `EASY_PEASY_API_KEY` deve essere autorizzata per il servizio usato in `src/lib/equationAI.server.ts`; controlla disponibilità e condizioni presso Easy-Peasy.AI. Autenticazione Google e storage opzionale hanno configurazioni e limiti propri. Non interpretare la disponibilità della sola pagina iniziale come prova di funzionamento dell'IA.

