/* Collaudo del 18/12/2026 sulla SCHERMATA FINALE («HAI TERMINATO!») e sul PDF.
 *
 * Richiesta dell'utente: «togliere anche "Risposte giuste al primo colpo" e le stelle dalla schermata finale e dal PDF,
 * visto che i tentativi non servono più».
 *
 *  1) la schermata finale NON mostra più stelle, giudizi (ECCELLENTE!, OTTIMO LAVORO!, BENE!, CONTINUA A ESERCITARTI!)
 *     né «Risposte giuste al primo colpo: N su M» — né con tutte le risposte giuste al primo colpo, né dopo un errore,
 *     né con la soluzione consultata, né con COMPLETA ESERCIZIO (di questo resta solo la sua frase già esistente);
 *  2) restano il titolo (con il focus), SCARICA PDF, INVIA IL PDF PER EMAIL e RIVEDI I PASSAGGI, tutti dentro la scheda
 *     e senza sbordare, a 320 px con testo al 160%, 390 px, 766 px e 1440 px;
 *  3) il titolo e SCARICA PDF restano distanziati (non attaccati);
 *  4) il PDF VERO generato dal browser (lo stesso che parte per email) è letto con pdftotext: niente «primo colpo»,
 *     niente «N su M», niente stelle; restano i dati dello studente e il RISULTATO FINALE;
 *  5) il PDF stampabile (SCARICA PDF) ha un'intestazione con i dati dello studente e senza conteggi.
 *
 * Il numero di tentativi resta soltanto come dato interno (data-attempts): non è più mostrato da nessuna parte. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { mockIA } = require('./mock-ia.cjs');
const { capturePrintedPdf } = require('./cattura-pdf-test.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check/esito-finale-test';
const KEY = 'widget-equazioni-calcoli-v2';
fs.mkdirSync(out, { recursive: true });

const FORBIDDEN_CARD = /primo colpo|risposte giuste|stell|ECCELLENTE|OTTIMO LAVORO|\bBENE!|CONTINUA A ESERCITARTI|\b\d+\s+su\s+\d+\b|tentativ/i;
const FORBIDDEN_PDF = /primo colpo|risposte giuste|stell|\b\d+\s+su\s+\d+\b|tentativ/i;
const WIDTHS = [
  { name: '320-font160', width: 320, height: 844, mobile: true, bigFont: true },
  { name: '390', width: 390, height: 844, mobile: true },
  { name: '766', width: 766, height: 1000 },
  { name: '1440', width: 1440, height: 900 },
];
const VARIANTS = ['giusto', 'errore', 'soluzione', 'automatico'];

async function login(page, { bigFont = false } = {}) {
  await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
  if (bigFont) for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Aumenta la dimensione del testo' }).click();
  await page.getByLabel('Cognome', { exact: true }).fill('Fittizio');
  await page.getByLabel('Nome', { exact: true }).fill('Test');
  await page.getByLabel('Data', { exact: true }).fill('18/12/2026');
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
async function type(page, i, value, expectOk = true) {
  const box = page.locator(`[data-box="${i}"]`);
  const open = box.getByRole('button', { name: '✎ DIGITA IL VALORE' });
  if (await open.count()) await open.click({ timeout: 30000 });
  const input = box.getByLabel('Digita il valore da tastiera');
  await input.fill(value);
  await input.press('Enter');
  if (expectOk) await box.locator('.clone-correct-answer').waitFor({ timeout: 30000 });
  return box;
}
const expectedValues = page => page.evaluate(k => JSON.parse(sessionStorage.getItem(k)).exercise.steps.map(s => s.expected), KEY);

/** Porta la pagina alla schermata finale nel modo richiesto. */
async function reachFinal(page, variant, opts = {}) {
  await login(page, opts);
  if (variant === 'automatico') {
    await build(page, 'x^2-5*x+6=0');
    await page.locator('[data-box="1"]').getByRole('button', { name: /COMPLETA ESERCIZIO/ }).click();
    await page.getByRole('heading', { name: 'HAI TERMINATO!' }).waitFor({ timeout: 30000 });
    return;
  }
  await build(page, '3x+2x-1=0');
  const ex = await expectedValues(page);
  if (variant === 'errore') {
    await type(page, 1, '9x', false);
    await page.locator('[data-box="1"]').getByRole('status').filter({ hasText: /non torna ancora/i }).waitFor({ timeout: 15000 });
  }
  if (variant === 'soluzione') {
    await page.locator('[data-box="1"]').getByRole('button', { name: 'MOSTRA SOLUZIONE', exact: true }).click();
  }
  const box = await type(page, 1, ex[0]);
  const answer = box.locator('.clone-correct-answer');
  assert.equal(await answer.getAttribute('data-attempts'), variant === 'errore' ? '2' : '1', `${variant}: il dato interno dei tentativi resta registrato`);
  if (variant === 'soluzione') {
    assert.equal(await answer.getAttribute('data-revealed'), '1', 'soluzione consultata non registrata');
    assert.match(await box.locator('.clone-answer-result').innerText(), /^SOLUZIONE CONSULTATA$/, 'resta la scritta SOLUZIONE CONSULTATA');
  }
  await page.getByRole('button', { name: 'CONTINUA', exact: true }).click();
  await page.locator('.clone-download').waitFor({ timeout: 30000 });
}

/** Controlli sulla scheda finale. */
async function checkCard(page, label, { auto = false } = {}) {
  const card = page.locator('.clone-feedback-card');
  await card.waitFor({ timeout: 30000 });
  assert.equal(await card.getByRole('heading', { name: 'HAI TERMINATO!' }).count(), 1, `${label}: manca il titolo HAI TERMINATO!`);
  await page.waitForFunction(() => document.activeElement?.id === 'titolo-esito-finale', null, { timeout: 8000 })
    .catch(() => { throw new Error(`${label}: il focus deve andare al titolo della schermata finale`); });

  /* 1) nessuna stella, nessun giudizio, nessun conteggio */
  const text = (await card.innerText()).replace(/\s+/g, ' ').trim();
  assert.doesNotMatch(text, FORBIDDEN_CARD, `${label}: la schermata finale non deve più giudicare i tentativi: «${text.slice(0, 240)}»`);
  assert.equal(await page.locator('.clone-stars').count(), 0, `${label}: stelle ancora presenti`);
  assert.equal(await card.locator('svg.lucide-star').count(), 0, `${label}: icona stella ancora presente`);
  assert.equal(await page.locator('[aria-label*="stell" i], [role="img"][aria-label*="su 5" i]').count(), 0, `${label}: resta un'etichetta per le stelle`);
  if (auto) assert.match(text, /Esercizio completato automaticamente: tutto lo svolgimento è pronto nel PDF\./i, `${label}: resta la frase dell'autocompletamento «${text.slice(0, 200)}»`); // innerText rende il maiuscolo imposto dal CSS

  /* 2) restano i comandi, tutti visibili e dentro la scheda */
  for (const name of ['SCARICA PDF', 'RIVEDI I PASSAGGI']) {
    const b = card.getByRole('button', { name });
    assert.equal(await b.count(), 1, `${label}: manca il pulsante ${name}`);
    assert(await b.isVisible(), `${label}: il pulsante ${name} non è visibile`);
  }
  const send = page.getByTestId('direct-send-btn');
  assert.match(await send.innerText(), /INVIA IL PDF PER EMAIL/, `${label}: manca INVIA IL PDF PER EMAIL`);
  assert(await send.isVisible(), `${label}: INVIA IL PDF PER EMAIL non è visibile`);

  /* 3) geometria: ordine verticale, spazio tra titolo e pulsante, niente sbordi */
  const geo = await card.evaluate(c => {
    const r = e => e.getBoundingClientRect();
    const q = s => c.querySelector(s);
    const party = q('.clone-party'), h1 = q('h1'), down = q('.clone-download'), mail = q('[data-testid="direct-send-btn"]'), review = q('.clone-review');
    const cr = r(c);
    return {
      cardLeft: cr.left, cardRight: cr.right, scrollW: c.scrollWidth, clientW: c.clientWidth,
      partyBottom: party ? r(party).bottom : null, h1Top: r(h1).top, h1Bottom: r(h1).bottom, downTop: r(down).top, downBottom: r(down).bottom,
      mailTop: r(mail).top, reviewTop: r(review).top,
      boxes: [h1, down, mail, review].map(e => ({ left: r(e).left, right: r(e).right })),
    };
  });
  assert(geo.partyBottom !== null && geo.partyBottom <= geo.h1Top + 1, `${label}: l'icona sta sopra il titolo ${JSON.stringify(geo)}`);
  assert(geo.h1Bottom <= geo.downTop + 1 && geo.downBottom <= geo.mailTop + 1 && geo.mailTop <= geo.reviewTop, `${label}: ordine verticale titolo → SCARICA PDF → email → RIVEDI ${JSON.stringify(geo)}`);
  const gap = geo.downTop - geo.h1Bottom;
  assert(gap >= 20, `${label}: titolo e SCARICA PDF troppo attaccati (${gap.toFixed(1)} px)`);
  assert(geo.scrollW <= geo.clientW + 1, `${label}: il contenuto sborda dalla scheda (${geo.scrollW} > ${geo.clientW})`);
  geo.boxes.forEach((b, i) => assert(b.left >= geo.cardLeft - 1 && b.right <= geo.cardRight + 1, `${label}: l'elemento ${i} esce dalla scheda ${JSON.stringify(b)}`));
  return { gap: Math.round(gap * 10) / 10 };
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const errors = [];
  let ok = 0;
  try {
    /* ---------- A) scheda finale: 4 larghezze × 4 casi ---------- */
    for (const w of WIDTHS) {
      const ctx = await browser.newContext({ viewport: { width: w.width, height: w.height }, isMobile: !!w.mobile, hasTouch: !!w.mobile });
      await mockIA(ctx);
      const gaps = [];
      for (const variant of VARIANTS) {
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(`${w.name}/${variant}: ${e}`));
        await reachFinal(page, variant, { bigFont: !!w.bigFont });
        const label = `${w.name}/${variant}`;
        const { gap } = await checkCard(page, label, { auto: variant === 'automatico' });
        gaps.push(`${variant}:${gap}px`);
        await page.locator('.clone-feedback-card').screenshot({ path: path.join(out, `scheda-${w.name}-${variant}.png`) });
        /* dopo «RIVEDI I PASSAGGI» si torna all'esercizio e la scheda sparisce */
        await page.getByRole('button', { name: 'RIVEDI I PASSAGGI' }).click();
        await page.locator('.clone-feedback-card').waitFor({ state: 'detached', timeout: 15000 });
        await page.close();
        ok++;
      }
      console.log(`PASS ${w.name}: scheda finale senza stelle, giudizi né «primo colpo» (giusto, errore, soluzione consultata, completa esercizio); comandi dentro la scheda; spazio titolo→SCARICA PDF ${gaps.join(', ')}.`);
      await ctx.close();
    }

    /* ---------- B) PDF vero (quello inviato per email) letto con pdftotext ---------- */
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      await mockIA(ctx);
      const posted = [];
      await ctx.route('**/api/share-pdf', async route => {
        posted.push(JSON.parse(route.request().postData() || '{}'));
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ url: 'https://files.example.test/Equazione-Fittizio-Test.pdf' }) });
      });
      for (const variant of VARIANTS) {
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(`pdf/${variant}: ${e}`));
        await page.addInitScript(() => {
          window.__opens = [];
          const fake = () => ({ closed: false, opener: {}, location: { replace(u) { window.__opens.push({ replaced: u }); } }, close() { this.closed = true; } });
          window.open = (url, target) => { window.__opens.push({ url, target }); return url === 'about:blank' ? fake() : null; };
        });
        await reachFinal(page, variant);
        const before = posted.length;
        await page.getByTestId('direct-send-btn').click();
        await page.getByTestId('share-open-gmail').waitFor({ timeout: 60000 });
        assert.equal(posted.length, before + 1, `${variant}: il PDF non è stato preparato`);
        const bytes = Buffer.from(posted[posted.length - 1].pdfBase64, 'base64');
        assert.equal(bytes.subarray(0, 5).toString('latin1'), '%PDF-', `${variant}: non è un PDF`);
        const file = path.join(out, `pdf-${variant}.pdf`);
        fs.writeFileSync(file, bytes);
        const txt = execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' });
        assert.doesNotMatch(txt, FORBIDDEN_PDF, `${variant}: il PDF conta ancora i tentativi`);
        assert.match(txt, /Fittizio/, `${variant}: mancano i dati dello studente nel PDF`);
        assert.match(txt, /RISULTATO FINALE/, `${variant}: manca il risultato finale nel PDF`);
        assert.doesNotMatch(txt, /verifica/i, `${variant}: il PDF non deve contenere verifiche finali`);
        await page.close();
        ok++;
      }
      console.log('PASS PDF vero (email, letto con pdftotext): nessun «primo colpo», nessun «N su M», nessuna stella; restano dati dello studente e RISULTATO FINALE (giusto, errore, soluzione, completa).');
      await ctx.close();
    }

    /* ---------- C) PDF stampabile (SCARICA PDF): intestazione con i dati e senza conteggi ---------- */
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
      await mockIA(ctx);
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(`stampabile: ${e}`));
      await reachFinal(page, 'errore');
      const pdf = await capturePrintedPdf(page, path.join(out, 'stampabile-errore.pdf'));
      assert(pdf.header.includes('Fittizio') && pdf.header.includes('Test'), `Dati dello studente mancanti nell'intestazione: «${pdf.header}»`);
      assert.doesNotMatch(pdf.header, FORBIDDEN_PDF, `L'intestazione del PDF stampabile conta ancora i tentativi: «${pdf.header}»`);
      assert.equal(await page.locator('.clone-stars').count(), 0);
      ok++;
      console.log('PASS PDF stampabile (SCARICA PDF): intestazione con i dati dello studente e senza «Risposte giuste al primo colpo».');
      await ctx.close();
    }

    assert.deepEqual(errors, [], 'errori JavaScript nella pagina: ' + errors.join(' | ').slice(0, 400));
    console.log(`\nTUTTI I ${ok} PERCORSI SUPERATI`);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error('FALLITO:', e.message); process.exit(1); });
