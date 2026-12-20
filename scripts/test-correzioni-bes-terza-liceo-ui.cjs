/* Collaudo end-to-end di tutte le 6 criticità BES/discalculia corrette.
 * Usa solo dati sintetici e servizi IA/TTS simulati su browser isolato. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const { assertEsito } = require('./esito-box.cjs');
const fs = require('node:fs');
const { mockIA } = require('./mock-ia.cjs');
const { capturePrintedPdf } = require('./cattura-pdf-test.cjs');
const { checkPdfMargins } = require('./check-pdf-margins.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check/correzioni-bes-terza';
fs.mkdirSync(out, { recursive: true });

const shape2 = [[32,52],[36,42],[47,37],[59,39],[66,46],[65,55],[58,63],[48,72],[35,83],[66,83]];

async function enterStudent(page, eq) {
  await page.goto(base, { waitUntil: 'networkidle', timeout: 45000 });
  await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 30000 });
  await page.getByLabel('Cognome', { exact: true }).fill('Fittizio');
  await page.getByLabel('Nome', { exact: true }).fill('Studente');
  await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
  await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
  await page.getByLabel('Notazione da tastiera').fill(eq);
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    // 1. Criticità 1 (TTS formule multilinea) + Criticità 4 (altezza Box 4 mobile)
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      await mockIA(ctx);
      const page = await ctx.newPage();
      await page.addInitScript(() => {
        window.__spoken = [];
        class U { constructor(text) { this.text = text; this.lang = ''; this.rate = 1; this.pitch = 1; this.onend = null; this.onerror = null; } }
        Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: U, configurable: true });
        Object.defineProperty(window, 'speechSynthesis', {
          value: {
            getVoices: () => [],
            addEventListener() {},
            removeEventListener() {},
            cancel() {},
            speak(u) { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 5); },
          },
          configurable: true,
        });
      });
      await enterStudent(page, '(sqrt(x)+2)/(x^(-1)+1)=sqrt(x)');
      await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
      await page.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 30000 });
      const state = await page.evaluate(() => JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')));
      assert.equal(state.exercise.steps.length, 5);
      for (let i = 0; i < 3; i++) {
        const box = page.locator(`[data-box="${i + 1}"]`);
        await box.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
        await box.getByLabel('Digita il valore da tastiera').fill(state.exercise.steps[i].expected);
        await box.getByLabel('Digita il valore da tastiera').press('Enter');
        await box.locator('.clone-pill-after').waitFor({ timeout: 15000 });
      }
      const box4 = page.locator('[data-box="4"]');
      await box4.locator('.clone-answer-actions').waitFor({ timeout: 15000 });
      await box4.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${out}/box4-radicale-390.png` });
      // Rispondo al Box 4 così appare la pillola multilinea \begin{gathered}...\end{gathered}
      await box4.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
      await box4.getByLabel('Digita il valore da tastiera').fill(state.exercise.steps[3].expected);
      await box4.getByLabel('Digita il valore da tastiera').press('Enter');
      await box4.locator('.clone-pill-after').waitFor({ timeout: 15000 });

      await page.getByRole('button', { name: /Ascolto/i }).click();
      await page.waitForTimeout(300);
      const spoken = (await page.evaluate(() => window.__spoken.join(' '))).toLowerCase();
      assert(!/begin|gathered|cases|dfrac|mathbb/.test(spoken), `Comandi LaTeX pronunciati dal TTS: ${spoken}`);
      assert(spoken.includes('inizio frazione uno fratto due fine frazione') && spoken.includes('da escludere'),
        `Formula multilinea non letta interamente dal TTS: ${spoken}`);
      console.log('PASS Criticità 1 (TTS multilinea completo, zero "begin gathered").');
      await ctx.close();
    }

    // 2. Criticità 2 (zero box senza calcolo su x^2-5*x+6=0 + guida a,b,c + PDF) + Criticità 4 (feedback incoraggiante + focus calcolatrice)
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      await mockIA(ctx);
      const page = await ctx.newPage();
      await enterStudent(page, 'x^2-5*x+6=0');
      await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
      await page.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 30000 });
      const state = await page.evaluate(() => JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')));
      assert.deepEqual(state.exercise.steps.map(s => s.title), ['Calcolo il delta', 'Calcolo x₁', 'Calcolo x₂']);
      const box1 = page.locator('[data-box="1"]');
      await page.screenshot({ path: `${out}/box1-delta-guida-390.png` });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${out}/box1-delta-guida-1440.png` });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(200);

      // Controllo focus trap nel pannello calcolatrice
      await page.evaluate(() => { window.__savedOpen = window.open; window.open = () => null; });
      await box1.getByTestId('calculator-open').click();
      await page.evaluate(() => { window.open = window.__savedOpen; });
      const overlay = page.getByTestId('calculator-overlay');
      await overlay.waitFor();
      for (let k = 0; k < 5; k++) {
        await page.keyboard.press('Tab');
        const inside = await page.evaluate(() => {
          const dlg = document.querySelector('[data-testid="calculator-overlay"]');
          return !!(dlg && dlg.contains(document.activeElement));
        });
        assert(inside, 'Il focus da tastiera è uscito dal dialogo della calcolatrice');
      }
      await page.keyboard.press('Escape');
      await overlay.waitFor({ state: 'hidden' });

      // Feedback incoraggiante e orientativo su errore
      await box1.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
      const input1 = box1.getByLabel('Digita il valore da tastiera');
      await input1.fill('49');
      await input1.press('Enter');
      const fb = await box1.locator('.clone-feedback').innerText();
      assert.match(fb, /Non torna ancora: riprova con calma/i);
      assert(!/RISULTATO SBAGLIATO/i.test(fb));

      // Completo i 3 box e verifico il PDF
      for (let i = 0; i < state.exercise.steps.length; i++) {
        const box = page.locator(`[data-box="${i + 1}"]`);
        const btn = box.getByRole('button', { name: '✎ DIGITA IL VALORE' });
        if (await btn.count()) await btn.click();
        const inp = box.getByLabel('Digita il valore da tastiera');
        await inp.fill(state.exercise.steps[i].expected);
        await inp.press('Enter');
        await box.locator('.clone-pill-after').waitFor({ timeout: 15000 });
      }
      const pills = await page.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
      await page.getByRole('button', { name: 'CONTINUA', exact: true }).click();
      const pdfFile = `${out}/quadratica-3box.pdf`;
      await capturePrintedPdf(page, pdfFile, page, pills);
      checkPdfMargins(pdfFile);
      console.log('PASS Criticità 2 & 4 (3 box di vero calcolo per x^2-5x+6=0, focus calcolatrice intrappolato, feedback incoraggiante, PDF valido).');
      await ctx.close();
    }

    // 3. Criticità 3 (grafia «2» letta erroneamente come «3» non penalizza i tentativi)
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, isMobile: true, hasTouch: true });
      await mockIA(ctx);
      await ctx.route('**/api/ai/transcribe', route =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: '3' }) })
      );
      const page = await ctx.newPage();
      await enterStudent(page, 'x^2-4=0');
      await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
      const box1 = page.locator('[data-box="1"]');
      await box1.locator('.clone-answer-actions').waitFor({ timeout: 30000 });
      const canvas = box1.locator('.clone-answer-canvas canvas');
      await canvas.scrollIntoViewIfNeeded();
      const rect = await canvas.boundingBox();
      await page.mouse.move(rect.x + shape2[0][0], rect.y + shape2[0][1]);
      await page.mouse.down();
      for (const [x, y] of shape2.slice(1)) await page.mouse.move(rect.x + x, rect.y + y, { steps: 4 });
      await page.mouse.up();
      await box1.getByRole('button', { name: 'RICONOSCI', exact: true }).click();
      await page.waitForFunction(() => {
        const b = document.querySelector('[data-box="1"]');
        return !!(b?.querySelector('.clone-feedback') || b?.querySelector('.clone-status')?.textContent?.includes('Lettura incerta della grafia'));
      }, null, { timeout: 45000 });
      const statusText = await box1.locator('.clone-status').innerText();
      const cand2 = box1.getByRole('button', { name: 'AVEVO SCRITTO «2»' });
      if (/Lettura incerta della grafia/i.test(statusText) && await cand2.count() > 0) {
        await cand2.click();
      } else {
        await box1.getByRole('button', { name: /AVEVO SCRITTO UN ALTRO VALORE/ }).click();
        const inp = box1.getByLabel('Digita il valore da tastiera');
        await inp.fill('2');
        await inp.press('Enter');
      }
      await box1.locator('.clone-correct-answer').waitFor({ timeout: 15000 });
      await assertEsito(box1, 1, 'box');
      console.log('PASS Criticità 3 (grafia «2» trascritta come «3» non penalizza i tentativi).');
      await ctx.close();
    }

    // 4. Criticità 5 (ordine spiegazioni su x^2+1=0) + Criticità 6 (fallback senza IA + messaggio disequazioni)
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      await ctx.route('**/api/auth/**', r => r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"offline"}' }));
      await ctx.route('**/api/ai/**', r => r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"offline"}' }));
      const page = await ctx.newPage();
      await enterStudent(page, 'x^2-5*x+6>0');
      await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
      const ineqAlert = await page.getByRole('alert').innerText();
      assert.match(ineqAlert, /disequazione.*equazione associata/i);

      await page.getByLabel('Notazione da tastiera').fill('x^2+1=0');
      await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
      await page.locator('.clone-final').waitFor({ timeout: 20000 });
      await page.screenshot({ path: `${out}/pura-impossibile-ordinata-390.png` });
      const finalText = await page.locator('.clone-final').innerText();
      const idxIsolo = finalText.toUpperCase().indexOf('EQUAZIONE PURA: ISOLO');
      const idxPotenza = finalText.toUpperCase().indexOf('UNA POTENZA DI ESPONENTE PARI');
      assert(idxIsolo >= 0 && idxPotenza > idxIsolo, `Ordine spiegazione errato: ${finalText}`);

      // Verifica Criticità 6 su equazione con box di calcolo mentre /api/ai/** risponde 503
      const page2 = await ctx.newPage();
      await enterStudent(page2, '2*x+3=7');
      await page2.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
      await page2.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 20000 });
      assert.match(await page2.locator('.clone-ai-status').innerText(), /motore matematico locale/i);
      await page2.screenshot({ path: `${out}/fallback-locale-390.png` });
      console.log('PASS Criticità 5 & 6 (ordine logico x^2+1=0, fallback deterministico su 2*x+3=7 con IA offline, messaggio chiaro sulle disequazioni).');
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e.stack || e); process.exitCode = 1; });

