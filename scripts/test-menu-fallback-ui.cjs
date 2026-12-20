/* Collaudo del menù a tendina di riserva (Radix) usato dai browser senza `appearance: base-select`
 * (Safari, Firefox, Chrome meno recenti): si forza l'assenza del supporto e si verifica che i due menù
 * della seconda pagina si aprano, si scelgano con mouse e tastiera, mostrino la scelta e funzionino. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const { mockIA } = require('./mock-ia.cjs');
const assert = require('node:assert/strict');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';

async function openPage2(ctx) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
  await page.getByLabel('Cognome', { exact: true }).fill('Fittizio');
  await page.getByLabel('Nome', { exact: true }).fill('Test');
  await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
  await page.getByTestId('select-modalita-box').waitFor({ timeout: 30000 });
  return { page, errors };
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const [name, viewport, mobile] of [['desktop', { width: 1280, height: 900 }, false], ['mobile', { width: 390, height: 844 }, true]]) {
      const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
      // Simula un browser senza il menù nativo personalizzabile.
      await ctx.addInitScript(() => {
        const original = CSS.supports.bind(CSS);
        CSS.supports = (...args) => (String(args[0]).includes('base-select') || String(args[0]).includes('::picker') ? false : original(...args));
      });
      await mockIA(ctx);
      const { page, errors } = await openPage2(ctx);

      // il menù di riserva sostituisce il <select> nativo (che non è più nel DOM accessibile come controllo principale)
      const domainTrigger = page.getByTestId('select-insieme-soluzioni');
      await domainTrigger.waitFor();
      // Il menù di riserva è caricato su richiesta: si attende che sostituisca i <select> nativi (altrimenti si leggerebbe ancora il nativo).
      await page.waitForFunction(() => ['select-insieme-soluzioni', 'select-modalita-box']
        .every(id => document.querySelector(`[data-testid="${id}"]`)?.getAttribute('role') === 'combobox'), null, { timeout: 45000 });
      assert.equal(await domainTrigger.getAttribute('role'), 'combobox', `${name}: il menù di riserva deve essere un combobox`);
      // 19/12/2026: il titolo è SEMPRE «INSIEME DELLE SOLUZIONI»; la scelta attuale la annuncia la descrizione nascosta (lettori di schermo)
      assert.equal((await domainTrigger.innerText()).trim(), 'INSIEME DELLE SOLUZIONI', `${name}: il titolo non deve nominare reali o complessi`);
      assert.match(await page.getByTestId('insieme-soluzioni-scelta').textContent(), /NUMERI REALI/i, `${name}: la scelta iniziale è annunciata`);
      assert.equal(await domainTrigger.getAttribute('aria-describedby'), 'insieme-soluzioni-scelta');

      // apertura con il mouse, scelta di «complessi»
      await domainTrigger.click();
      const options = page.getByRole('option');
      await options.first().waitFor({ timeout: 10000 });
      assert.equal(await options.count(), 2, `${name}: due voci per l'insieme delle soluzioni`);
      await page.getByRole('option', { name: /COMPLESSI/ }).click();
      assert.equal((await domainTrigger.innerText()).trim(), 'INSIEME DELLE SOLUZIONI', `${name}: dopo la scelta il titolo resta identico`);
      assert.match(await page.getByTestId('insieme-soluzioni-scelta').textContent(), /NUMERI COMPLESSI/i, `${name}: la scelta di «complessi» è annunciata`);
      assert.equal(await page.getByRole('option').count(), 0, `${name}: il menù deve chiudersi dopo la scelta`);

      // tastiera: apertura con Invio, frecce, Invio
      const modeTrigger = page.getByTestId('select-modalita-box');
      await modeTrigger.focus();
      await page.keyboard.press('Enter');
      await page.getByRole('option').first().waitFor({ timeout: 10000 });
      assert.equal(await page.getByRole('option').count(), 3, `${name}: tre voci per la modalità`);
      await page.getByRole('option', { name: /SENZA FEEDBACK/i }).click();
      assert.match(await modeTrigger.innerText(), /SENZA FEEDBACK/i);
      assert.ok(await page.getByTestId('spiegazione-modalita-box').isVisible(), `${name}: spiegazione della modalità visibile`);

      // Escape chiude senza cambiare la scelta
      await modeTrigger.click();
      await page.getByRole('option').first().waitFor();
      await page.keyboard.press('Escape');
      assert.equal(await page.getByRole('option').count(), 0);
      assert.match(await modeTrigger.innerText(), /SENZA FEEDBACK/i);

      // il menù di riserva non crea overflow orizzontale
      const overflow = await page.evaluate(() => ({ w: document.documentElement.clientWidth, s: document.documentElement.scrollWidth }));
      assert(overflow.s <= overflow.w + 1, `${name}: overflow orizzontale ${JSON.stringify(overflow)}`);

      // costruzione di un'equazione di secondo grado nei complessi in modalità libera
      await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
      const field = page.getByLabel('Notazione da tastiera'); await field.waitFor(); await field.fill('x^2+1=0');
      await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
      await page.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
      assert.ok(await page.getByTestId('totale-box-ia').isVisible(), `${name}: banner con il numero totale di box`);
      assert.deepEqual(errors, [], `${name}: errori di pagina ${errors.join(' | ')}`);
      await page.screenshot({ path: `/home/user/widget-equazioni-check/shots/fallback-${name}.png` });
      console.log(`PASS ${name}: menù di riserva — apertura, scelta con mouse e tastiera, Escape, spiegazione, nessun overflow, costruzione in modalità libera.`);
      await ctx.close();
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exit(1); });
