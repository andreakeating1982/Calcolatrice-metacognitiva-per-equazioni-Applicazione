/** Collaudo browser e PDF dell'equazione della foto allegata:
 *   (sqrt(x)+2)/(x^(-1)+1) = sqrt(x)  ->  x = 1/4
 * Verifica su mobile (390px), desktop (1440px) e cornice ad alto contrasto (320px, 160%):
 * - costruisce l'esercizio senza errori sulle radici;
 * - svolge tutti i 5 box graduali con soli calcoli effettivi (zero box senza calcolo);
 * - controlla assenza di overflow orizzontale, errori KaTeX o JavaScript;
 * - cattura il PDF stampabile verificando margini e corrispondenza con le pillole blu;
 * - se LIVE_OCR=1 e il ritaglio reale della foto è presente, collauda anche il flusso
 *   CARICA UNA FOTO -> CONFERMA IL RITAGLIO -> OCR IA reale -> CONFERMA ESERCIZIO. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { mockIA } = require('./mock-ia.cjs');
const { capturePrintedPdf } = require('./cattura-pdf-test.cjs');
const { checkPdfMargins } = require('./check-pdf-margins.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check/foto-radicale-ui';
const key = 'widget-equazioni-calcoli-v2';
const realCropPath = '/home/user/widget-equazioni-check/formula_foto_utente.png';
fs.mkdirSync(out, { recursive: true });

async function runGuidedCase(browser, { width, scale = 1, embedded = false, contrast = false }) {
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
      const url = new URL('/?cornice=foto-radicale-test', base).href;
      await page.setContent(
        `<html lang="it"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="App di prova" src="${url}" style="width:100%;height:900px;border:0" allow="microphone"></iframe></body></html>`,
      );
      target = page.frameLocator('iframe');
      frame = await page.locator('iframe').elementHandle().then(h => h.contentFrame());
    } else {
      await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
    }
    await target.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
    await target.getByLabel('Cognome', { exact: true }).fill('Fittizio');
    await target.getByLabel('Nome', { exact: true }).fill('Test');
    await target.getByRole('button', { name: 'ENTRA', exact: true }).click();
    await target.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
    const field = target.getByLabel('Notazione da tastiera');
    await field.waitFor();
    await field.fill('(sqrt(x)+2)/(x^(-1)+1)=sqrt(x)');
    await target.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();

    await target.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
    await page.screenshot({ path: `${out}/inizio-${name}.png`, fullPage: false });
    if (!embedded) {
      await page.setViewportSize({ width, height: 1500 });
      await target.locator('[data-box="1"]').screenshot({ path: `${out}/box1-intero-${name}.png` });
      await page.setViewportSize({ width, height: 900 });
    }

    const sessionKey = embedded ? `${key}:cornice` : key;
    const state = await frame.evaluate(k => JSON.parse(sessionStorage.getItem(k)), sessionKey);
    assert.deepEqual(state.exercise.answers, ['1/4'], `Soluzione attesa 1/4 in ${name}`);
    assert.equal(state.exercise.steps.length, 5, `Attesi 5 box di calcolo effettivo in ${name}`);
    assert.equal(state.exercise.steps[3].operationLatex, '2t-1=0', `BOX 4 deve mostrare 2t-1=0 e non 1/2 in ${name}`);

    for (let i = 0; i < state.exercise.steps.length; i++) {
      const card = target.locator(`[data-box="${i + 1}"]`);
      await card.locator('.clone-answer-actions').waitFor({ timeout: 30000 });
      const selectorToCheck = scale === 1 ? '.katex' : '.clone-step-guidance, .clone-pill-after, .formula-scroll';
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
      if (i === 3 && !embedded) {
        await page.setViewportSize({ width, height: 1500 });
        await card.screenshot({ path: `${out}/box4-t2-prima-${name}.png` });
        await page.setViewportSize({ width, height: 900 });
      }
      await card.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
      const input = card.getByLabel('Digita il valore da tastiera');
      await input.fill(state.exercise.steps[i].expected);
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
      if (i === 3 && !embedded) {
        await card.locator('.clone-pill-after').scrollIntoViewIfNeeded();
        await card.locator('.clone-pill-after').screenshot({ path: `${out}/pillola-box4-${name}.png` });
      }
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
    assert.equal(pills.length, 5);
    assert(pills[0].includes('t=\\sqrt{x}\\ge0') && pills[0].includes('t\\ne 0'));
    assert(pills[3].includes('\\dfrac{-\\left(-1\\right)}{2}=\\frac{1}{2}'), `Pillola BOX 4 priva della formula numerica completa: ${pills[3]}`);
    assert(/x=\\left\(\\d?frac\{1\}\{2\}\\right\)\^\{2\}=\\d?frac\{1\}\{4\}/.test(pills[pills.length - 1]));

    await target.getByRole('button', { name: 'CONTINUA', exact: true }).click();
    const pdfFile = `${out}/svolgimento-foto-${name}.pdf`;
    await capturePrintedPdf(page, pdfFile, frame, pills);
    checkPdfMargins(pdfFile);
    if (width === 1440) {
      fs.rmSync(`${out}/pdf-pagina-1.png`, { force: true });
      fs.rmSync(`${out}/pdf-pagina-2.png`, { force: true });
      execFileSync('pdftoppm', ['-png', '-r', '150', pdfFile, `${out}/pdf-pagina`]);
    }

    assert.deepEqual(errors, [], `Errori JS in ${name}`);
    console.log(`PASS UI+PDF ${name}: 5 box di calcolo effettivo risolti (x = 1/4), 0 overflow, 0 errori KaTeX/JS, PDF verificato.`);
  } finally {
    await context.close();
  }
}

async function runLivePhotoOcr(browser) {
  if (process.env.LIVE_OCR !== '1' || !fs.existsSync(realCropPath)) return;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));
  try {
    await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
    await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
    await page.getByLabel('Cognome', { exact: true }).fill('Fittizio');
    await page.getByLabel('Nome', { exact: true }).fill('Test');
    await page.getByRole('button', { name: 'ENTRA', exact: true }).click();

    // Carica l'immagine reale della formula ritagliata dallo screenshot dell'utente
    const fileInput = page.locator('input[type="file"]').last();
    await fileInput.setInputFiles(realCropPath);
    await page.getByRole('button', { name: /^Ritaglia$/i }).waitFor({ timeout: 30000 });
    await page.getByRole('button', { name: /^Ritaglia$/i }).click();

    // Attende che l'OCR reale popoli l'equazione senza errori
    await page.waitForFunction(() => {
      const btn = [...document.querySelectorAll('button')].find(b => /CONFERMA ESERCIZIO/i.test(b.textContent || ''));
      return btn && !btn.disabled && !/LETTURA FOTO/i.test(document.body.innerText);
    }, { timeout: 60000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${out}/live-ocr-dopo-foto.png` });

    await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
    await page.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
    const bodyText = await page.locator('body').innerText();
    assert(!/RADICI NELL.EQUAZIONE NON SONO ANCORA SUPPORTATE/i.test(bodyText), 'Comparso errore sulle radici dopo OCR reale');
    await page.screenshot({ path: `${out}/live-ocr-box1-aperto.png` });

    const state = await page.evaluate(k => JSON.parse(sessionStorage.getItem(k)), key);
    assert.deepEqual(state.exercise.answers, ['1/4'], `OCR reale ha prodotto risposte diverse da 1/4: ${JSON.stringify(state.exercise.answers)} per ${state.exercise.original}`);
    assert.deepEqual(errors, [], 'Errori JS durante OCR reale');
    console.log(`PASS LIVE OCR FOTO REALE: trascritto "${state.exercise.original}" -> soluzione certificata x = 1/4 (${state.exercise.steps.length} box).`);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    await runGuidedCase(browser, { width: 390 });
    await runGuidedCase(browser, { width: 1440 });
    await runGuidedCase(browser, { width: 320, scale: 1.6, embedded: true, contrast: true });
    await runLivePhotoOcr(browser);
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err.stack || err);
  process.exitCode = 1;
});
