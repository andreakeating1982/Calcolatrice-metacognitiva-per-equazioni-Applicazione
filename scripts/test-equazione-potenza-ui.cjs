/* Collaudo end-to-end Playwright UI + PDF per l'equazione della foto:
 *   1/(5-x^4) + 1/(x^4-3) = 2  ->  t = x^4 >= 0 -> t = 4 -> x = ±sqrt(2)
 * e per una variante con radice quarta irriducibile:
 *   (x^4+2)/(x^4-5) = 3  ->  x = ±root4(17/2)
 * Verifica a 390px (telefono), 1440px (desktop + render PDF PNG) e 320px 160%
 * in cornice ad alto contrasto:
 * - nessun errore sulle radici di indice 4;
 * - tutti i box svolti con input da tastiera (incluse forme studente (2)^(1/2),
 *   -(2)^(1/2), (17/2)^(1/4));
 * - zero overflow orizzontale, zero errori KaTeX/JS;
 * - PDF stampabile fedele alle pillole blu (con Sostituzione, C.E., formule
 *   numeriche complete di Δ e t₁, passo intermedio x² = √4 = 2 e soluzioni)
 *   e margini A4 verificati. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { mockIA } = require('./mock-ia.cjs');
const { capturePrintedPdf } = require('./cattura-pdf-test.cjs');
const { checkPdfMargins } = require('./check-pdf-margins.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check/potenza-foto-ui';
const key = 'widget-equazioni-calcoli-v2';
fs.mkdirSync(out, { recursive: true });

async function runPhotoCase(browser, { width, scale = 1, embedded = false, contrast = false }) {
  const context = await browser.newContext({
    viewport: { width, height: width < 600 ? 844 : 900 },
    isMobile: width < 600,
    hasTouch: width < 600,
    acceptDownloads: true,
  });
  if (scale !== 1 || contrast) {
    await context.addInitScript(settings => {
      try {
        localStorage.setItem(
          'widget_equazioni_access',
          JSON.stringify({ fontScale: settings.scale, lineHeight: 1.65, ruler: false, mode: settings.contrast ? 'contrasto' : 'normale' }),
        );
      } catch {}
    }, { scale, contrast });
  }
  await mockIA(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));
  const name = `${width}-${Math.round(scale * 100)}${embedded ? '-cornice' : ''}${contrast ? '-contrasto' : ''}`;
  let target = page, frame = page;
  try {
    if (embedded) {
      const url = new URL('/?cornice=potenza-foto-test', base).href;
      await page.setContent(
        `<html lang="it"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="App di prova" src="${url}" style="width:100%;height:900px;border:0" allow="microphone"></iframe></body></html>`,
      );
      target = page.frameLocator('iframe');
      frame = await page.locator('iframe').elementHandle().then(h => h.contentFrame());
    } else {
      await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
    }
    await target.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
    await target.getByLabel('Cognome', { exact: true }).fill('Prova');
    await target.getByLabel('Nome', { exact: true }).fill('F.');
    await target.getByRole('button', { name: 'ENTRA', exact: true }).click();
    await target.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
    const field = target.getByLabel('Notazione da tastiera');
    await field.waitFor();
    await field.fill('1/(5-x^4)+1/(x^4-3)=2');
    await target.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();

    await target.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
    await page.screenshot({ path: `${out}/inizio-${name}.png`, fullPage: false });
    if (!embedded && width === 390) {
      await page.setViewportSize({ width, height: 1500 });
      await target.locator('[data-box="1"]').screenshot({ path: `${out}/box1-intero-390.png` });
      await page.setViewportSize({ width, height: 844 });
    }

    const sessionKey = embedded ? `${key}:cornice` : key;
    const state = await frame.evaluate(k => JSON.parse(sessionStorage.getItem(k)), sessionKey);
    assert.equal(state.exercise.steps.length, 12, `Attesi 12 box per la foto dopo l'accorpamento in ${name}`);
    assert.deepEqual(state.exercise.answers, ['sqrt(2)', '-sqrt(2)'], `Soluzioni attese ±sqrt(2) in ${name}`);

    for (let i = 0; i < state.exercise.steps.length; i++) {
      const card = target.locator(`[data-box="${i + 1}"]`);
      await card.locator('.clone-answer-actions').waitFor({ timeout: 30000 });
      const selectorToCheck = '.clone-step-guidance, .clone-step-operation, .clone-pill-after, .clone-guidance-item .clone-formula-scroll';
      const clippedBefore = await frame.evaluate(({ boxIdx, sel }) => {
        const root = document.querySelector(`[data-box="${boxIdx}"]`);
        if (!root) return [];
        const rootRect = root.getBoundingClientRect();
        return [...root.querySelectorAll(sel)].flatMap((el) => {
          const r = el.getBoundingClientRect();
          return (r.left < rootRect.left - 2 || r.right > rootRect.right + 2)
            ? [`left=${Math.round(r.left)}..${Math.round(r.right)} vs card=${Math.round(rootRect.left)}..${Math.round(rootRect.right)}`]
            : [];
        });
      }, { boxIdx: i + 1, sel: selectorToCheck });
      assert.deepEqual(clippedBefore, [], `Formula fuori dal card nel BOX ${i + 1} (${name}): ${clippedBefore.join('; ')}`);

      await card.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
      const input = card.getByLabel('Digita il valore da tastiera');
      const expected = state.exercise.steps[i].expected;
      const studentTyped = expected === 'sqrt(2)' ? '(2)^(1/2)' : expected === '-sqrt(2)' ? '-(2)^(1/2)' : expected;
      await input.fill(studentTyped);
      await input.press('Enter');
      await card.locator('.clone-pill-after').waitFor({ timeout: 30000 });

      const clippedAfter = await frame.evaluate(({ boxIdx, sel }) => {
        const root = document.querySelector(`[data-box="${boxIdx}"]`);
        if (!root) return [];
        const rootRect = root.getBoundingClientRect();
        return [...root.querySelectorAll(sel)].flatMap((el) => {
          const r = el.getBoundingClientRect();
          return (r.left < rootRect.left - 2 || r.right > rootRect.right + 2)
            ? [`left=${Math.round(r.left)}..${Math.round(r.right)} vs card=${Math.round(rootRect.left)}..${Math.round(rootRect.right)}`]
            : [];
        });
      }, { boxIdx: i + 1, sel: selectorToCheck });
      assert.deepEqual(clippedAfter, [], `Pillola fuori dal card nel BOX ${i + 1} (${name}): ${clippedAfter.join('; ')}`);
    }

    await target.locator('.clone-final').waitFor({ timeout: 60000 });
    const katexErrors = await target.locator('.katex-error').count();
    assert.equal(katexErrors, 0, `Trovati errori KaTeX in ${name}`);

    const extent = await frame.evaluate(() => ({
      client: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
    }));
    assert(extent.scroll <= extent.client + 1, `Overflow orizzontale in ${name}: ${JSON.stringify(extent)}`);

    const finalBox = target.locator('.clone-final');
    await finalBox.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}/finale-${name}.png`, fullPage: false });

    const pills = await target.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
    assert.equal(pills.length, state.exercise.steps.length);
    assert(pills[0].includes('t=x^{4}\\ge0') && pills[0].includes('t\\ne 5'));
    const deltaIndex=state.exercise.steps.findIndex(s=>/Calcolo il delta$/i.test(s.title));
    const t1Index=state.exercise.steps.findIndex(s=>/Calcolo t₁$/i.test(s.title));
    const backIndex=state.exercise.steps.findIndex(s=>/Ritorno alla x · Calcolo x²/i.test(s.title));
    assert(deltaIndex>=0&&pills[deltaIndex].includes('\\Delta=')&&pills[deltaIndex].includes('=0'));
    assert(t1Index>deltaIndex&&pills[t1Index].includes('t_{1}=\\dfrac{')&&pills[t1Index].includes('=4'));
    assert(backIndex>t1Index&&pills[backIndex].includes('x^{2}=\\sqrt{4}=2'));

    await target.getByRole('button', { name: 'CONTINUA', exact: true }).click();
    const pdfFile = `${out}/svolgimento-potenza-${name}.pdf`;
    await capturePrintedPdf(page, pdfFile, frame, pills);
    checkPdfMargins(pdfFile);
    if (width === 1440) {
      for (const old of fs.readdirSync(out).filter(f => f.startsWith('pdf-pagina-'))) {
        fs.rmSync(`${out}/${old}`, { force: true });
      }
      execFileSync('pdftoppm', ['-png', '-r', '150', pdfFile, `${out}/pdf-pagina`]);
    }

    assert.deepEqual(errors, [], `Errori JS in ${name}`);
    console.log(`PASS UI+PDF ${name}: ${state.exercise.steps.length} box risolti (x = ±sqrt(2)), 0 overflow, 0 errori KaTeX/JS, PDF verificato.`);
  } finally {
    await context.close();
  }
}

async function runFourthRootCase(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await mockIA(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));
  try {
    await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
    await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
    await page.getByLabel('Cognome', { exact: true }).fill('Prova');
    await page.getByLabel('Nome', { exact: true }).fill('F.');
    await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
    await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
    const field = page.getByLabel('Notazione da tastiera');
    await field.waitFor();
    await field.fill('(x^4+2)/(x^4-5)=3');
    await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
    await page.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });

    const state = await page.evaluate(k => JSON.parse(sessionStorage.getItem(k)), key);
    assert.deepEqual(state.exercise.answers, ['root4(17/2)', '-root4(17/2)']);

    for (let i = 0; i < state.exercise.steps.length; i++) {
      const card = page.locator(`[data-box="${i + 1}"]`);
      await card.locator('.clone-answer-actions').waitFor({ timeout: 30000 });
      if (i === state.exercise.steps.length - 1) {
        // Verifica anche MOSTRA SOLUZIONE volontario/reversibile per radice quarta:
        // mostra sia KaTeX sia tastiera -(17/2)^(1/4), poi lo studente digita e conferma.
        await card.getByRole('button', { name: /MOSTRA SOLUZIONE/i }).click();
        await card.locator('.clone-solution').waitFor({ timeout: 15000 });
        const solText = await card.locator('.clone-solution').innerText();
        assert(solText.includes('-(17/2)^(1/4)'), `Notazione da tastiera attesa in MOSTRA SOLUZIONE: ${solText}`);
        await card.screenshot({ path: `${out}/radice-quarta-soluzione-390.png` });
        await card.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
        const input = card.getByLabel('Digita il valore da tastiera');
        await input.fill('-(17/2)^(1/4)');
        await input.press('Enter');
        await card.locator('.clone-pill-after').waitFor({ timeout: 30000 });
      } else {
        await card.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
        const input = card.getByLabel('Digita il valore da tastiera');
        const expected = state.exercise.steps[i].expected;
        const typed = expected === 'root4(17/2)' ? '(17/2)^(1/4)' : expected;
        await input.fill(typed);
        await input.press('Enter');
        await card.locator('.clone-pill-after').waitFor({ timeout: 30000 });
      }
    }
    await page.locator('.clone-final').waitFor({ timeout: 60000 });
    const finalBox = page.locator('.clone-final');
    await finalBox.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}/finale-radice-quarta-390.png` });
    assert.deepEqual(errors, [], 'Errori JS nel caso con radice quarta');
    console.log('PASS UI radice quarta 390px: (x^4+2)/(x^4-5)=3 -> ±root4(17/2) con input tastiera e MOSTRA SOLUZIONE verificati.');
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    await runPhotoCase(browser, { width: 390 });
    await runPhotoCase(browser, { width: 1440 });
    await runPhotoCase(browser, { width: 320, scale: 1.6, embedded: true, contrast: true });
    await runFourthRootCase(browser);
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err.stack || err);
  process.exitCode = 1;
});
