# Cornice dinamica Blogger — Calcolatrice Metacognitiva per Equazioni

> **20 dicembre 2026 — NOVITÀ (Codice 2 v5, SHA-256 `26c5f6939a5a3de07b6e2923c54cec7d9330fdee32b3e7e5e9ed0f04a4bcee50`):** la cornice di Equazioni **non ha più il pulsante SCHERMO INTERO** (né il suo codice) e, se la pagina del blog viene riaperta con il pulsante «indietro» del browser, aggiunge `ripresa=1` all'indirizzo dell'app: l'app riprende il calcolo dal punto esatto (`src/lib/ripresaCalcolo.ts`). Non è più l'output di `genera-cornice.py` (che continua a produrre lo schermo intero per le altre app): è mantenuta a mano e si verifica con `python3 cornice-dinamica/genera-cornice.py --verifica cornice-dinamica/embed-equazioni-dedicata.html --url "https://widget-metacognitivo-equazioni.easy-peasy.site/" --senza-schermo-intero`. Le sezioni qui sotto sullo schermo intero (`labvisivo:fullscreen`, `.lf-fs-finto`, `labvisivo:picker`, `labvisivo:gesture`, barre di scorrimento «vere») sono **storiche**: non riapplicarle a Equazioni. Il blog si aggiorna solo incollando il nuovo codice nel post, dopo l'ultimo ok dell'utente.

## File

- **`embed-equazioni-dedicata.html`** — la cornice da incollare nel post Blogger
  (codice dell'app Equazioni). Generata con `genera-cornice.py` dal modello
  verificato della Calcolatrice metacognitiva per proporzioni (produzione 9947).
- `embed-proporzioni-dedicata.html` — modello donatore (NON modificare, NON
  pubblicare): serve soltanto come sorgente del generatore.
- `genera-cornice.py` — genera/verifica la cornice (solo libreria standard Python).
- `test_genera_cornice.py` — test automatici del generatore.
- `CORNICE-PORTABILITA-IA.md` — guida completa alle modifiche lato cornice e lato app.
- `embed-equazioni-template.html` — cornice legacy storica, conservata solo per i
  test di compatibilità con le cornici già pubblicate sul blog
  (`scripts/test-layout-larghezze-ui.cjs`; il collaudo dello schermo intero è stato eliminato il 20/12/2026).

## Rigenerare la cornice

```sh
python3 cornice-dinamica/genera-cornice.py \
  --url "https://widget-metacognitivo-equazioni.easy-peasy.site/" \
  --titolo "CALCOLATRICE METACOGNITIVA PER EQUAZIONI" \
  --famiglia-font "OpenDyslexicEquazioniCornice" \
  --font-source cdn \
  --force \
  --out cornice-dinamica/embed-equazioni-dedicata.html
```

I font usano `@fontsource/opendyslexic@5` su jsDelivr (CORS garantito): i WOFF2
self-hosted dell'app non inviano `Access-Control-Allow-Origin` verso Blogger.

Il generatore verifica automaticamente: famiglia font dedicata (mai
`OpenDyslexic` generico), `labvisivo:fullscreen` con `fsEl === cornice`,
testata `position: sticky`, iframe `flex: 1 0 auto`, sblocco anti-loop
(`congelatoFino = 0`), `allow="microphone"`, nessun residuo dell'app Proporzioni.

## Collaudo

```sh
# server di sviluppo dell'app in ascolto su :3000, poi:
node scripts/qa-cornice.mjs \
  --app-url http://localhost:3000/ \
  --cornice cornice-dinamica/embed-equazioni-dedicata.html \
  --font-family OpenDyslexicEquazioniCornice
```

Il QA monta due istanze simultanee su origine diversa (1440 px e 390 px) e
verifica isolamento font/post, token distinti, `allow="microphone"`,
`labvisivo:height`; dal 20/12/2026 controlla anche che la cornice di Equazioni non abbia più il pulsante dello schermo intero.

## [STORICO — SUPERATO il 20/12/2026: schermo intero eliminato] Blogger e lo schermo intero

Blogger incolla la cornice dentro il post e avvolge l'`<iframe>` in `<div style="text-align: center;">`. Per questo, a schermo intero, `flex: 1 0 auto`
non si applica all'iframe (non è più figlio diretto di `.lf-cornice`) e l'iframe resta alto quanto l'ultima altezza ricevuta dall'app (≈ 640 px): si vede
solo un pezzo della seconda pagina. **Non serve cambiare il codice incollato sul blog**: l'app (`src/lib/heightSync.ts`) misura lo spazio visibile con una
sonda `IntersectionObserver` e comunica alla cornice l'altezza giusta; all'uscita torna all'altezza compatta.

Collaudo (server di sviluppo su `:3000`; usa la cornice `embed-equazioni-dedicata.html` con il `<div>` di Blogger attorno all'iframe):

```sh
node scripts/test-layout-larghezze-ui.cjs   # 20/12/2026: pagine 2 e 3 in colonna unica <= 760 px, stesso ordine, 390-1920 px (LARGHEZZE=390,1024 per restringere); eliminato il vecchio test dello schermo intero
TEST_URL=https://widget-metacognitivo-equazioni.easy-peasy.site/ node scripts/test-layout-larghezze-ui.cjs   # sull'app pubblicata
```

## [STORICO — SUPERATO il 20/12/2026: schermo intero eliminato] Schermo intero e selettore di file (19 dicembre 2026)

Su telefono e tablet il browser chiude lo schermo intero vero quando si apre il selettore di file o la fotocamera (CARICA UNA FOTO / SCATTA UNA FOTO). La cornice generata da `genera-cornice.py` lo gestisce così:

- l'app manda `{ type: 'labvisivo:picker', active: true|false }` (funzione `openFilePicker()` di `src/lib/heightSync.ts`);
- se lo schermo intero vero finisce mentre un selettore è aperto (o appena chiuso, 6 s) o la pagina è passata in secondo piano, e l'utente NON ha premuto il pulsante, la cornice resta a tutto schermo «finto» (`.lf-cornice.lf-fs-finto`, `position: fixed`, pagina del blog bloccata) e dice all'app `{ active: true, finto: true }`;
- il primo tocco nell'app (`labvisivo:gesture`), la chiusura del ritaglio o un tocco sulla cornice (fuori dalla testata) chiede di nuovo lo schermo intero vero; il pulsante «Schermo intero» fa lo stesso; Esc o il pulsante a schermo intero vero riportano alla vista compatta;
- alla `labvisivo:ready` la cornice ricorda lo stato (vero o «finto») all'app appena pronta (app ricaricata o pulsante premuto troppo presto).

Il generatore (`genera-cornice.py`) applica queste modifiche al modello donatore con ancore esatte (una sola occorrenza) e verifica: `lf-fs-finto`, `labvisivo:picker`, `labvisivo:gesture`, JavaScript ASCII fuori dai commenti. Collaudo (42 scenari, serve il server di sviluppo su `:3000`):

```sh
node scripts/test-ripresa-cambio-pagina-ui.cjs   # 20/12/2026: ripresa del calcolo con «indietro» del blog; FRAME_FILE=<file> prova un'altra cornice (eliminato il vecchio test dello schermo intero)
python3 -m unittest cornice-dinamica/test_genera_cornice.py   # dalla cartella cornice-dinamica: python3 -m unittest test_genera_cornice
```

**Il blog usa la cornice incollata nel post:** la correzione funziona solo dopo aver incollato il nuovo codice (Codice 2 del DOCX); con la cornice vecchia l'app si comporta come prima.

### [STORICO — SUPERATO il 20/12/2026: schermo intero eliminato] Schermo intero stabile con le barre di scorrimento vere (19 dicembre 2026, deploy 10132): la cornice NON cambia

Il tremolio a schermo intero e il restringimento dopo CARICA UNA FOTO nascevano nell'app (`src/lib/heightSync.ts`): la «firma della finestra» comprendeva la larghezza dell'iframe, che cambia di
15 px quando la barra di scorrimento della cornice compare o scompare. La cornice resta quella del deploy 10123 (SHA-256 `8747d1158f4e9bb28d844c0403efd170d9b2a2df53d0216d9ebadc6abd5d8613`,
Codice 2 del DOCX): **non serve incollare di nuovo il codice nel post**. La misura sul post reale si ripete scaricando il post dal feed di Blogger e usando la cornice incollata con l'app pubblicata
(si veda `didattica-pubblicazione-blog/scripts/misura_post_reale.cjs` nelle skill).
