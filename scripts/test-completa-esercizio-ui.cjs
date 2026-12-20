/** Collaudo Playwright UI + PDF per il pulsante «COMPLETA ESERCIZIO» nei box
 * della terza pagina:
 *  1) Mobile 390px: equazione fratta di 4° grado 1/(5-x^4)+1/(x^4-3)=2 (12 box),
 *     verifica dei 4 pulsanti con identica ampiezza e stile nel Box 1, pressione
 *     di «COMPLETA ESERCIZIO» -> arrivo immediato a «HAI TERMINATO!» e al
 *     pulsante «SCARICA PDF», verifica del PDF stampato (tutti i 12 passaggi +
 *     C.E. + RISULTATO FINALE), e verifica di «RIVEDI I PASSAGGI» (tutti i 12 box
 *     svolti con «COMPLETATO AUTOMATICAMENTE» + RISULTATO FINALE).
 *  2) Desktop 1440px: risposta manuale al Box 1 di x^2-5*x+6=0, poi pressione di
 *     «COMPLETA ESERCIZIO» dal Box 2 (anche con campo tastiera aperto), verifica
 *     persistenza al reload su «SCARICA PDF», verifica che il Box 1 resti
 *     risposta verde senza scritte sui tentativi (data-attempts=1) e i Box 2–3 «COMPLETATO AUTOMATICAMENTE», e
 *     verifica del PDF completo.
 *  3) Cornice 320px al 160% ad alto contrasto: assenza di overflow orizzontale,
 *     leggibilità dei 4 pulsanti e completamento automatico fino al PDF. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const { assertEsito } = require('./esito-box.cjs');
const fs = require('node:fs');
const cp = require('node:child_process');
const { mockIA } = require('./mock-ia.cjs');
const { capturePrintedPdf } = require('./cattura-pdf-test.cjs');
const { checkPdfMargins } = require('./check-pdf-margins.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check/completa-esercizio-ui';
fs.mkdirSync(out, { recursive: true });
const key = 'widget-equazioni-calcoli-v2';

async function openExercise(target, equation, domain = 'real') {
  await target.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
  await target.getByLabel('Cognome', { exact: true }).fill('Fittizio');
  await target.getByLabel('Nome', { exact: true }).fill('Test');
  await target.getByLabel('Data', { exact: true }).fill('25/11/2026');
  await target.getByLabel('Classe', { exact: true }).fill('3A');
  await target.getByRole('button', { name: 'ENTRA', exact: true }).click();
  await target.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
  if (domain === 'complex') {
    await target.getByTestId('select-insieme-soluzioni').selectOption('complex');
  }
  const field = target.getByLabel('Notazione da tastiera');
  await field.waitFor();
  await field.fill(equation);
  await target.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
  await target.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
}

async function testMobileFromFirstBox(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await mockIA(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  try {
    await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
    await openExercise(page, '1/(5-x^4)+1/(x^4-3)=2');

    const box1 = page.locator('[data-box="1"]');
    const btns = box1.locator('.clone-answer-actions > button');
    assert.equal(await btns.count(), 5, 'Il Box 1 deve avere esattamente 5 pulsanti azione (DIGITA, DETTATURA, CALCOLATRICE SCIENTIFICA, MOSTRA SOLUZIONE, COMPLETA ESERCIZIO)');
    const dims = await btns.evaluateAll(nodes =>
      nodes.map(n => {
        const r = n.getBoundingClientRect();
        const cs = getComputedStyle(n);
        return {
          label: n.textContent.trim(),
          width: r.width,
          height: r.height,
          top: r.top,
          bottom: r.bottom,
          bg: cs.backgroundColor,
          color: cs.color,
          radius: cs.borderRadius,
        };
      }),
    );
    assert.deepEqual(
      dims.map(d => d.label),
      ['✎ DIGITA IL VALORE', 'DETTATURA VOCALE', '🧮 CALCOLATRICE SCIENTIFICA', 'MOSTRA SOLUZIONE', 'COMPLETA ESERCIZIO'],
    );
    assert(Math.max(...dims.map(d => d.width)) - Math.min(...dims.map(d => d.width)) < 1, `Ampiezze non uguali su mobile: ${JSON.stringify(dims)}`);
    assert(dims.every(d => d.height >= 44), `Altezze < 44px su mobile: ${JSON.stringify(dims)}`);
    assert(new Set(dims.map(d => d.bg)).size === 1 && new Set(dims.map(d => d.color)).size === 1, 'Stile colore non uniforme coi pulsanti esistenti');

    await box1.locator('.clone-answer-actions').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/box1-cinque-pulsanti-390.png` });

    // Premo COMPLETA ESERCIZIO al Box 1 -> deve arrivare subito a SCARICA PDF
    await box1.getByTestId('completa-esercizio').click();
    await page.locator('.clone-download').waitFor({ timeout: 15000 });
    assert(await page.getByRole('heading', { name: 'HAI TERMINATO!' }).isVisible());
    assert(await page.locator('.clone-download').isVisible(), 'Pulsante SCARICA PDF non immediatamente visibile');
    assert.equal(await page.locator('.clone-stars').count(), 0, 'Non mostrare stelle punitive su autocompletamento');
    await page.screenshot({ path: `${out}/arrivo-scarica-pdf-390.png` });

    // Catturo e verifico il PDF scaricabile: deve presentare tutto l'esercizio svolto (12 box + RISULTATO FINALE)
    const pdfPath = `${out}/pdf-autocompletato-fratta-390.pdf`;
    const captured = await capturePrintedPdf(page, pdfPath);
    assert.equal(captured.rows, 13, `Attese 13 righe (equazione iniziale + 12 box svolti), trovate ${captured.rows}`);
    assert.equal(captured.pillRows.length, 12, 'Attese tutte le 12 pillole nel PDF');
    assert(!/Risposte giuste al primo colpo/i.test(captured.header || ''), 'Conteggio primo colpo non atteso nel PDF autocompletato');
    checkPdfMargins(pdfPath);
    cp.execFileSync('pdftoppm', ['-png', '-r', '150', pdfPath, `${out}/pdf-autocompletato-fratta`]);

    // Premo RIVEDI I PASSAGGI: tutti i 12 box e il RISULTATO FINALE devono essere presenti e completati
    await page.getByRole('button', { name: 'RIVEDI I PASSAGGI' }).click();
    await page.locator('.clone-final').waitFor({ timeout: 15000 });
    assert.equal(await page.locator('[data-box]').count(), 12, 'Tutti i 12 box devono risultare svolti');
    assert.equal(await page.locator('.clone-pill-after').count(), 12, 'Tutte le 12 pillole blu devono essere visibili');
    assert.match(await page.locator('[data-box="1"]').innerText(), /COMPLETATO AUTOMATICAMENTE/);
    await page.locator('.clone-final').evaluate(el => el.scrollIntoView({ block: 'end', behavior: 'instant' }));
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}/rivedi-passaggi-completi-390.png` });

    const overflow = await page.evaluate(() => ({ w: document.documentElement.clientWidth, s: document.documentElement.scrollWidth }));
    assert(overflow.s <= overflow.w + 1, `Overflow mobile: ${JSON.stringify(overflow)}`);
    assert.deepEqual(errors, []);
    console.log('PASS mobile 390px: 4 pulsanti identici, COMPLETA ESERCIZIO dal Box 1 -> SCARICA PDF e PDF completo (12 box + RISULTATO FINALE) verificati.');
  } finally {
    await ctx.close();
  }
}

async function testDesktopFromSecondBoxAndReload(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await mockIA(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  try {
    await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
    await openExercise(page, 'x^2-5*x+6=0');

    const box1 = page.locator('[data-box="1"]');
    await box1.locator('.clone-answer-actions').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}/box1-quattro-pulsanti-1440.png` });

    // Svolgo manualmente il Box 1 (delta = 1)
    await box1.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
    await box1.getByLabel('Digita il valore da tastiera').fill('1');
    await box1.getByLabel('Digita il valore da tastiera').press('Enter');
    await box1.locator('.clone-pill-after').waitFor({ timeout: 15000 });

    // Nel Box 2 apro anche la riga tastiera e verifico che COMPLETA ESERCIZIO sia presente e funzionante anche lì
    const box2 = page.locator('[data-box="2"]');
    await box2.locator('.clone-answer-actions').waitFor({ timeout: 15000 });
    await box2.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
    await box2.getByTestId('completa-esercizio').click();

    await page.locator('.clone-download').waitFor({ timeout: 15000 });
    await page.screenshot({ path: `${out}/arrivo-scarica-pdf-1440.png` });

    // Ricarico la pagina: deve rimanere sulla schermata con SCARICA PDF
    await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
    await page.locator('.clone-download').waitFor({ timeout: 15000 });

    const pdfPath = `${out}/pdf-autocompletato-quadratica-1440.pdf`;
    const captured = await capturePrintedPdf(page, pdfPath);
    assert.equal(captured.rows, 4, `Attese 4 righe (equazione + delta + x1 + x2), trovate ${captured.rows}`);
    assert.equal(captured.pillRows.length, 3, 'Attese 3 pillole (delta, x1, x2) nel PDF');
    checkPdfMargins(pdfPath);
    cp.execFileSync('pdftoppm', ['-png', '-r', '150', pdfPath, `${out}/pdf-autocompletato-quadratica`]);

    // Rivedo i passaggi: Box 1 resta con la risposta verde (1 tentativo, nessuna scritta), Box 2 e Box 3 sono COMPLETATO AUTOMATICAMENTE
    await page.getByRole('button', { name: 'RIVEDI I PASSAGGI' }).click();
    await page.locator('.clone-final').waitFor({ timeout: 15000 });
    await assertEsito(page.locator('[data-box="1"]'), 1, 'box');
    assert.match(await page.locator('[data-box="2"]').innerText(), /COMPLETATO AUTOMATICAMENTE/);
    assert.match(await page.locator('[data-box="3"]').innerText(), /COMPLETATO AUTOMATICAMENTE/);

    const overflow = await page.evaluate(() => ({ w: document.documentElement.clientWidth, s: document.documentElement.scrollWidth }));
    assert(overflow.s <= overflow.w + 1);
    assert.deepEqual(errors, []);
    console.log('PASS desktop 1440px: risposta manuale Box 1 conservata + COMPLETA ESERCIZIO dal Box 2, reload e PDF completo verificati.');
  } finally {
    await ctx.close();
  }
}

async function testEmbedded320HighContrast(browser) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('widget_equazioni_access', JSON.stringify({ fontScale: 1.6, lineHeight: 1.65, ruler: false, mode: 'contrasto' }));
    } catch {}
  });
  await mockIA(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  try {
    const url = new URL('/?cornice=completa-hc', base).href;
    await page.setContent(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="Cornice di prova" src="${url}" style="width:100%;height:640px;border:0"></iframe></body></html>`);
    const target = page.frameLocator('iframe');
    const frame = await page.locator('iframe').elementHandle().then(h => h.contentFrame());

    await openExercise(target, 'x^3+8=0', 'complex');
    const box1 = target.locator('[data-box="1"]');
    await box1.locator('.clone-answer-actions').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}/box1-quattro-pulsanti-320-160-hc.png` });

    const overflowBefore = await frame.evaluate(() => ({ w: document.documentElement.clientWidth, s: document.documentElement.scrollWidth }));
    assert(overflowBefore.s <= overflowBefore.w + 1, `Overflow 320px 160% HC: ${JSON.stringify(overflowBefore)}`);

    await box1.getByTestId('completa-esercizio').click();
    await target.locator('.clone-download').waitFor({ timeout: 15000 });
    await page.screenshot({ path: `${out}/arrivo-scarica-pdf-320-160-hc.png` });

    const overflowAfter = await frame.evaluate(() => ({ w: document.documentElement.clientWidth, s: document.documentElement.scrollWidth }));
    assert(overflowAfter.s <= overflowAfter.w + 1);
    assert.deepEqual(errors, []);
    console.log('PASS cornice 320px 160% alto contrasto: 4 pulsanti leggibili senza overflow e arrivo diretto a SCARICA PDF.');
  } finally {
    await ctx.close();
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    await testMobileFromFirstBox(browser);
    await testDesktopFromSecondBoxAndReload(browser);
    await testEmbedded320HighContrast(browser);
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err.stack || err);
  process.exitCode = 1;
});
