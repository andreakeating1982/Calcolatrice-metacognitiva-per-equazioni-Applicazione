/* Collaudo del 18/12/2026 sull'ASCOLTO (lettura ad alta voce) della barra d'inclusione.
 *
 * Richiesta dell'utente: «l'opzione di lettura/ascolto della barra d'inclusione non funziona bene: vorrei che tale
 * strumento funzioni bene ESATTAMENTE come quello della repository Lingue-Facili-Applicazione».
 *
 * Il motore è lo stesso di Lingue Facili (lib/readAloud.ts + hooks/useAccessibleReadAloud.ts). Come nella prova della
 * repository di riferimento (ascolto-pagine.e2e.mjs) il sintetizzatore è SIMULATO con i difetti reali dei browser:
 * cancellazioni spurie, onend mancante, voce non disponibile, voci caricate in ritardo, codici lingua a tre lettere,
 * elenco voci vuoto, sintesi assente. Tutte le API dell'IA sono simulate (mock-ia.cjs): nessuna chiamata reale.
 *
 *  1) PAGINA 1: ordine di lettura, campi con il loro valore, data per esteso, sigle in parole, barra ESCLUSA, privacy
 *     chiusa non letta / aperta letta, voce italiana stabile, velocità, evidenziazione dei blocchi;
 *  2) PAGINA 2: pulsanti annunciati, campo di notazione letto IN PAROLE (mai «3x+2x-1=0»);
 *  3) PAGINA 3: titolo, equazione e pillola in parole, nessun comando LaTeX, soluzione chiusa NON rivelata, soluzione
 *     aperta letta in parole, box risolto con il risultato finale, schermata finale;
 *  4) ROBUSTEZZA: cancellazione spuria → riprova, motore senza onend → il guardiano avanza, voce non disponibile →
 *     riprova senza voce, voci in ritardo e codici a tre lettere, elenco voci vuoto, nessuna voce italiana → avviso,
 *     sintesi assente → messaggio chiaro, Stop, contenuto cambiato, cambio pagina, risposta data durante la lettura;
 *  5) EVIDENZIAZIONE: segue la lettura anche in una pagina lunga (il blocco letto è sempre in vista), contorno
 *     marrone in modo normale e giallo in alto contrasto;
 *  6) CORNICE: la lettura funziona anche con il widget dentro un iframe (come nella pagina Blogger);
 *  7) CORNICE DEDICATA: con il codice REALE della cornice, in una pagina ospite di un altro sito e con la finestra più
 *     bassa dell'iframe, il blocco letto resta sempre visibile nella finestra dell'UTENTE e la pagina ospite scorre.
 *
 * Uso: TEST_URL=https://widget-metacognitivo-equazioni.easy-peasy.site/ node scripts/test-ascolto-ui.cjs */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { mockIA } = require('./mock-ia.cjs');
const { fakeEngine, defaultVoices, LEGGI, STOP, readAll, trackMarks } = require('./ascolto-motore-finto.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const KEY = 'widget-equazioni-calcoli-v2';
const results = [];
const ok = message => { results.push(message); console.log(`OK  ${message}`); };

let browser;

async function open({ config = { voices: defaultVoices }, viewport = { width: 1280, height: 900 }, unsupported = false, reducedMotion } = {}) {
  const context = await browser.newContext({ viewport, ...(reducedMotion ? { reducedMotion } : {}) });
  if (unsupported) await context.addInitScript(() => { delete window.speechSynthesis; delete window.SpeechSynthesisUtterance; });
  else await context.addInitScript(fakeEngine, config);
  await mockIA(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  return { context, page, errors };
}
async function start(page) {
  await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
}
async function fillWelcome(page, target = page) {
  await target.getByLabel('Cognome', { exact: true }).fill('Fittizio');
  await target.getByLabel('Nome', { exact: true }).fill('Test');
  await target.getByLabel('Data', { exact: true }).fill('18/12/2026');
}
async function login(page) {
  await start(page);
  await fillWelcome(page);
  await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
}
async function build(page, equation) {
  await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
  const field = page.getByLabel('Notazione da tastiera');
  await field.waitFor({ timeout: 30000 });
  await field.fill(equation);
  await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
  await page.locator('[data-box="1"]').waitFor({ timeout: 60000 });
  await page.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
}
async function type(page, i, value) {
  const box = page.locator(`[data-box="${i}"]`);
  const open = box.getByRole('button', { name: '✎ DIGITA IL VALORE' });
  if (await open.count()) await open.click({ timeout: 30000 });
  const input = box.getByLabel('Digita il valore da tastiera');
  await input.fill(value);
  await input.press('Enter');
  await box.locator('.clone-correct-answer').waitFor({ timeout: 30000 });
  return box;
}
const expectedValues = page => page.evaluate(k => JSON.parse(sessionStorage.getItem(k)).exercise.steps.map(s => s.expected), KEY);

const texts = spoken => spoken.map(u => u.text);
/** Gli elementi devono comparire in questo ordine (ciascuno DOPO il precedente): stringa esatta o espressione. */
const order = (spoken, ...items) => {
  let last = -1;
  for (const item of items) {
    const i = spoken.findIndex((u, idx) => idx > last && (item instanceof RegExp ? item.test(u.text) : u.text === item));
    assert.ok(i > last, `ordine errato per «${item}» (dopo la posizione ${last}): ${JSON.stringify(texts(spoken))}`);
    last = i;
  }
};
/** Controlli comuni a ogni lettura completa. */
const common = async (page, spoken, label) => {
  assert.ok(spoken.length > 3, `${label}: lettura troppo corta ${JSON.stringify(texts(spoken))}`);
  assert.equal(await page.evaluate(() => window.__tts.maxActive), 1, `${label}: la coda deve essere sequenziale`);
  assert.ok(spoken.every(u => u.text.length <= 140), `${label}: segmento troppo lungo ${JSON.stringify(texts(spoken).filter(t => t.length > 140))}`);
  assert.ok(spoken.every(u => !/\p{Lu}{2,}/u.test(u.text) || /^[A-Z]{2,3}$/.test(u.text)), `${label}: parole in MAIUSCOLO lette cosi: ${JSON.stringify(texts(spoken).filter(t => /\p{Lu}{2,}/u.test(t)))}`);
  assert.ok(spoken.every(u => !/[\\{}^_]|\bfrac\b|\bsqrt\b|\bcolor\b|\bbegin\b|\bgathered\b/.test(u.text)), `${label}: comandi LaTeX pronunciati ${JSON.stringify(texts(spoken).filter(t => /[\\{}^_]|frac|sqrt|color|begin|gathered/.test(t)))}`);
  assert.ok(!spoken.some(u => /\b(font|interlinea|righello)\b/i.test(u.text)), `${label}: la barra di accessibilità non va letta`);
  assert.equal(await page.evaluate(() => document.querySelectorAll('[data-lf-reading]').length), 0, `${label}: evidenziazione rimasta dopo la lettura`);
};
const noTail = async (page, label, ms = 900) => {
  const count = await page.evaluate(() => window.__tts.spoken.length);
  await page.waitForTimeout(ms);
  assert.equal(await page.evaluate(() => window.__tts.spoken.length), count, `${label}: dopo lo stop non si parla più`);
};

(async () => {
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    /* ------------------------------------------------------------------ */
    /* 1. PRIMA PAGINA                                                     */
    /* ------------------------------------------------------------------ */
    {
      const { context, page, errors } = await open({ config: { voices: defaultVoices, delay: 40 } });
      await start(page);
      await fillWelcome(page);
      await trackMarks(page);
      const spoken = await readAll(page);
      order(spoken, /calcolatrice/, /metacognitiva/, /per equazioni/, "risolvi l'equazione passo dopo passo", 'Campo Cognome.', 'Fittizio', 'Campo Nome.', 'Test',
        'Campo Data.', '18 dicembre 2026', 'Campo Classe.', 'Vuoto.', 'Pulsante.', 'entra', 'privacy e intelligenza artificiale');
      assert.ok(spoken.every(u => u.lang === 'it-IT' && u.voice === 'Voce it-IT'), 'prima pagina: solo voce italiana stabile');
      assert.ok(spoken.every(u => Math.abs(u.rate - 0.95) < 1e-9), 'velocità italiana 0,95');
      assert.ok(!spoken.some(u => /Le foto, il dettato/.test(u.text)), 'privacy chiusa: non va letta');
      assert.ok(!spoken.some(u => /Ascolto|Leggi|Stop/.test(u.text)), 'la barra non va letta');
      await common(page, spoken, 'prima pagina');
      const marks = await page.evaluate(() => window.__marks);
      assert.ok(marks.some(m => /CALCOLATRICE/.test(m)) && marks.some(m => /^ENTRA$/.test(m)), `evidenziazione dei blocchi letti assente: ${JSON.stringify(marks)}`);
      // Privacy aperta: il testo appare nella lettura. Seconda lettura di fila: funziona come la prima.
      await page.getByText('PRIVACY E IA').click();
      const second = await readAll(page);
      assert.ok(second.some(u => /Le foto, il dettato/.test(u.text)), 'privacy aperta: testo non letto');
      assert.deepEqual(errors, []);
      await context.close();
      ok('PAGINA 1: ordine, campi con valore, data per esteso, sigle espanse, privacy chiusa/aperta, barra esclusa, voce e velocità stabili, evidenziazione, seconda lettura');
    }

    /* ------------------------------------------------------------------ */
    /* 2. SECONDA PAGINA                                                   */
    /* ------------------------------------------------------------------ */
    {
      const { context, page, errors } = await open();
      await login(page);
      await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).waitFor({ timeout: 30000 });
      let spoken = await readAll(page);
      order(spoken, 'Pulsante.', 'indietro', "scrivi qui l'equazione", /pezzo 1/, 'Pulsante.', 'trascrizione audio e con tastiera', 'Pulsante.', "conferma esercizio");
      assert.ok(spoken.some(u => u.text === 'Non disponibile.'), 'i pulsanti non disponibili sono annunciati');
      assert.ok(spoken.every(u => u.lang === 'it-IT'), 'seconda pagina tutta in italiano');
      await common(page, spoken, 'seconda pagina');
      // Campo di notazione compilato: letto IN PAROLE, mai «3x+2x-1=0».
      await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
      const field = page.getByLabel('Notazione da tastiera');
      await field.waitFor({ timeout: 30000 });
      await field.fill('3x+2x-1=0');
      spoken = await readAll(page);
      order(spoken, 'Campo Notazione da tastiera.', 'tre x più due x meno uno uguale zero');
      assert.ok(!spoken.some(u => /3x|2x|\+|=/.test(u.text)), `la notazione va letta in parole: ${JSON.stringify(texts(spoken).filter(t => /3x|2x|\+|=/.test(t)))}`);
      await common(page, spoken, 'seconda pagina con notazione');
      assert.deepEqual(errors, []);
      await context.close();
      ok('PAGINA 2: pulsanti annunciati (anche «non disponibile»), campo di notazione letto in parole, tutto in italiano');
    }

    /* ------------------------------------------------------------------ */
    /* 3. TERZA PAGINA e SCHERMATA FINALE                                  */
    /* ------------------------------------------------------------------ */
    {
      const { context, page, errors } = await open();
      await login(page);
      await build(page, '3x+2x-1=0');
      const box = page.locator('[data-box="1"]');
      let spoken = await readAll(page);
      order(spoken, 'Fittizio Test, 18 dicembre 2026', "l'equazione da risolvere", 'tre x più due x meno uno uguale zero', /preparazione/i, 'box 1',
        'tre x più due x meno uno uguale zero', 'Pulsante.', 'digita il valore', 'Pulsante.', 'mostra soluzione', 'Pulsante.', 'completa esercizio');
      assert.ok(spoken.some(u => /^parentesi tonda aperta tre x parentesi tonda chiusa più parentesi tonda aperta due x/.test(u.text)), 'operazione del box letta in parole');
      assert.ok(!spoken.some(u => /Soluzione in formato calcolatrice/.test(u.text)), 'soluzione chiusa: NON va rivelata');
      await common(page, spoken, 'terza pagina');

      // Soluzione aperta volontariamente: letta in parole, mai con cifre e simboli grezzi.
      await box.getByRole('button', { name: 'MOSTRA SOLUZIONE', exact: true }).click();
      spoken = await readAll(page);
      const at = spoken.findIndex(u => u.text === 'Soluzione in formato calcolatrice.');
      assert.ok(at >= 0, `soluzione aperta non letta: ${JSON.stringify(texts(spoken))}`);
      assert.match(spoken[at + 1].text, /cinque/, 'la soluzione è letta in parole');
      assert.ok(!/\d|[()^*]/.test(spoken[at + 1].text), `la soluzione non va letta con cifre e simboli: «${spoken[at + 1].text}»`);
      await common(page, spoken, 'soluzione aperta');
      await box.getByRole('button', { name: 'NASCONDI SOLUZIONE', exact: true }).click();
      spoken = await readAll(page);
      assert.ok(!spoken.some(u => /Soluzione in formato calcolatrice/.test(u.text)), 'soluzione nascosta di nuovo: non va letta');

      // Box risolto: pillola, risposta e risultato finale in parole.
      const ex = await expectedValues(page);
      await type(page, 1, ex[0]);
      spoken = await readAll(page);
      order(spoken, 'box 1', 'risultato finale', 'x uno uguale inizio frazione uno fratto cinque fine frazione', 'Pulsante.', 'continua');
      await common(page, spoken, 'box risolto');

      // Schermata finale.
      await page.getByRole('button', { name: 'CONTINUA', exact: true }).click();
      await page.locator('.clone-download').waitFor({ timeout: 30000 });
      spoken = await readAll(page);
      order(spoken, 'hai terminato!', 'Pulsante.', 'scarica pi di effe');
      assert.ok(spoken.some(u => u.text === 'rivedi i passaggi'), 'RIVEDI I PASSAGGI letto');
      await common(page, spoken, 'schermata finale');
      assert.deepEqual(errors, []);
      await context.close();
      ok('PAGINA 3: formule in parole senza LaTeX, soluzione chiusa non rivelata / aperta letta in parole, box risolto, risultato finale, schermata finale («pi di effe»)');
    }

    /* ------------------------------------------------------------------ */
    /* 4. ROBUSTEZZA                                                       */
    /* ------------------------------------------------------------------ */
    const welcome = async config => {
      const opened = await open({ config });
      await start(opened.page);
      await fillWelcome(opened.page);
      return opened;
    };
    {
      // Cancellazione spuria subito dopo l'avvio (tipica di Chrome mobile): la lettura riparte da sola.
      const { context, page } = await welcome({ voices: defaultVoices, mode: 'cancelFirst' });
      const spoken = await readAll(page);
      assert.ok(spoken.length > 12 && spoken.some(u => u.text === 'entra'), `lettura interrotta dopo cancellazione spuria: ${JSON.stringify(texts(spoken))}`);
      assert.equal(spoken[0].text, spoken[1].text, 'il primo blocco viene ripetuto, non saltato');
      await context.close();
      ok('ROBUSTEZZA: cancellazione spuria al primo blocco → riprova e legge tutto');
    }
    {
      // Motore senza evento onend: il guardiano passa al blocco successivo.
      const { context, page } = await welcome({ voices: defaultVoices, mode: 'noEnd', delay: 5 });
      await page.getByRole('button', LEGGI).click();
      await page.waitForFunction(() => window.__tts.spoken.length >= 4, null, { timeout: 30000 });
      const spoken = await page.evaluate(() => window.__tts.spoken);
      assert.ok(new Set(texts(spoken)).size >= 4, `il guardiano non fa avanzare la lettura: ${JSON.stringify(texts(spoken))}`);
      await page.getByRole('button', STOP).click();
      await page.getByRole('button', LEGGI).waitFor({ timeout: 3000 });
      await context.close();
      ok('ROBUSTEZZA: motore senza onend → il guardiano avanza di blocco in blocco');
    }
    {
      // Voce non disponibile: riprova senza voce, decide il browser dal locale.
      const { context, page } = await welcome({ voices: defaultVoices, mode: 'voiceUnavailable' });
      const spoken = await readAll(page);
      assert.ok(spoken.some(u => u.text === 'entra') && spoken.some(u => u.voice === null && u.lang === 'it-IT'), `lettura incompleta con voce non disponibile: ${JSON.stringify(spoken.slice(0, 6))}`);
      await context.close();
      ok('ROBUSTEZZA: voce non disponibile → riprova con il solo locale e prosegue');
    }
    {
      // Voci che arrivano in ritardo (voiceschanged) e codici a tre lettere (Android/Samsung).
      const { context, page } = await welcome({ voices: [] });
      await page.evaluate(() => window.__ttsSetVoices([{ lang: 'ita-ITA', name: 'Samsung ita', localService: true }, { lang: 'eng-USA', name: 'Samsung eng', localService: true }]));
      const spoken = await readAll(page);
      assert.ok(spoken.length > 12 && spoken.every(u => u.voice === 'Samsung ita'), `voce italiana da codice a tre lettere: ${JSON.stringify([...new Set(spoken.map(u => u.voice))])}`);
      await context.close();
      ok('ROBUSTEZZA: voci caricate in ritardo e codici lingua a tre lettere riconosciuti');
    }
    {
      // Nessuna voce elencata: si legge comunque con il locale (decide il browser).
      const { context, page } = await welcome({ voices: [] });
      const spoken = await readAll(page);
      assert.ok(spoken.length > 12 && spoken.every(u => u.voice === null && u.lang === 'it-IT'), 'senza elenco voci: solo locale it-IT');
      await context.close();
      ok('ROBUSTEZZA: elenco voci vuoto → legge con il locale italiano');
    }
    {
      // Il dispositivo non ha la voce italiana: avviso chiaro e lettura comunque.
      const { context, page } = await welcome({ voices: [{ lang: 'en-GB', name: 'Voce en-GB', localService: true }] });
      const spoken = await readAll(page);
      assert.ok(spoken.some(u => u.text === 'entra'), 'lettura completa con la voce predefinita');
      await page.getByText(/non ha una voce per la lingua italiana/).waitFor({ timeout: 5000 });
      await context.close();
      ok('ROBUSTEZZA: nessuna voce italiana → avviso chiaro e lettura con la voce predefinita');
    }
    {
      // Browser senza sintesi vocale: messaggio chiaro invece del silenzio.
      const { context, page } = await open({ unsupported: true });
      await start(page);
      await page.getByRole('button', LEGGI).click();
      await page.getByText(/non è disponibile su questo browser/).waitFor({ timeout: 5000 });
      await context.close();
      ok('ROBUSTEZZA: sintesi vocale assente → messaggio chiaro');
    }
    {
      // Stop a metà: annulla, toglie l'evidenziazione e non parla più. Poi: contenuto cambiato.
      const { context, page } = await welcome({ voices: defaultVoices, delay: 500 });
      await page.getByRole('button', LEGGI).click();
      await page.getByRole('button', STOP).waitFor();
      await page.waitForSelector('[data-lf-reading="true"]');
      const before = await page.evaluate(() => window.__tts.cancels);
      await page.getByRole('button', STOP).click();
      assert.ok((await page.evaluate(() => window.__tts.cancels)) > before, 'Stop deve annullare la lettura');
      await page.getByRole('button', LEGGI).waitFor();
      assert.equal(await page.evaluate(() => document.querySelectorAll('[data-lf-reading]').length), 0, 'evidenziazione tolta');
      await noTail(page, 'Stop');
      await page.getByRole('button', LEGGI).click();
      await page.getByRole('button', STOP).waitFor();
      await page.evaluate(() => window.dispatchEvent(new Event('ascolto:contenuto-cambiato')));
      await page.getByRole('button', LEGGI).waitFor({ timeout: 3000 });
      await noTail(page, 'contenuto cambiato');
      await context.close();
      ok('ROBUSTEZZA: Stop e «contenuto cambiato» fermano subito voce ed evidenziazione');
    }
    {
      // Cambio pagina durante la lettura: non si continua a leggere la pagina precedente.
      const { context, page } = await welcome({ voices: defaultVoices, delay: 400 });
      await page.getByRole('button', LEGGI).click();
      await page.getByRole('button', STOP).waitFor();
      await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
      await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).waitFor({ timeout: 30000 });
      await page.getByRole('button', LEGGI).waitFor({ timeout: 3000 });
      await noTail(page, 'cambio pagina');
      await context.close();
      ok('ROBUSTEZZA: il cambio di pagina ferma la lettura');
    }
    {
      // Risposta data durante la lettura: il contenuto cambia e la lettura del vecchio contenuto si ferma.
      const { context, page } = await open({ config: { voices: defaultVoices, delay: 400 } });
      await login(page);
      await build(page, '3x+2x-1=0');
      const ex = await expectedValues(page);
      await page.getByRole('button', LEGGI).click();
      await page.getByRole('button', STOP).waitFor();
      await type(page, 1, ex[0]);
      await page.getByRole('button', LEGGI).waitFor({ timeout: 4000 });
      await noTail(page, 'risposta durante la lettura');
      await context.close();
      ok('ROBUSTEZZA: una risposta data durante la lettura ferma la lettura del vecchio contenuto');
    }

    /* ------------------------------------------------------------------ */
    /* 5. EVIDENZIAZIONE in una pagina lunga e in alto contrasto            */
    /* ------------------------------------------------------------------ */
    {
      const { context, page, errors } = await open({ config: { voices: defaultVoices, delay: 350 }, viewport: { width: 390, height: 700 }, reducedMotion: 'reduce' });
      await login(page);
      await build(page, 'x^2-5*x+6=0');
      await page.locator('[data-box="1"]').getByRole('button', { name: /COMPLETA ESERCIZIO/ }).click();
      await page.getByRole('heading', { name: 'HAI TERMINATO!' }).waitFor({ timeout: 30000 });
      await page.getByRole('button', { name: /RIVEDI I PASSAGGI/ }).click();
      await page.locator('[data-box="1"] .clone-correct-answer').waitFor({ timeout: 30000 });
      await page.evaluate(() => {
        window.__follow = [];
        new MutationObserver(list => {
          for (const m of list) {
            const el = m.target;
            if (el.getAttribute('data-lf-reading') !== 'true') continue;
            setTimeout(() => {
              if (el.getAttribute('data-lf-reading') !== 'true') return;
              const r = el.getBoundingClientRect();
              window.__follow.push({ text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40), top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height), vh: window.innerHeight });
            }, 250);
          }
        }).observe(document.body, { attributes: true, attributeFilter: ['data-lf-reading'], subtree: true });
      });
      await page.getByRole('button', LEGGI).click();
      await page.getByRole('button', STOP).waitFor();
      await page.getByRole('button', LEGGI).waitFor({ state: 'visible', timeout: 120000 });
      await page.waitForTimeout(400);
      const follow = await page.evaluate(() => window.__follow);
      const checkable = follow.filter(f => f.height <= f.vh - 120);
      const visible = checkable.filter(f => f.top >= 0 && f.bottom <= f.vh);
      assert.ok(checkable.length >= 25, `troppi pochi blocchi misurabili: ${checkable.length}`);
      assert.ok(visible.length >= checkable.length * 0.95, `il blocco letto non è sempre in vista (${visible.length}/${checkable.length}): ${JSON.stringify(checkable.filter(f => !(f.top >= 0 && f.bottom <= f.vh)).slice(0, 6))}`);
      const scrolled = await page.evaluate(() => Math.max(window.scrollY, ...Array.from(document.querySelectorAll('*')).map(e => e.scrollTop || 0)));
      assert.ok(scrolled > 200, `la pagina non è scorsa durante la lettura (scrollTop massimo ${scrolled}): la prova non è significativa`);
      assert.deepEqual(errors, []);
      await context.close();
      ok(`EVIDENZIAZIONE: in una pagina lunga il blocco letto resta in vista (${visible.length}/${checkable.length} blocchi, la pagina scorre da sola)`);
    }
    {
      // Contorno marrone in modo normale, giallo in alto contrasto.
      const { context, page } = await welcome({ voices: defaultVoices, delay: 250 });
      const probe = () => page.evaluate(() => new Promise(resolve => {
        const find = () => document.querySelector('[data-lf-reading="true"]');
        const tick = () => { const el = find(); if (el) { const s = getComputedStyle(el); resolve({ outline: s.outlineColor, width: s.outlineWidth }); } else setTimeout(tick, 20); };
        tick();
      }));
      await page.getByRole('button', LEGGI).click();
      const normal = await probe();
      await page.getByRole('button', STOP).click();
      assert.equal(normal.outline, 'rgb(139, 58, 26)', `contorno marrone in modo normale: ${JSON.stringify(normal)}`);
      assert.equal(normal.width, '3px');
      await page.getByRole('button', { name: 'Cambia la modalità di lettura' }).click();
      await page.getByRole('button', LEGGI).click();
      const contrast = await probe();
      await page.getByRole('button', STOP).click();
      assert.equal(contrast.outline, 'rgb(255, 235, 59)', `contorno giallo in alto contrasto: ${JSON.stringify(contrast)}`);
      await context.close();
      ok('EVIDENZIAZIONE: contorno marrone da 3 px in modo normale, giallo in alto contrasto');
    }

    /* ------------------------------------------------------------------ */
    /* 6. CORNICE (iframe, come nella pagina Blogger)                       */
    /* ------------------------------------------------------------------ */
    {
      const { context, page, errors } = await open({ viewport: { width: 900, height: 900 } });
      const frameUrl = new URL('/?cornice=prova-ascolto', base).href;
      await page.setContent(`<html><body style="margin:0"><iframe title="Cornice di prova" src="${frameUrl}" style="width:100%;height:880px;border:0" allow="microphone"></iframe></body></html>`);
      let frame;
      await page.waitForFunction(() => document.querySelector('iframe'));
      for (let i = 0; i < 60 && !frame; i++) { frame = page.frames().find(f => f.url().includes('cornice=prova-ascolto')); if (!frame) await page.waitForTimeout(250); }
      assert.ok(frame, 'iframe non trovato');
      await frame.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
      await fillWelcome(page, frame);
      await frame.evaluate(() => { window.__tts.spoken = []; });
      await frame.getByRole('button', LEGGI).click();
      await frame.getByRole('button', LEGGI).waitFor({ state: 'visible', timeout: 60000 });
      const spoken = await frame.evaluate(() => window.__tts.spoken);
      order(spoken, 'Campo Cognome.', 'Fittizio', 'Pulsante.', 'entra');
      assert.equal(await frame.evaluate(() => window.__tts.maxActive), 1);
      assert.equal(await frame.evaluate(() => document.querySelectorAll('[data-lf-reading]').length), 0, 'evidenziazione rimasta');
      assert.deepEqual(errors, []);
      await context.close();
      ok('CORNICE: la lettura funziona anche con il widget dentro un iframe');
    }

    /* ------------------------------------------------------------------ */
    /* 7. CORNICE DEDICATA reale, pagina ospite di un altro sito           */
    /* ------------------------------------------------------------------ */
    {
      const fragment = fs.readFileSync(path.join(__dirname, '..', 'cornice-dinamica', 'embed-equazioni-dedicata.html'), 'utf8');
      const marker = "var APP_URL = 'https://widget-metacognitivo-equazioni.easy-peasy.site/';";
      assert.ok(fragment.includes(marker), 'codice della cornice: riga APP_URL non trovata');
      const appUrl = new URL('/', base).href;
      const filler = n => `<div style="height:${n}px;background:#fafafa">${'<p>Testo del post di Blogger.</p>'.repeat(Math.max(1, Math.floor(n / 40)))}</div>`;
      const html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Post di prova</title></head><body style="margin:0;font-family:sans-serif">${filler(300)}${fragment.replace(marker, `var APP_URL = '${appUrl}';`)}${filler(1500)}</body></html>`;
      const server = http.createServer((request, response) => { response.setHeader('content-type', 'text/html; charset=utf-8'); response.end(html); });
      await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
      try {
        // La pagina ospite sta su «localhost», l'app su un altro host: due siti diversi, come Blogger e easy-peasy.site.
        const hostUrl = `http://localhost:${server.address().port}/`;
        const { context, page, errors } = await open({ config: { voices: defaultVoices, delay: 300 }, viewport: { width: 1100, height: 520 }, reducedMotion: 'reduce' });
        await page.goto(hostUrl, { waitUntil: 'load' });
        let frame;
        for (let i = 0; i < 80 && !frame; i++) { frame = page.frames().find(f => f.url().startsWith(appUrl)); if (!frame) await page.waitForTimeout(250); }
        assert.ok(frame, 'iframe della cornice non trovato');
        await frame.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
        await fillWelcome(page, frame);
        await frame.getByRole('button', { name: 'ENTRA', exact: true }).click();
        await frame.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
        await frame.getByLabel('Notazione da tastiera').fill('x^2-5*x+6=0');
        await frame.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
        await frame.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
        await frame.locator('[data-box="1"]').getByRole('button', { name: /COMPLETA ESERCIZIO/ }).click();
        await frame.getByRole('heading', { name: 'HAI TERMINATO!' }).waitFor({ timeout: 30000 });
        await frame.getByRole('button', { name: /RIVEDI I PASSAGGI/ }).click();
        await frame.locator('[data-box="1"] .clone-correct-answer').waitFor({ timeout: 30000 });
        await page.waitForTimeout(1500);
        await page.evaluate(() => document.querySelector('iframe').scrollIntoView({ block: 'start' }));
        await page.waitForTimeout(500);
        const frameHeight = await page.evaluate(() => Math.round(document.querySelector('iframe').getBoundingClientRect().height));
        assert.ok(frameHeight > 540, `la prova vale solo se l'iframe è più alto della finestra (520): ${frameHeight}`);
        await frame.evaluate(() => { window.__tts.spoken = []; });
        await frame.getByRole('button', LEGGI).click();
        const samples = [];
        const scrolls = [];
        const t0 = Date.now();
        while (Date.now() - t0 < 120000) {
          if (await frame.getByRole('button', LEGGI).isVisible()) break;
          const mark = await frame.evaluate(() => { const el = document.querySelector('[data-lf-reading="true"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
          if (mark) {
            const host = await page.evaluate(() => ({ top: document.querySelector('iframe').getBoundingClientRect().top, vh: window.innerHeight, scrollY: window.scrollY }));
            samples.push(host.top + mark.top >= 0 && host.top + mark.bottom <= host.vh);
            scrolls.push(host.scrollY);
          }
          await page.waitForTimeout(120);
        }
        const visible = samples.filter(Boolean).length;
        assert.ok(samples.length >= 40, `troppi pochi campioni: ${samples.length}`);
        assert.ok(visible >= samples.length * 0.98, `il blocco letto non è sempre visibile nella finestra dell'utente (${visible}/${samples.length})`);
        assert.ok(Math.max(...scrolls) - Math.min(...scrolls) > 100, `la pagina ospite non è scorsa durante la lettura: ${Math.min(...scrolls)}–${Math.max(...scrolls)}`);
        assert.deepEqual(errors, []);
        await context.close();
        ok(`CORNICE DEDICATA: con la finestra più bassa dell'iframe il blocco letto è sempre visibile all'utente (${visible}/${samples.length} campioni) e la pagina ospite scorre da sola`);
      } finally { server.close(); }
    }

    console.log(`\nASCOLTO: ${results.length} gruppi di verifiche superati.`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
