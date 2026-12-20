/** Collaudo browser e PDF per i nuovi percorsi del 4° anno di liceo scientifico
 * e per i binomi complessi di grado superiore al secondo:
 * 1) x^3 + 8 = 0 in modalità COMPLESSI (ℂ) a 390px mobile e 1440px desktop + PDF;
 * 2) sqrt(3)*sin(x) + cos(x) = 1 in modalità REALI (ℝ) a 390px mobile, 1440px
 *    desktop + PDF e 320px cornice 160% ad alto contrasto;
 * 3) log2(x) + log4(x) = 3 in modalità REALI (ℝ) a 390px mobile. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { mockIA } = require('./mock-ia.cjs');
const { capturePrintedPdf } = require('./cattura-pdf-test.cjs');
const { checkPdfMargins } = require('./check-pdf-margins.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check/quarto-anno-ui';
const key = 'widget-equazioni-calcoli-v2';
fs.mkdirSync(out, { recursive: true });

async function runCase(browser, { slug, equation, domain = 'real', width = 390, scale = 1, embedded = false, contrast = false, renderPdfPng = false }) {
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
  const tag = `${slug}-${width}-${Math.round(scale * 100)}${embedded ? '-cornice' : ''}${contrast ? '-contrasto' : ''}`;
  let target = page, frame = page;
  try {
    if (embedded) {
      const url = new URL(`/?cornice=${slug}-test`, base).href;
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

    if (domain === 'complex') {
      await target.getByTestId('select-insieme-soluzioni').selectOption('complex');
    }
    await target.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
    const field = target.getByLabel('Notazione da tastiera');
    await field.waitFor();
    await field.fill(equation);
    await target.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();

    await target.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
    await page.screenshot({ path: `${out}/inizio-${tag}.png`, fullPage: false });

    // Verifica su mobile (390px) che i 4 pulsanti del box abbiano uguale ampiezza
    if (width === 390 && !embedded) {
      const widths = await frame.evaluate(() => {
        const box1 = document.querySelector('[data-box="1"]');
        const btns = [...box1.querySelectorAll('.clone-answer-actions button')];
        return btns.map(b => ({ txt: b.textContent.trim(), w: Math.round(b.getBoundingClientRect().width) }));
      });
      assert.equal(widths.length, 5, `Attesi i 5 pulsanti nel box 1: ${JSON.stringify(widths)}`);
      const w0 = widths[0].w;
      for (const item of widths) {
        assert(Math.abs(item.w - w0) <= 2, `Ampiezze diverse su mobile 390px: ${JSON.stringify(widths)}`);
      }
    }

    const sessionKey = embedded ? `${key}:cornice` : key;
    const state = await frame.evaluate(k => JSON.parse(sessionStorage.getItem(k)), sessionKey);
    assert(state.exercise.steps.length >= 1, `Nessuno step generato per ${equation}`);

    for (let i = 0; i < state.exercise.steps.length; i++) {
      const card = target.locator(`[data-box="${i + 1}"]`);
      await card.locator('.clone-answer-actions').waitFor({ timeout: 30000 });
      const selectorToCheck = '.clone-step-guidance, .clone-step-operation, .clone-pill-after, .clone-guidance-item .clone-formula-scroll';
      const clippedBefore = await frame.evaluate(({ boxIdx, sel }) => {
        const root = document.querySelector(`[data-box="${boxIdx}"]`);
        if (!root) return [];
        const rootRect = root.getBoundingClientRect();
        return [...root.querySelectorAll(sel)].flatMap(el => {
          const r = el.getBoundingClientRect();
          return r.left < rootRect.left - 2 || r.right > rootRect.right + 2
            ? [`left=${Math.round(r.left)}..${Math.round(r.right)} vs card=${Math.round(rootRect.left)}..${Math.round(rootRect.right)}`]
            : [];
        });
      }, { boxIdx: i + 1, sel: selectorToCheck });
      assert.deepEqual(clippedBefore, [], `Formula fuori dal card nel BOX ${i + 1} (${tag}): ${clippedBefore.join('; ')}`);

      await card.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
      const input = card.getByLabel('Digita il valore da tastiera');
      let typed = state.exercise.steps[i].expected;
      if (typed === '(1)+(sqrt(3))*i') typed = '1+(3)^(1/2)*i';
      if (typed === '(1)-(sqrt(3))*i') typed = '1-(3)^(1/2)*i';
      await input.fill(typed);
      await input.press('Enter');
      await card.locator('.clone-pill-after').waitFor({ timeout: 30000 });

      const clippedAfter = await frame.evaluate(({ boxIdx, sel }) => {
        const root = document.querySelector(`[data-box="${boxIdx}"]`);
        if (!root) return [];
        const rootRect = root.getBoundingClientRect();
        return [...root.querySelectorAll(sel)].flatMap(el => {
          const r = el.getBoundingClientRect();
          return r.left < rootRect.left - 2 || r.right > rootRect.right + 2
            ? [`left=${Math.round(r.left)}..${Math.round(r.right)} vs card=${Math.round(rootRect.left)}..${Math.round(rootRect.right)}`]
            : [];
        });
      }, { boxIdx: i + 1, sel: selectorToCheck });
      assert.deepEqual(clippedAfter, [], `Pillola fuori dal card nel BOX ${i + 1} (${tag}): ${clippedAfter.join('; ')}`);
    }

    await target.locator('.clone-final').waitFor({ timeout: 60000 });
    assert.equal(await target.locator('.katex-error').count(), 0, `Errori KaTeX in ${tag}`);

    const extent = await frame.evaluate(() => ({
      client: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
    }));
    assert(extent.scroll <= extent.client + 1, `Overflow orizzontale in ${tag}: ${JSON.stringify(extent)}`);

    const finalBox = target.locator('.clone-final');
    await finalBox.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}/finale-${tag}.png`, fullPage: false });

    const pills = await target.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
    assert.equal(pills.length, state.exercise.steps.length);

    await target.getByRole('button', { name: 'CONTINUA', exact: true }).click();
    const pdfFile = `${out}/svolgimento-${tag}.pdf`;
    await capturePrintedPdf(page, pdfFile, frame, pills);
    checkPdfMargins(pdfFile);
    if (renderPdfPng) {
      execFileSync('pdftoppm', ['-png', '-r', '150', pdfFile, `${out}/pdf-${slug}`]);
    }

    assert.deepEqual(errors, [], `Errori JS in ${tag}`);
    console.log(`PASS UI+PDF ${tag}: ${state.exercise.steps.length} box risolti, 0 overflow, 0 errori KaTeX/JS, PDF verificato.`);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    await runCase(browser, { slug: 'binomio-cubo', equation: 'x^3+8=0', domain: 'complex', width: 390 });
    await runCase(browser, { slug: 'binomio-cubo', equation: 'x^3+8=0', domain: 'complex', width: 1440, renderPdfPng: true });
    await runCase(browser, { slug: 'goniom-lineare', equation: 'sqrt(3)*sin(x)+cos(x)=1', domain: 'real', width: 390 });
    await runCase(browser, { slug: 'goniom-lineare', equation: 'sqrt(3)*sin(x)+cos(x)=1', domain: 'real', width: 1440, renderPdfPng: true });
    await runCase(browser, { slug: 'goniom-lineare', equation: 'sqrt(3)*sin(x)+cos(x)=1', domain: 'real', width: 320, scale: 1.6, embedded: true, contrast: true });
    await runCase(browser, { slug: 'log-cambio-base', equation: 'log2(x)+log4(x)=3', domain: 'real', width: 390 });
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err.stack || err);
  process.exitCode = 1;
});
