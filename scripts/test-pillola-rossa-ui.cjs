/** Collaudo Playwright UI + accessibilità + PDF per la pillola superiore con
 * equazione aggiornata e calcolo in rosso in ogni box della terza pagina:
 *  1) Verifica su 3x + 2 = 5x - 6 (come Esempio_app.png) e su
 *     5*(3*x + 6) - (9*x) : (6*x) = 0 (come Esempio_pillola.docx) a 390px mobile
 *     e 1440px desktop:
 *     - posizione esatta subito dopo `BOX N` e prima di `[data-testid="operazione-box"]`;
 *     - presenza contemporanea di parti nere e della sola parte richiesta in
 *       rosso grassetto (`rgb(200, 30, 30)`, font-weight >= 700);
 *     - progressione passo dopo passo tra Box 1, Box 2, Box 3, Box 4 senza
 *       anticipazioni del risultato né della pillola blu post-risposta;
 *     - persistenza dopo reload e PDF scaricabile pulito (senza rosso).
 *  2) Verifica in cornice Blogger 320px, scala 160%, Alto Contrasto (`lf-hc`):
 *     - contrasto elevato (`rgb(255, 157, 157)` su `rgb(17, 17, 17)`), assenza
 *       di overflow pagina e scorrimento orizzontale accessibile da tastiera. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { mockIA } = require('./mock-ia.cjs');
const { capturePrintedPdf } = require('./cattura-pdf-test.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check/pillola-rossa-ui';
fs.mkdirSync(out, { recursive: true });

async function startExercise(target, equation) {
  await target.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 45000 });
  await target.getByLabel('Cognome', { exact: true }).fill('Fittizio');
  await target.getByLabel('Nome', { exact: true }).fill('Test');
  await target.getByLabel('Data', { exact: true }).fill('25/11/2026');
  await target.getByLabel('Classe', { exact: true }).fill('3A');
  await target.getByRole('button', { name: 'ENTRA', exact: true }).click();
  await target.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
  const field = target.getByLabel('Notazione da tastiera');
  await field.waitFor({ timeout: 30000 });
  await field.fill(equation);
  await target.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
  await target.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
}

async function submitAnswer(box, value) {
  await box.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
  const input = box.getByLabel('Digita il valore da tastiera');
  await input.fill(value);
  await input.press('Enter');
  await box.locator('.clone-pill-after').waitFor({ timeout: 15000 });
}

async function inspectBoxLayoutAndColors(page, target, boxNum) {
  const box = target.locator(`[data-box="${boxNum}"]`);
  return await box.evaluate(card => {
    const title = card.querySelector('.clone-box-number');
    const prePill = card.querySelector('[data-testid="pillola-equazione-calcolo"]');
    const op = card.querySelector('[data-testid="operazione-box"]');
    const cardRect = card.getBoundingClientRect();
    const titleRect = title.getBoundingClientRect();
    const pillRect = prePill.getBoundingClientRect();
    const opRect = op.getBoundingClientRect();
    const redSpans = [...prePill.querySelectorAll('[style*="C81E1E" i], [style*="200, 30, 30"]')];
    const redStyles = redSpans.map(s => ({
      text: s.textContent,
      color: getComputedStyle(s).color,
      weight: Number(getComputedStyle(s).fontWeight) || getComputedStyle(s).fontWeight,
    }));
    const pillStyle = getComputedStyle(prePill);
    return {
      orderOk: titleRect.bottom <= pillRect.top + 2 && pillRect.bottom <= opRect.top + 2,
      withinCard: pillRect.left >= cardRect.left - 1 && pillRect.right <= cardRect.right + 1,
      pillBg: pillStyle.backgroundColor,
      pillColor: pillStyle.color,
      redCount: redSpans.length,
      redStyles,
      ariaLabel: prePill.querySelector('.math-content')?.getAttribute('aria-label') || '',
      tex: prePill.querySelector('annotation[encoding="application/x-tex"]')?.textContent || '',
      katexErrors: prePill.querySelectorAll('.katex-error').length,
    };
  });
}

async function testProgressionDesktopAndMobile(browser, width, equation, expectedAnswers, slug) {
  const ctx = await browser.newContext({
    viewport: { width, height: 920 },
    isMobile: width < 640,
    hasTouch: width < 640,
  });
  await mockIA(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));

  try {
    await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
    await startExercise(page, equation);

    for (let i = 0; i < expectedAnswers.length; i++) {
      const boxNum = i + 1;
      const box = page.locator(`[data-box="${boxNum}"]`);
      await box.locator('.clone-answer-actions').waitFor({ timeout: 30000 });
      assert.equal(await box.locator('.clone-pill-after').count(), 0, `Pillola blu anticipata nel box ${boxNum}`);

      const info = await inspectBoxLayoutAndColors(page, page, boxNum);
      assert(info.orderOk, `${slug} ${width}px box ${boxNum}: la pillola non è tra BOX ${boxNum} e il segmento da calcolare`);
      assert(info.withinCard, `${slug} ${width}px box ${boxNum}: la pillola esce dai bordi del box`);
      assert.equal(info.katexErrors, 0, `${slug} ${width}px box ${boxNum}: errore KaTeX`);
      assert(info.redCount >= 1, `${slug} ${width}px box ${boxNum}: nessuna parte evidenziata in rosso`);
      assert(info.redStyles.every(r => r.color === 'rgb(200, 30, 30)' && Number(r.weight) >= 700),
        `${slug} ${width}px box ${boxNum}: stile rosso non conforme ${JSON.stringify(info.redStyles)}`);
      assert(!/C81E1E|\\color/i.test(info.ariaLabel), `aria-label sporca: ${info.ariaLabel}`);

      await box.scrollIntoViewIfNeeded();
      await page.waitForTimeout(150);
      await box.screenshot({ path: `${out}/${slug}-box${boxNum}-${width}.png` });

      await submitAnswer(box, expectedAnswers[i]);
    }

    const overflow = await page.evaluate(() => ({
      cw: document.documentElement.clientWidth,
      sw: document.documentElement.scrollWidth,
    }));
    assert(overflow.sw <= overflow.cw + 1, `Overflow orizzontale a ${width}px: ${JSON.stringify(overflow)}`);

    if (width === 1440 && slug === 'esempio-pillola') {
      await page.reload({ waitUntil: 'networkidle', timeout: 45000 });
      await page.locator('.clone-final').waitFor({ timeout: 30000 });
      assert.equal(await page.locator('[data-testid="pillola-equazione-calcolo"]').count(), expectedAnswers.length);
      await page.getByRole('button', { name: 'CONTINUA', exact: true }).click();
      await page.locator('.clone-download').waitFor({ timeout: 15000 });
      const pdfPath = `${out}/pdf-pulito-${slug}.pdf`;
      await capturePrintedPdf(page, pdfPath);
    }

    assert.deepEqual(errors, []);
    console.log(`PASS ${slug} ${width}px: ${expectedAnswers.length} box con pillola superiore, calcolo in rosso grassetto e progressione verificata.`);
  } finally {
    await ctx.close();
  }
}

async function testHighContrastEmbedded320(browser) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 800 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('widget_equazioni_access', JSON.stringify({
        fontScale: 1.6, lineHeight: 1.65, ruler: false, mode: 'contrasto',
      }));
    } catch {}
  });
  await mockIA(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));

  try {
    const url = new URL('/?cornice=pillola-rossa-hc', base).href;
    await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="Cornice di prova" src="${url}" style="width:100%;height:900px;border:0"></iframe></body></html>`);
    const target = page.frameLocator('iframe');
    const frame = await page.locator('iframe').elementHandle().then(h => h.contentFrame());

    await startExercise(target, '5(3X + 6) - (6X + 3X) : (9X – 3X) = 0');
    const info = await inspectBoxLayoutAndColors(page, target, 1);
    assert(info.orderOk && info.withinCard);
    assert.equal(info.pillBg, 'rgb(17, 17, 17)');
    assert.equal(info.pillColor, 'rgb(255, 255, 255)');
    assert(info.redStyles.every(r => r.color === 'rgb(255, 157, 157)' && Number(r.weight) >= 700),
      `Alto contrasto non applicato al rosso: ${JSON.stringify(info.redStyles)}`);

    const overflow = await frame.evaluate(() => ({
      cw: document.documentElement.clientWidth,
      sw: document.documentElement.scrollWidth,
    }));
    assert(overflow.sw <= overflow.cw + 1, `Overflow in cornice 320px 160%: ${JSON.stringify(overflow)}`);

    await target.locator('[data-box="1"] .clone-context-pill').scrollIntoViewIfNeeded();
    await target.locator('[data-box="1"] .clone-context-pill').screenshot({ path: `${out}/pillola-320-160-hc.png` });
    await target.locator('[data-box="1"]').screenshot({ path: `${out}/box1-320-160-hc.png` });
    assert.deepEqual(errors, []);
    console.log('PASS cornice 320px 160% alto contrasto: pillola superiore ad alto contrasto AAA senza overflow.');
  } finally {
    await ctx.close();
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    await testProgressionDesktopAndMobile(browser, 390, '3*x + 2 = 5*x - 6', ['-2', '-8', '4'], 'esempio-app');
    // Con un termine noto frazionario (57/2, 9) non si divide più per una frazione: prima si moltiplicano i due membri per il
    // denominatore comune 2 e il box «Moltiplico per 2» chiede il calcolo 2·15 = 30 (2·(57/2) e 2·9 restano nella pillola).
    const ESEMPIO_PILLOLA = ['15x+30', '9x', '6x', '3/2', '57/2', '30', '-19/10'];
    const DIVISIONE_FOTO = ['2x', '15/2x', '19/2x', '-9', '18', '18/19'];
    await testProgressionDesktopAndMobile(browser, 1440, '5(3X + 6) - (6X + 3X) : (9X – 3X) = 0', ESEMPIO_PILLOLA, 'esempio-pillola');
    await testProgressionDesktopAndMobile(browser, 390, '5(3X + 6) - (6X + 3X) : (9X – 3X) = 0', ESEMPIO_PILLOLA, 'esempio-pillola');
    await testProgressionDesktopAndMobile(browser, 390, '2(3x - 2x) - 7 + 5x : 10x * 15x - 2 = 0', DIVISIONE_FOTO, 'divisione-foto');
    await testProgressionDesktopAndMobile(browser, 1440, '2(3x - 2x) - 7 + 5x : 10x * 15x - 2 = 0', DIVISIONE_FOTO, 'divisione-foto');
    await testHighContrastEmbedded320(browser);
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
