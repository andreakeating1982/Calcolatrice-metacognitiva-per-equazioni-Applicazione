# RENDER — trasferimento tramite GitHub

Questa app non è un sito statico: usa un server TanStack Start, sessione tecnica, protezione delle route e servizi IA. Il pacchetto include un **Web Service Node/Nitro** (`vite.render.config.ts`, `server.render.ts`, `render.yaml`) separato dalla build Cloudflare Workers. Non pubblicare `dist` come Static Site e non eseguire il server Cloudflare su Node senza l'adattatore.

> Le istruzioni preparano il trasferimento. Nessun account Render o repository GitHub viene modificato da questo ZIP e non viene dichiarato un deploy Render già avvenuto. I dati della produzione esistente non sono nel pacchetto.

## 1. Prima di iniziare

- Crea su GitHub una repository con i **file estratti alla radice**, come descritto in `REBUILD.md`; verifica i file nascosti, gli asset e il lockfile. Per una nuova variante puoi partire da `scripts/clona-app.py` e dalla guida `docs/GUIDA-CLONAZIONE-PROBLEMI.md`: l'app clonata inizialmente risolve ancora equazioni e non include già un motore per problemi.
- Prepara un'istanza **PostgreSQL nuova e separata** per la copia: Render Postgres oppure un PostgreSQL esterno compatibile raggiungibile tramite TCP. Non usare per le prove il database collegato all'app Easy-Peasy pubblicata. La copia non trasferisce automaticamente utenti, sessioni o altri dati.
- Per eseguire foto, dettato, revisione didattica e riconoscimento IA occorre una chiave **Easy-Peasy.AI** valida e autorizzata all'API usata. Verificare disponibilità e condizioni del proprio account; la chiave non è fornita nello ZIP. Senza chiave e database, l'app carica e consente comunque il percorso deterministico locale per le equazioni digitate supportate dal motore, ma non sono disponibili trascrizione di foto, dettato, riconoscimento visivo IA e revisione IA dei suggerimenti.
- Se si devono davvero migrare dati esistenti, fermarsi: concordare separatamente backup, privacy, piano di migrazione e tempi di fermo. Questa guida prepara un database nuovo, non copia né elimina dati reali.

## 2. Crea lo schema sul database nuovo

Il repository contiene le migrazioni versionate `drizzle/0000...sql` e `0001...sql`, incluse le tabelle di autenticazione e limitazione IA. Il servizio **non** le esegue automaticamente all'avvio. Per un database nuovo e vuoto: dal computer con accesso al database e dalla radice del clone, installa le dipendenze, imposta temporaneamente `DATABASE_URL` come variabile d'ambiente e applica le migrazioni presenti:

```sh
corepack pnpm install --frozen-lockfile --prod=false
# Imposta DATABASE_URL in modo sicuro nel tuo terminale/ambiente;
# se ti colleghi da fuori Render usa l'URL esterno del database.
corepack pnpm exec drizzle-kit migrate
```

Non scrivere la password nel codice, nel comando condiviso o in uno screenshot. Su PostgreSQL remoto usa la connessione TLS richiesta dal fornitore. Verifica che siano state create le tabelle `user`, `session`, `account`, `verification`, `ai_rate_limit` e che la migrazione sia registrata. Per database esistenti: fare backup e revisione delle migrazioni prima di qualsiasi operazione; non usare comandi di reset/seed e non applicare lo schema senza autorizzazione.

## 3. Collega GitHub a Render

1. Nel pannello Render autorizza l'accesso alla repository e crea un **Web Service Node** oppure usa il Blueprint `render.yaml` dalla radice. Per una copia indipendente scegli un nome di servizio nuovo nel Blueprint, una repository e un database distinti. Scegli branch e regione coerenti con il database. Non autorizzare servizi non necessari.
2. Impostazioni equivalenti al Blueprint:
   - Build: `corepack pnpm install --frozen-lockfile --prod=false && corepack pnpm build:render`
   - Start: `node .output/server/index.mjs`
   - Health check: `/`
   - Node 22 e pnpm nella versione `packageManager`; Render fornisce `PORT`.
3. Nel pannello **Environment**, come segreti e senza prefisso `VITE_`, imposta:
   - `DATABASE_URL`: URL PostgreSQL della copia (per DB Render nella stessa regione preferire l'URL interno fornito da Render).
   - `BETTER_AUTH_SECRET`: valore casuale lungo, separato da altri progetti. Si può generare localmente con `openssl rand -base64 48`; conservarlo come segreto, non inserirlo nella repository.
   - `EASY_PEASY_API_KEY`: chiave autorizzata al servizio Easy-Peasy.AI.
   - `NODE_ENV=production`; `NODE_VERSION` è definita nel Blueprint.
4. Per il pulsante **INVIA I PDF PER EMAIL** (route `/api/share-pdf`: salva il PDF, al massimo 2 MB, e restituisce il link da inserire nel messaggio) e per l'eventuale upload generico autenticato configura uno storage S3 compatibile con lettura pubblica e **tutte** le variabili `STORAGE_*` di `.env.example`, compresi `STORAGE_KEY_PREFIX` e `STORAGE_PUBLIC_URL`. Senza storage il link pubblico non viene creato e l'app tiene soltanto il PDF locale. L'invio di una foto per la trascrizione usa invece la route IA. Google sign-in è facoltativo e richiede un OAuth correttamente configurato per il nuovo dominio; non presumere che le credenziali condivise Easy-Peasy funzionino sul dominio Render.
5. Attendi build e health check. Mantieni il deploy manuale finché non hai verificato la copia; l'eventuale CI GitHub non blocca automaticamente l'autodeploy di Render senza una specifica configurazione.

## 4. Collaudo sul nuovo dominio

1. Apri la pagina HTTPS in una scheda privata, con dati fittizi, su desktop e telefono. Verifica caricamento di font, `/models/comer/vocab.json`, modelli `.onnx`, WASM, CSS KaTeX, guida alle notazioni e `/tipologie-supportate-e-limiti.pdf` (contenuto PDF effettivo, non una pagina HTML).
2. Prova la sessione tecnica e un esercizio supportato dall'inserimento al PDF. Se la pagina appare ma «CONFERMA ESERCIZIO» segnala IA non disponibile, verifica chiave, database, schema, origin HTTPS e log server; **non** registrare o condividere i valori dei segreti.
3. Testa separatamente un input foto, dettato, lettura dei tratti, riserva ONNX locale, barra accessibilità e PDF. Usa solo esempi fittizi e controlla che il servizio esterno sia realmente configurato; un test con risposta IA simulata non certifica la chiamata reale.
4. Per Blogger prendi `cornice-dinamica/embed-equazioni-dedicata.html` (Codice 2 v5, senza schermo intero e con ripresa con «indietro») e sostituisci l'unica riga `var APP_URL = '...';` con l'indirizzo Render; verificala con `python3 cornice-dinamica/genera-cornice.py --verifica <file> --url "https://<dominio-render>/" --senza-schermo-intero` (il generatore con `--url ... --out` produce ancora la vecchia cornice con schermo intero per le altre app: non usarlo per Equazioni) e collauda due istanze, altezza e microfono con `node scripts/qa-cornice.mjs`. I font della cornice arrivano da jsDelivr (CORS garantito); `scripts/genera-cornice-font-inline.py` è storico e non produce più la cornice corrente.
5. L'ASCOLTO usa la sintesi vocale del browser (nessuna dipendenza dal server); TTS, audio, microfono e stampa dipendono anche dal browser, dalle autorizzazioni dell'utente e dall'HTTPS. Non pubblicare la copia agli studenti prima dei test e della valutazione privacy dell'istituto.

## 5. Risoluzione problemi

- **Build con moduli mancanti:** installa anche devDependencies (`--prod=false`) e usa Corepack/lockfile; non fare `npm install` alterando il lock senza motivo.
- **Errore `cloudflare:workers` su Node:** stai probabilmente usando `pnpm build` invece di `pnpm build:render`, o hai rimosso l'alias server-only; non esporre le variabili al browser come rimedio.
- **503 su autenticazione/IA:** verifica ambiente, chiave autorizzata, connessione e migrazioni del database. Non disattivare `requireUser` o il rate limit per far funzionare il test.
- **Limiti IA:** il limite distribuito usa il database. Se non è disponibile l'IA è disabilitata in modo prudente. La build Render rimuove dalle richieste l'intestazione `cf-connecting-ip`, che su Node potrebbe essere falsificata dal client: perciò la quota IP è condivisa, oltre ai limiti per sessione e globali. Con molti studenti la quota condivisa può bloccare temporaneamente richieste legittime: monitorare il traffico. Un limite per IP separato richiede la configurazione e la verifica di un proxy attendibile; non fidarsi direttamente delle intestazioni del client.
- **Il PDF per email non ha il link:** controlla le variabili `STORAGE_*` (anche `STORAGE_KEY_PREFIX` e `STORAGE_PUBLIC_URL`), la lettura pubblica del bucket e i log di `/api/share-pdf` (risponde 503 se lo storage non è configurato). Non togliere i limiti di frequenza né accettare altri tipi di file.
- **Modelli o font 404:** verifica che `public/` e i suoi file binari siano nella repository e che il servizio li distribuisca; controlla anche dimensioni e checksum del pacchetto.
- **Cambiamenti di segreti:** aggiornare l'ambiente di Render e riavviare/redeployare seguendo il pannello; non committare `.env`.

Riferimento tecnico: [TanStack Start — Hosting](https://tanstack.com/start/latest/docs/framework/react/guide/hosting) e [Nitro — TanStack Start](https://nitro.build/examples/vite-ssr-tss-react). Il comportamento di Render e dei fornitori può cambiare: controllare anche le rispettive istruzioni correnti.

