# Clonare le modifiche della cornice dinamica su Equazioni ed Espressioni

> **20 dicembre 2026 — Equazioni non ha più lo schermo intero.** Su richiesta dell'utente la cornice di Equazioni (Codice 2 v5, SHA-256 `26c5f6939a5a3de07b6e2923c54cec7d9330fdee32b3e7e5e9ed0f04a4bcee50`) non ha più il pulsante SCHERMO INTERO né i messaggi `labvisivo:fullscreen`, `labvisivo:picker`, `labvisivo:gesture` e `.lf-fs-finto`; `src/lib/heightSync.ts` di Equazioni è di 98 righe e misura solo l'altezza compatta. Le righe e le sezioni di questa guida su schermo intero, selettore di file e barre di scorrimento «vere» (punto 1E) descrivono le cornici generate per le ALTRE app (Proporzioni, Espressioni) e per Equazioni sono **cronologia: non riapplicarle a Equazioni**. Novità clonabile su altre app: la **ripresa con «indietro»** (la cornice legge `performance.getEntriesByType('navigation')[0].type`; se è `back_forward` aggiunge `&ripresa=1` all'indirizzo dell'app, che con quel parametro riprende la sessione salvata con una chiave stabile in cornice; vedi `src/lib/ripresaCalcolo.ts` e `scripts/test-ripresa-cambio-pagina-ui.cjs`).

Questa guida raccoglie **tutte le ultime correzioni della cornice dinamica** già attive e verificate nella Calcolatrice metacognitiva per proporzioni (produzione **9947**), su entrambi i lati: **HTML della cornice per Blogger** e **codice lato app** (`heightSync.ts`, CSS e intestazioni microfono).

Non sostituire mai l’URL, il titolo o il numero di codice del post di Equazioni o di Espressioni con quelli di Proporzioni, e **non modificare automaticamente il blog o il DOCX generale**: genera la nuova cornice nel progetto di destinazione, collaudala in locale e consegnala all’utente.

---

## Che cosa cambia rispetto alle vecchie cornici (Codice 2 Equazioni · Codice 14 Espressioni)

| # | Modifica introdotta in Proporzioni | File coinvolti | Perché serve anche a Equazioni ed Espressioni |
|---|---|---|---|
| 1 | **Schermo intero senza area di scrittura tagliata e isolato per istanza** (`labvisivo:fullscreen`, `fsEl === cornice`) | Cornice HTML + `heightSync.ts` + `clone-widget.css` | Prima in `:fullscreen` l’iframe era bloccato a `height: 100% !important` e dentro l’app il riquadro di lavoro restava chiuso a `640 px`: la lavagna di scrittura finiva tagliata in basso con una barra interna quasi invisibile. Ora la cornice usa `flex: 1 0 auto` + `.lf-testata { position: sticky; top: 0; z-index: 20 }`, verifica `fsEl === cornice` (così una seconda cornice nella stessa pagina non viene alterata), invia `{ type: 'labvisivo:fullscreen', active, cornice: token }` e l’app applica `html.lf-fullscreen` per liberare `max-height: none; overflow: visible`. |
| 2 | **Famiglia font dedicata e isolata dal post Blogger** (`OpenDyslexic<App>Cornice`) | Cornice HTML (`@font-face` + `.lf-cornice`) | Dichiarare il nome generico `'OpenDyslexic'` in `@font-face` CORS-friendly fa applicare il font all’intero post di Blogger, rendendolo sproporzionato rispetto agli altri articoli. Con un nome dedicato (`OpenDyslexicEquazioniCornice`, `OpenDyslexicEspressioniCornice`) il font vive **solo dentro `.lf-cornice`**. |
| 3 | **612 righe pulite senza Base64 multiriga né errori CORS** | Cornice HTML (`@font-face`) | Sulle app Cloudflare `web-app` (come Equazioni e Proporzioni) i font serviti da `/fonts/*.woff2` possono non inviare `Access-Control-Allow-Origin` verso Blogger, e i blocchi Base64 con continuazione `\` vengono danneggiati da Word/Blogger. Usando `@fontsource/opendyslexic@5` su jsDelivr con `local('OpenDyslexic')` si azzerano gli errori CORS mantenendo l’HTML corto e leggibile. |
| 4 | **Sblocco anti-loop su crescite legittime** (`congelatoFino = 0`) | Cornice HTML (`applicaAltezza`) | Manca nel vecchio Codice 14 di Espressioni: quando si aprono più box consecutivi, dopo 3 crescite il congelamento di 5 s ora invia `setTimeout(ping, 350)` e, appena l’altezza si stabilizza (`<= 2 px`), azzera subito `congelatoFino = 0` invece di restare fermo per 5 secondi. |
| 5 | **Permesso microfono e pulizia Blogger** | Cornice HTML + `_headers` / `__root.tsx` / server Node | `allow="microphone"` sull’iframe, `Permissions-Policy: microphone=*` lato app, punto e virgola corretto prima del commento in `statoT.textContent = 'App online \u2014 buon lavoro!';`, SVG a singolo `<path>` chiuso esplicitamente e area tattile pulsanti 44 px. |

Il diff esatto di riferimento (HTML + `heightSync.ts` + CSS) si trova in `KIT-IA/differenze/04-cornice-dinamica.diff`.

---

## Passo 1 · Lato app (nel repository di Equazioni o di Espressioni)

Applica questi tre interventi mirati nel checkout del target (verifica sempre i nomi reali dei file e delle classi CSS del target prima di modificare):

### 1A. Ricezione di `labvisivo:fullscreen` in `heightSync.ts`

- **Equazioni:** cerca `src/lib/heightSync.ts`
- **Espressioni:** cerca `client/src/lib/heightSync.ts`

Aggiungi il listener `fullscreenMessage` accanto al listener `ping`, con lo stesso filtro rigoroso su `event.source === window.parent` e `token`, e rimuovilo nel cleanup:

```ts
function fullscreenMessage(event: MessageEvent) {
  if (event.source !== window.parent || !event.data || event.data.type !== 'labvisivo:fullscreen') return;
  if (token && event.data.cornice !== token) return;
  html.classList.toggle('lf-fullscreen', event.data.active === true);
  schedule();
}
// in initHeightSync:
window.addEventListener('message', fullscreenMessage);
// nel return () => { ... }:
window.removeEventListener('message', fullscreenMessage);
html.classList.remove('lf-fullscreen');
```

### 1B. Regole CSS `html.lf-fullscreen`

- **Equazioni:** `src/clone-widget.css`
- **Espressioni:** `client/src/clone-widget.css` (verifica con `rg -n 'lf-embedded|max-height:640px|expr-input-frame|expr-exercise-frame'` che i contenitori a scorrimento abbiano gli stessi nomi; se una pagina usa classi diverse, aggiungi anche quelle).

```css
html.lf-fullscreen .expr-input-frame,
html.lf-fullscreen .expr-exercise-frame { height:auto; max-height:none; overflow:visible; }
html.lf-fullscreen .expr-input-page,
html.lf-fullscreen .expr-exercise-scroll { overflow:visible; overscroll-behavior-y:auto; }
```

### 1C. Intestazione `Permissions-Policy` per la dettatura vocale in iframe

- **Equazioni (TanStack Start / Cloudflare):** controlla che `public/_headers` contenga `Permissions-Policy: microphone=*` (e `src/routes/__root.tsx` se usa `headers()`).
- **Espressioni (Express / Node):** controlla nel middleware di `server/index.ts` che sia impostato `res.setHeader('Permissions-Policy', 'microphone=*')`.

---

### 1D. Selettore di file a schermo intero (messaggi `labvisivo:picker` e `labvisivo:gesture`)

Per portare la stessa correzione su un'altra app con CARICA/SCATTA UNA FOTO:

1. In `heightSync.ts` esporta `openFilePicker(input)` e `announceFilePicker(active)` (si veda `src/lib/heightSync.ts` di Equazioni): prima di `input.click()` l'app manda `labvisivo:picker {active: true}`, e `{active: false}` quando arriva `change`, `cancel`, o il fuoco torna alla pagina dopo averlo perso (guardia di 3 minuti).
2. Nello stesso file gestisci `finto` nel messaggio `labvisivo:fullscreen` (stato «a tutto schermo ma non nativo»): al primo clic/tasto (non Esc, non con il ritaglio aperto) e alla chiusura del ritaglio manda `labvisivo:gesture`; dopo un cambio di `finto` rifai la misura dell'altezza.
3. Sostituisci i `.click()` dei pulsanti foto con `openFilePicker(ref.current)`.
4. Rigenera la cornice con `genera-cornice.py` (applica da sola CSS `.lf-fs-finto`, la logica `notificaFullscreen` e i gestori dei messaggi) e verifica con `scripts/test-schermo-intero-foto-ui.cjs`: i flussi E1–E7 coprono selettore aperto, annullato, uscita al ritorno, uscita volontaria, fotocamera, pulsante e app ricaricata.

Senza il nuovo codice nel post, l'app non può impedire che il browser esca dallo schermo intero: va incollato anche il nuovo codice della cornice.

### 1E. Barre di scorrimento «vere»: la larghezza non è un segnale di cambiamento

Nei browser per computer la cornice (contenitore con `overflow: auto`) mostra una barra di scorrimento di 15 px quando l'iframe sporge e la nasconde quando rientra: la larghezza dell'iframe cambia di 15 px. Per non innescare un ciclo (misura → sporge → barra → larghezza diversa → nuova misura → …) che fa «tremolare» l'app:

1. non includere `window.innerWidth` nella firma della finestra dell'host (`hostSignature()`: `outerWidth`, `outerHeight`, `screen.height`);
2. conta una variazione di larghezza solo se è di almeno 40 px (`hostChanged()`);
3. frena i riavvii della misura (`mayRestartMeasure()`: tre subito in 8 s, poi uno ogni 3 s, blocco di 30 s dopo sei in 30 s; azzera il freno quando cambia lo stato di schermo intero);
4. prova con le barre di scorrimento vere (Playwright headless le nasconde: usa `chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] })`) e pretendi la quiete a riposo (nessun cambio dell'iframe né del contenuto per almeno 1,5 s).

## Passo 2 · Genera la nuova cornice HTML dedicata (un solo comando)

Dalla radice di questo pacchetto ZIP, usa `cornice-dinamica/genera-cornice.py` indicando l’**URL reale** e il **titolo attuale** dell’app di destinazione (se l’utente ha rinominato l’app, usa il titolo aggiornato):

### Esempio per Equazioni

```sh
python3 cornice-dinamica/genera-cornice.py \
  --url "https://widget-metacognitivo-equazioni.easy-peasy.site/" \
  --titolo "CALCOLATRICE METACOGNITIVA PER EQUAZIONI" \
  --famiglia-font "OpenDyslexicEquazioniCornice" \
  --out ../cartella-equazioni/cornice-dinamica/embed-equazioni-dedicata.html
```

### Esempio per Espressioni

```sh
python3 cornice-dinamica/genera-cornice.py \
  --url "https://espressioni-monomi-polinomi.easy-peasy.site/" \
  --titolo "WIDGET METACOGNITIVO PER IL CALCOLO DI ESPRESSIONI" \
  --famiglia-font "OpenDyslexicEspressioniCornice" \
  --out ../cartella-espressioni/cornice-dinamica/embed-espressioni-dedicata.html
```

*Nota sui font per app Node/Cloud Run (es. Espressioni):* l’opzione predefinita `--font-source cdn` funziona sempre senza errori CORS su Blogger. Se preferisci servire i WOFF2 dal dominio dell’app, verifica prima con `curl -I -H "Origin: https://example.blogspot.com" "<APP_URL>fonts/OpenDyslexic-Regular-v2.woff2"` che `Access-Control-Allow-Origin` sia presente, quindi aggiungi `--font-source app` (la famiglia resta comunque isolata: `OpenDyslexicEspressioniCornice`).

Lo script esegue automaticamente i controlli bloccanti: rifiuta `'OpenDyslexic'` generico, verifica l’assenza di residui di Proporzioni, controlla `labvisivo:fullscreen`, `fsEl === cornice`, `position: sticky`, `flex: 1 0 auto`, `congelatoFino = 0`, `allow="microphone"` e la sintassi corretta.

---

## Passo 3 · Collaudo cross-origin nel browser prima di consegnare

Avvia in locale l’app di destinazione (per esempio `http://localhost:3000/` o `http://localhost:4100/`), quindi esegui lo script riutilizzabile del kit:

```sh
node KIT-IA/qa-cornice.mjs \
  --app-url http://localhost:3000/ \
  --cornice ../cartella-target/cornice-dinamica/embed-target-dedicata.html \
  --font-family OpenDyslexicEquazioniCornice
```

Lo script monta una pagina Blogger simulata su **origine locale diversa**, inserisce **due istanze simultanee** della cornice più un paragrafo del post in `font-family: OpenDyslexic, Georgia, serif`, e verifica a `1440 px` e `390 px`:
1. isolamento del font (il testo fuori dalla cornice non usa `OpenDyslexic*Cornice`, il titolo nella cornice sì);
2. isolamento multi-istanza (token e `id` distinti, nessun incrocio di messaggi);
3. stato `App online — buon lavoro!`, `allow="microphone"` e ridimensionamento dinamico `labvisivo:height`;
4. entrata/uscita **schermo intero** (`labvisivo:fullscreen`): testata `sticky`, iframe `flex-basis: auto`, classe `html.lf-fullscreen` applicata dentro l’iframe, contenitori di lavoro sbloccati (`max-height: none; overflow: visible`) e ripristinati all’uscita;
5. zero errori console/CORS.
