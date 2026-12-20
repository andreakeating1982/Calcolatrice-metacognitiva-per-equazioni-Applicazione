/* Collaudo del 18/12/2026: ELIMINATI il menù «PROPRIETÀ DELLE EQUAZIONI DA UTILIZZARE» e lo specchietto sotto «INSIEME DELLE SOLUZIONI»
 * («Nei complessi: equazioni di 1° e 2° grado, binomi di grado 3–12, coniugato e forme indicate nella guida.»).
 * Verifica, su desktop e telefono (IA simulata, dati fittizi), che:
 *  - nella seconda pagina restino SOLO i due menù (insieme delle soluzioni, modalità di svolgimento) e nessuna scheda/pulsante delle proprietà;
 *  - nessun testo «PROPRIETÀ DELLE EQUAZIONI» / «PROPRIETÀ DA UTILIZZARE» compaia in nessuna pagina (seconda, terza, finale);
 *  - un salvataggio di sessione VECCHIO che contiene ancora il campo `property` venga letto senza errori e senza scritte residue;
 *  - lo specchietto «Nei complessi: …» non esista più (né con ℝ né con ℂ), i due menù restino uno sotto l'altro e nessun aria-describedby
 *    della pagina punti a un id inesistente;
 *  - non ci siano errori di pagina né overflow orizzontale. */
const fs = require('node:fs');
const { chromium } = require('/usr/lib/node_modules/playwright');
const { mockIA } = require('./mock-ia.cjs');
const assert = require('node:assert/strict');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check/rimozione-proprieta';
fs.mkdirSync(out, { recursive: true });
const OLD = /PROPRIET[ÀA]\s+(DELLE\s+EQUAZIONI|DA\s+UTILIZZARE)|USA\s+LA\s+PROPRIET[ÀA]|PER\s+QUESTA\s+EQUAZIONE\s+L.APP\s+APPLICA/i;

async function noOldText(page, label) {
  const txt = await page.evaluate(() => document.body.innerText);
  assert.ok(!OLD.test(txt), `${label}: compare ancora una scritta delle proprietà → ${(txt.match(OLD) || [''])[0]}`);
  for (const id of ['select-proprieta-equazioni', 'sezione-proprieta-equazioni', 'spiegazione-proprieta', 'proprieta-scelta', 'proprieta-suggerita', 'usa-proprieta-consigliata']) {
    assert.equal(await page.getByTestId(id).count(), 0, `${label}: elemento ${id} ancora presente`);
  }
}

const NOTE = /Nei\s+complessi\s*:|binomi\s+di\s+grado\s+3|forme\s+indicate\s+nella\s+guida/i;
/** Lo specchietto sotto il menù dell'insieme delle soluzioni non deve esistere e non deve lasciare riferimenti orfani. */
async function noNote(page, label) {
  assert.equal(await page.locator('#dominio-nota').count(), 0, `${label}: lo specchietto #dominio-nota è ancora presente`);
  const txt = await page.evaluate(() => document.body.innerText);
  assert.ok(!NOTE.test(txt), `${label}: compare ancora il testo dello specchietto → ${(txt.match(NOTE) || [''])[0]}`);
  const dangling = await page.evaluate(() => [...document.querySelectorAll('[aria-describedby]')].flatMap(el => el.getAttribute('aria-describedby').split(/\s+/).filter(id => id && !document.getElementById(id)).map(id => `${el.tagName.toLowerCase()}#${el.id || ''}→${id}`)));
  assert.deepEqual(dangling, [], `${label}: aria-describedby verso id inesistenti`);
  const next = await page.getByTestId('sezione-insieme-soluzioni').evaluate(el => (el.nextElementSibling && el.nextElementSibling.getAttribute('data-testid')) || (el.nextElementSibling && el.nextElementSibling.tagName));
  assert.equal(next, 'sezione-modalita-box', `${label}: dopo il menù dell'insieme delle soluzioni deve venire subito il menù della modalità, trovato ${next}`);
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const [name, viewport, mobile] of [['desktop', { width: 1280, height: 900 }, false], ['telefono', { width: 390, height: 844 }, true]]) {
      const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
      await mockIA(ctx);
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push('pageerror: ' + e.message));
      await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
      await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
      await page.getByLabel('Cognome', { exact: true }).fill('Fittizio');
      await page.getByLabel('Nome', { exact: true }).fill('Prova');
      await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
      await page.getByTestId('select-modalita-box').waitFor({ timeout: 30000 });
      await page.getByTestId('select-insieme-soluzioni').waitFor({ timeout: 30000 });

      // seconda pagina: due soli menù, nessuna scheda delle proprietà
      await noOldText(page, `${name}: seconda pagina`);
      await noNote(page, `${name}: seconda pagina (ℝ)`);
      await page.getByTestId('select-insieme-soluzioni').selectOption('complex');
      await noNote(page, `${name}: seconda pagina (ℂ)`);
      await noOldText(page, `${name}: seconda pagina (ℂ)`);
      await page.getByTestId('select-insieme-soluzioni').selectOption('real');
      const menus = await page.locator('.clone-input-content .clone-mode-control').count();
      assert.equal(menus, 2, `${name}: devono restare 2 menù (insieme delle soluzioni, modalità di svolgimento), trovati ${menus}`);
      const sezioni = await page.locator('.clone-input-content .clone-mode-control').evaluateAll(els => els.map(e => e.getAttribute('data-testid')));
      assert.deepEqual(sezioni, ['sezione-insieme-soluzioni', 'sezione-modalita-box'], `${name}: ordine dei menù ${sezioni}`);
      const ov = await page.evaluate(() => ({ w: document.documentElement.clientWidth, s: document.documentElement.scrollWidth }));
      assert(ov.s <= ov.w + 1, `${name}: overflow orizzontale ${JSON.stringify(ov)}`);
      await page.screenshot({ path: `${out}/seconda-pagina-${name}.png`, fullPage: true });

      // costruzione di un'equazione e controllo della terza pagina
      await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
      const field = page.getByLabel('Notazione da tastiera'); await field.waitFor(); await field.fill('2*x^2+3*x-2=0');
      await noOldText(page, `${name}: seconda pagina con la tastiera (nessun confronto con «la proprietà applicata»)`);
      await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
      await page.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
      assert.ok(await page.getByTestId('totale-box-ia').isVisible(), `${name}: il banner con il totale dei box deve restare`);
      await noOldText(page, `${name}: terza pagina`);
      await page.screenshot({ path: `${out}/terza-pagina-${name}.png` });

      // salvataggio di sessione VECCHIO con il campo property: si legge senza errori e senza scritte residue
      const stored = await page.evaluate(() => {
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i); let d = null;
          try { d = JSON.parse(sessionStorage.getItem(k)); } catch { continue; }
          if (d && d.exercise && d.page) { d.property = 'secondo-principio'; sessionStorage.setItem(k, JSON.stringify(d)); return { key: k, page: d.page, boxes: d.exercise.steps.length, hasProperty: true }; }
        }
        return null;
      });
      assert.ok(stored, `${name}: salvataggio di sessione non trovato`);
      await page.reload({ waitUntil: 'networkidle' });
      await page.locator('[data-box="1"]').waitFor({ timeout: 60000 });
      await noOldText(page, `${name}: dopo il ricaricamento con salvataggio vecchio`);
      const saved = await page.evaluate(k => JSON.parse(sessionStorage.getItem(k)), stored.key);
      assert.ok(!('property' in saved), `${name}: il campo property non deve più essere riscritto nel salvataggio`);
      assert.deepEqual(errors, [], `${name}: errori di pagina ${errors.join(' | ')}`);
      console.log(`PASS ${name}: 2 soli menù uno sotto l'altro, nessuna scheda/pulsante/scritta delle proprietà e nessuno specchietto «Nei complessi» (pagine 2 e 3, ℝ e ℂ), nessun aria-describedby orfano, salvataggio vecchio letto senza errori, nessun overflow.`);
      await ctx.close();
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exit(1); });
