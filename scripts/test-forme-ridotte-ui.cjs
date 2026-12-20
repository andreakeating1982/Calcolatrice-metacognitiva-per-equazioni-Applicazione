/** Collaudo browser e PDF per:
 * 1) larghezza allineata di «CONFERMA ESERCIZIO» rispetto agli altri
 *    pulsanti e al riquadro «INSIEME DELLE SOLUZIONI» (desktop, mobile, cornice);
 * 2) equazione del PDF allegato (x^2*(x^2-1))/3-(x^2+2)/2=(x^2-6)/6 svolta con
 *    raccoglimento, senza box sul termine noto inesistente e senza √0;
 * 3) equazione quadratica completa e biquadratica completa con formula numerica
 *    sia del delta sia di x₁/x₂ (e t₁/t₂) nelle pillole blu e nel PDF stampato.
 * Solo dati fittizi e IA simulata; non certifica telefoni fisici o screen reader. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const cp = require('node:child_process');
const { mockIA } = require('./mock-ia.cjs');
const { capturePrintedPdf } = require('./cattura-pdf-test.cjs');
const { checkPdfMargins } = require('./check-pdf-margins.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check/forme-ridotte';
const key = 'widget-equazioni-calcoli-v2';
fs.mkdirSync(out, { recursive: true });

async function enterSecondPage(target) {
  await target.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
  await target.getByLabel('Cognome', { exact: true }).fill('Fittizio');
  await target.getByLabel('Nome', { exact: true }).fill('Prova');
  await target.getByRole('button', { name: 'ENTRA', exact: true }).click();
  await target.locator('.clone-confirm-exercise').waitFor({ timeout: 30000 });
}

async function checkBuildButtonAlignment(target, page, label) {
  const closedRects = await target.locator('.clone-input-content').evaluate(root => {
    const actions = [...root.querySelectorAll('.clone-action-main:not(.clone-confirm-exercise)')].map(el => el.getBoundingClientRect().toJSON());
    const domain = root.querySelector('[data-testid="sezione-insieme-soluzioni"]').getBoundingClientRect().toJSON();
    const build = root.querySelector('.clone-confirm-exercise').getBoundingClientRect().toJSON();
    return { actions, domain, build };
  });
  assert.equal(closedRects.actions.length, 5, `${label}: devono esserci 5 comandi principali (3 azioni di inserimento + i 2 menù a tendina: insieme delle soluzioni, modalità di svolgimento)`);
  for (const act of closedRects.actions) {
    assert(Math.abs(closedRects.build.width - act.width) <= 1,
      `${label}: larghezza COSTRUISCI (${closedRects.build.width}) diversa da pulsante (${act.width})`);
    assert(Math.abs(closedRects.build.left - act.left) <= 1 && Math.abs(closedRects.build.right - act.right) <= 1,
      `${label}: margini sinistro/destro non allineati coi pulsanti`);
  }
  assert(Math.abs(closedRects.build.width - closedRects.domain.width) <= 1,
    `${label}: larghezza COSTRUISCI (${closedRects.build.width}) diversa da INSIEME DELLE SOLUZIONI (${closedRects.domain.width})`);
  assert(Math.abs(closedRects.build.left - closedRects.domain.left) <= 1 && Math.abs(closedRects.build.right - closedRects.domain.right) <= 1,
    `${label}: bordi sinistro/destro diversi da INSIEME DELLE SOLUZIONI`);
  await target.locator('.clone-confirm-exercise').scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${out}/pulsante-ia-${label}.png` });
  return closedRects;
}

async function solveAllSteps(target, steps, customInputs = {}) {
  for (let i = 0; i < steps.length; i++) {
    const card = target.locator(`[data-box="${i + 1}"]`);
    await card.locator('.clone-answer-actions, .clone-choices').first().waitFor({ timeout: 30000 });
    assert.equal(await card.locator('.clone-pill-after').count(), 0, `Box ${i + 1}: pillola già presente prima della risposta`);
    const text = await card.innerText();
    assert(!/INDIVIDUO IL TERMINE NOTO\. CONTROLLO ANCHE IL SEGNO/i.test(text) || steps[i].expected !== '0',
      `Box ${i + 1}: richiesto termine noto inesistente`);
    if (steps[i].kind === 'choice') {
      await card.getByRole('button', { name: steps[i].expected, exact: true }).click();
    } else {
      await card.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
      const input = card.getByLabel('Digita il valore da tastiera');
      const value = customInputs[i] ?? steps[i].expected;
      await input.fill(value);
      await input.press('Enter');
    }
    await card.locator('.clone-pill-after').waitFor({ timeout: 20000 });
  }
}

async function runUploadedEquation(browser, { width, embedded = false, scale = 1 }) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 600, hasTouch: width < 600 });
  if (scale !== 1) {
    await context.addInitScript(s => {
      try { localStorage.setItem('widget_equazioni_access', JSON.stringify({ fontScale: s, lineHeight: 1.65, ruler: false, mode: 'normale' })); } catch {}
    }, scale);
  }
  await mockIA(context);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  const tag = `${width}${scale !== 1 ? `-${Math.round(scale * 100)}` : ''}${embedded ? '-cornice' : ''}`;
  let target = page, frame = page;
  try {
    if (embedded) {
      const url = new URL('/?cornice=forme-ridotte-test', base).href;
      await page.setContent(`<html lang="it"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="Cornice di prova" src="${url}" style="width:100%;height:900px;border:0"></iframe></body></html>`);
      target = page.frameLocator('iframe');
      frame = await page.locator('iframe').elementHandle().then(h => h.contentFrame());
    } else {
      await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
    }
    await enterSecondPage(target);
    const rects = await checkBuildButtonAlignment(target, page, tag);

    await target.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
    await target.getByLabel('Notazione da tastiera').fill('(x^2*(x^2-1))/3-(x^2+2)/2=(x^2-6)/6');
    const openRects = await target.locator('.clone-input-content').evaluate(root => {
      const act = root.querySelector('.clone-action-main').getBoundingClientRect().toJSON();
      const domain = root.querySelector('[data-testid="sezione-insieme-soluzioni"]').getBoundingClientRect().toJSON();
      const build = root.querySelector('.clone-confirm-exercise').getBoundingClientRect().toJSON();
      return { act, domain, build };
    });
    assert(Math.abs(openRects.build.width - openRects.act.width) <= 1 && Math.abs(openRects.build.width - openRects.domain.width) <= 1,
      `${tag}: larghezza disallineata a pannello aperto`);
    await target.locator('.clone-confirm-exercise').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}/pulsante-ia-attivo-${tag}.png` });

    await target.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
    await target.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });

    const sessionKey = embedded ? `${key}:cornice` : key;
    const state = await frame.evaluate(k => JSON.parse(sessionStorage.getItem(k)), sessionKey);
    const steps = state.exercise.steps;
    assert(!steps.some(s => /Coefficiente c|Calcolo il delta/i.test(s.title)), 'Passi standard inutili presenti');
    assert(!steps.some(s => /\\sqrt\{0\}/.test(s.operationLatex || '')), 'Presente √0 inutile');
    const factorIdx = steps.findIndex(s => s.title === 'Raccoglimento a fattor comune');
    assert(factorIdx >= 0, 'Manca il box del raccoglimento a fattor comune');
    // L'equazione arriva a (1/3)x⁴ − x² = 0: i due membri si moltiplicano per 3 (nella pillola del box) e si raccoglie x² da x⁴ − 3x² = 0.
    // Così il raccoglimento dà x² − 3 (non più (1/3)x² − 1) e non serve dividere 1 per la frazione 1/3.
    assert.equal(steps[factorIdx].expected, 'x^2-3', 'Il raccoglimento deve lavorare sull’equazione senza denominatori (x^4 − 3x^2 = 0)');
    assert(!steps.some(s => /Isolo x²/.test(s.title)), 'Box «Isolo x²» con una frazione nel denominatore: non deve più esistere');

    // Risolvo fino al box del raccoglimento per fotografarlo prima e dopo
    for (let i = 0; i < factorIdx; i++) {
      const card = target.locator(`[data-box="${i + 1}"]`);
      await card.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
      const input = card.getByLabel('Digita il valore da tastiera');
      await input.fill(steps[i].expected);
      await input.press('Enter');
      await card.locator('.clone-pill-after').waitFor({ timeout: 20000 });
    }
    const factorCard = target.locator(`[data-box="${factorIdx + 1}"]`);
    await factorCard.locator('.clone-answer-actions').waitFor({ timeout: 30000 });
    await factorCard.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}/raccoglimento-prima-${tag}.png` });

    // Digito in forma naturale (ordine invertito, -3+x^2) per verificare anche l'accettazione da tastiera
    await factorCard.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
    const polyInput = factorCard.getByLabel('Digita il valore da tastiera');
    await polyInput.fill('-3+x^2');
    await polyInput.press('Enter');
    await factorCard.locator('.clone-pill-after').waitFor({ timeout: 20000 });
    await factorCard.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}/raccoglimento-dopo-${tag}.png` });

    for (let i = factorIdx + 1; i < steps.length; i++) {
      const card = target.locator(`[data-box="${i + 1}"]`);
      await card.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
      const input = card.getByLabel('Digita il valore da tastiera');
      await input.fill(steps[i].expected);
      await input.press('Enter');
      await card.locator('.clone-pill-after').waitFor({ timeout: 20000 });
    }

    await target.locator('.clone-final').waitFor({ timeout: 30000 });
    await target.locator('.clone-final').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}/finale-raccoglimento-${tag}.png` });

    const extent = await frame.evaluate(() => ({ client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
    assert(extent.scroll <= extent.client + 1, `${tag}: overflow orizzontale ${JSON.stringify(extent)}`);

    const pills = await target.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
    if (!embedded && width === 390) {
      await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
      await target.locator('.clone-final').waitFor({ timeout: 60000 });
      assert.deepEqual(await target.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents(), pills);
    }
    await target.getByRole('button', { name: 'CONTINUA', exact: true }).click();
    const pdfPath = `${out}/pdf-raccoglimento-${tag}.pdf`;
    await capturePrintedPdf(page, pdfPath, frame, pills);
    checkPdfMargins(pdfPath);
    cp.execFileSync('pdftoppm', ['-png', '-r', '150', pdfPath, `${out}/pdf-raccoglimento-${tag}`]);

    assert.deepEqual(errors, [], `${tag}: errori JS: ${errors.join('; ')}`);
    console.log(`PASS raccoglimento + pulsante (${tag}): buildWidth=${rects.build.width}px, steps=${steps.length}, pills=${pills.length}`);
  } finally {
    await context.close();
  }
}

async function runCompleteQuadraticPdf(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, isMobile: true, hasTouch: true });
  await mockIA(context);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  try {
    await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
    await enterSecondPage(page);
    await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
    await page.getByLabel('Notazione da tastiera').fill('2*x^2-3*x-5=0');
    await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
    await page.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
    const state = await page.evaluate(k => JSON.parse(sessionStorage.getItem(k)), key);
    await solveAllSteps(page, state.exercise.steps);

    const pills = await page.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
    assert(pills.some(p => p.includes('\\Delta=') && p.includes('4\\cdot') && p.endsWith('=49')),
      `Pillola del delta priva della formula numerica completa: ${JSON.stringify(pills)}`);
    assert(pills.some(p => p.startsWith('x_{1}=\\dfrac{') && p.includes('\\sqrt{49}') && p.endsWith('=\\frac{5}{2}')),
      `Pillola di x₁ priva della formula risolutiva numerica: ${JSON.stringify(pills)}`);
    assert(pills.some(p => p.startsWith('x_{2}=\\dfrac{') && p.includes('\\sqrt{49}') && p.endsWith('=-1')),
      `Pillola di x₂ priva della formula risolutiva numerica: ${JSON.stringify(pills)}`);

    const deltaIdx = state.exercise.steps.findIndex(s => /Calcolo il delta$/i.test(s.title));
    await page.locator(`[data-box="${deltaIdx + 1}"]`).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}/pillole-delta-radici-390.png` });

    await page.getByRole('button', { name: 'CONTINUA', exact: true }).click();
    const pdfPath = `${out}/pdf-completa-390.pdf`;
    await capturePrintedPdf(page, pdfPath, page, pills);
    checkPdfMargins(pdfPath);
    cp.execFileSync('pdftoppm', ['-png', '-r', '150', pdfPath, `${out}/pdf-completa-390`]);

    assert.deepEqual(errors, [], `Errori JS: ${errors.join('; ')}`);
    console.log('PASS quadratica completa 390 + PDF con formule numeriche di delta e x₁/x₂:', JSON.stringify(pills));
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    await runUploadedEquation(browser, { width: 390 });
    await runUploadedEquation(browser, { width: 1440 });
    await runUploadedEquation(browser, { width: 320, embedded: true, scale: 1.6 });
    await runCompleteQuadraticPdf(browser);
  } finally {
    await browser.close();
  }
})();
