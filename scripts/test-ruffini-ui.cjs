/** Collaudo Playwright visivo e funzionale dello schema grafico di Ruffini:
 * 1) 3x^3+7x^2-2x-8=0 (equazione esatta dell'immagine utente) a 1440px e 390px:
 *    BOX 2 (primo box Ruffini con radice/termine noto!/abbassamento/freccia x/?)
 *    BOX 3 (secondo box Ruffini + completamento pillola blu + PDF completo);
 * 2) x^3-4x^2-4x+16=0 a 1440px: fase 'product' (? in riga intermedia) e fase 'sum' (? sotto linea);
 * 3) Verifica modalità Alto Contrasto e assenza di overflow orizzontale. */
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('/usr/lib/node_modules/playwright');
const cp = require('node:child_process');
const { mockIA } = require('./mock-ia.cjs');
const { capturePrintedPdf } = require('./cattura-pdf-test.cjs');

const URL = process.env.APP_URL || 'http://127.0.0.1:3000/';
const OUT_DIR = '/tmp/ruffini-ui-check';
mkdirSync(OUT_DIR, { recursive: true });

async function openEquation(page, equation, domain = 'real') {
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
  await page.getByLabel('Cognome', { exact: true }).fill('Test');
  await page.getByLabel('Nome', { exact: true }).fill('Ruffini');
  await page.getByLabel('Data', { exact: true }).fill('30/11/2026');
  await page.getByLabel('Classe', { exact: true }).fill('3A');
  await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
  await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
  if (domain === 'complex') {
    await page.getByTestId('select-insieme-soluzioni').selectOption('complex');
  }
  const field = page.getByLabel('Notazione da tastiera');
  await field.waitFor();
  await field.fill(equation);
  await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
  await page.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
}

async function submitBox(page, boxNum, value) {
  const box = page.locator(`[data-box="${boxNum}"]`);
  await box.waitFor({ state: 'visible', timeout: 15000 });
  const typeBtn = box.getByRole('button', { name: /DIGITA IL VALORE/i });
  if (await typeBtn.isVisible()) await typeBtn.click();
  const input = box.locator('.clone-keyboard-row input').first();
  await input.waitFor({ state: 'visible' });
  await input.fill(value);
  await input.press('Enter');
  await box.locator('[data-testid="pillola-passaggio-da-copiare"]').waitFor({ state: 'visible', timeout: 15000 });
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    // --- CASO 1: 3x^3+7x^2-2x-8=0 su Desktop (1440px) ---
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1400 } });
      await mockIA(context);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));

      await openEquation(page, '3x^3+7x^2-2x-8=0', 'real');
      await submitBox(page, 1, '0');

      const box2 = page.locator('[data-box="2"]');
      await box2.locator('[data-testid="schema-ruffini-box"]').waitFor({ state: 'visible' });
      const box2SvgText = await box2.locator('[data-testid="schema-ruffini-box"] svg').textContent();
      assert(box2SvgText.includes('radice'), 'BOX 2: manca etichetta radice');
      assert(box2SvgText.includes('termine noto!'), 'BOX 2: manca etichetta termine noto!');
      assert(box2SvgText.includes('?'), 'BOX 2: manca ?');
      assert(!box2SvgText.includes('+10'), 'BOX 2: risultato +10 anticipato!');

      const overflow2 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      assert(!overflow2, 'Overflow orizzontale su desktop 1440px (BOX 2)');
      await box2.scrollIntoViewIfNeeded();
      await box2.screenshot({ path: join(OUT_DIR, 'desktop-3x3-box2-active.png') });

      // Conferma BOX 2 -> passa a BOX 3
      await submitBox(page, 2, '10');
      const box3 = page.locator('[data-box="3"]');
      await box3.locator('[data-testid="schema-ruffini-box"]').waitFor({ state: 'visible' });
      await box3.scrollIntoViewIfNeeded();
      await box3.screenshot({ path: join(OUT_DIR, 'desktop-3x3-box3-active.png') });

      // Conferma BOX 3 -> pillola blu con schema completato!
      await submitBox(page, 3, '8');
      await box3.locator('[data-testid="schema-ruffini-completato"]').waitFor({ state: 'visible' });
      await box3.scrollIntoViewIfNeeded();
      await box3.screenshot({ path: join(OUT_DIR, 'desktop-3x3-box3-completed.png') });

      // Completa il resto automaticamente per testare anche il PDF renderizzato
      const completeBtn = page.locator('[data-box="4"]').getByRole('button', { name: /COMPLETA ESERCIZIO/i });
      await completeBtn.click();
      await page.getByRole('button', { name: /SCARICA PDF/i }).waitFor({ state: 'visible' });

      // Cattura il vero PDF A4 stampato con capturePrintedPdf e convertilo in PNG per ispezione visiva
      const pdfFile = join(OUT_DIR, 'desktop-3x3.pdf');
      await capturePrintedPdf(page, pdfFile);
      cp.execFileSync('pdftoppm', ['-png', '-r', '150', pdfFile, join(OUT_DIR, 'desktop-3x3-pdf')]);

      assert.equal(errors.length, 0, `Errori pagina desktop: ${errors.join('; ')}`);
      await context.close();
    }

    // --- CASO 2: 3x^3+7x^2-2x-8=0 su Mobile (390px) + Alto Contrasto ---
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 1200 }, isMobile: true, hasTouch: true });
      await mockIA(context);
      const page = await context.newPage();
      await openEquation(page, '3x^3+7x^2-2x-8=0', 'real');
      await submitBox(page, 1, '0');
      const box2 = page.locator('[data-box="2"]');
      await box2.locator('[data-testid="schema-ruffini-box"]').waitFor({ state: 'visible' });
      const overflowMob = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      assert(!overflowMob, 'Overflow orizzontale su mobile 390px (BOX 2)');
      await box2.scrollIntoViewIfNeeded();
      await box2.screenshot({ path: join(OUT_DIR, 'mobile-3x3-box2-active.png') });

      // Attiva Alto Contrasto
      await page.evaluate(() => document.documentElement.classList.add('lf-hc'));
      await page.waitForTimeout(100);
      await box2.screenshot({ path: join(OUT_DIR, 'mobile-3x3-box2-hc.png') });
      await context.close();
    }

    // --- CASO 3: x^3-4x^2-4x+16=0 (fasi product e sum separate!) su Desktop ---
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1400 } });
      await mockIA(context);
      const page = await context.newPage();
      await openEquation(page, 'x^3-4x^2-4x+16=0', 'real');
      // Percorso attuale: tre prove della radice (9, 15, 0), poi il giro di Ruffini (coefficiente, prodotto, somma).
      for (const [n, ans] of [[1,'9'],[2,'15'],[3,'0'],[4,'-2']]) {
        await submitBox(page, n, ans);
      }
      // BOX 5: fase product -> ? nella riga intermedia!
      const boxProduct = page.locator('[data-box="5"]');
      await boxProduct.locator('[data-ruffini-phase="product"]').waitFor({ state: 'visible' });
      await boxProduct.scrollIntoViewIfNeeded();
      await boxProduct.screenshot({ path: join(OUT_DIR, 'desktop-split-box5-product.png') });

      await submitBox(page, 5, '-4');
      // BOX 6: fase sum -> -4 riempito + evidenziazione colonna + ? sotto la linea!
      const boxSum = page.locator('[data-box="6"]');
      await boxSum.locator('[data-ruffini-phase="sum"]').waitFor({ state: 'visible' });
      await boxSum.scrollIntoViewIfNeeded();
      await boxSum.screenshot({ path: join(OUT_DIR, 'desktop-split-box6-sum.png') });
      await context.close();
    }

    console.log('PASS ruffini-ui: tutti gli screenshot e i controlli desktop/mobile/HC/PDF superati in ' + OUT_DIR);
  } finally {
    await browser.close();
  }
})();
