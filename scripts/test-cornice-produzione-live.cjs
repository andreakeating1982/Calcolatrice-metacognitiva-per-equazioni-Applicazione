/* Collaudo della cornice CONSEGNATA (cornice-dinamica/embed-equazioni-dedicata.html, la stessa del DOCX) contro l'app PUBBLICATA.
 * La cornice è servita da un'origine locale diversa da quella dell'app, come farebbe Blogger. Servizio IA e invio PDF simulati
 * (nessun credito consumato), dati fittizi. Controlla: app online, microfono consentito, altezza dinamica, menù della seconda pagina,
 * schermo intero (entrata, riempimento, uscita), totale dei box, una sola pillola bianca e i tre pulsanti di ogni box.
 * Uso: node scripts/test-cornice-produzione-live.cjs   (APP_BASE per cambiare l'indirizzo dell'app). */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { mockIA } = require('./mock-ia.cjs');

const ROOT = path.resolve(__dirname, '..');
const APP_BASE = (process.env.APP_BASE || 'https://widget-metacognitivo-equazioni.easy-peasy.site').replace(/\/$/, '');
const OUT = '/home/user/widget-equazioni-check/live';
fs.mkdirSync(OUT, { recursive: true });

const snippet = fs.readFileSync(path.join(ROOT, 'cornice-dinamica/embed-equazioni-dedicata.html'), 'utf8')
  .replace(/var APP_URL = '[^']*';/, `var APP_URL = '${APP_BASE}/';`);
const pageHtml = `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>` +
  `<body style="margin:0;padding:16px;background:#eee">${snippet}</body></html>`;

async function scenario(browser, base, { label, vp, mobile }) {
  const ctx = await browser.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile });
  await mockIA(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  try {
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('.lf-stato-testo')?.textContent?.includes('App online'), null, { timeout: 60000 });
    const frame = page.frames().find(f => f.url().startsWith(APP_BASE));
    assert(frame, `${label}: iframe dell'app non trovato`);
    await frame.getByRole('heading', { name: /CALCOLATRICE METACOGNITIVA/ }).waitFor({ timeout: 30000 });

    const allow = await page.locator('.lf-iframe').getAttribute('allow');
    assert(/microphone/.test(allow || ''), `${label}: l'iframe non consente il microfono (allow="${allow}")`);
    const title = await page.locator('.lf-titolo').innerText();
    assert(/CALCOLATRICE METACOGNITIVA PER EQUAZIONI/.test(title), `${label}: titolo della cornice errato: ${title}`);
    const h0 = await page.locator('.lf-iframe').evaluate(e => parseFloat(e.style.height) || e.getBoundingClientRect().height);
    assert(h0 > 250 && h0 < 1500, `${label}: altezza iniziale dell'iframe anomala: ${h0}`);
    await page.locator('.lf-cornice').first().screenshot({ path: `${OUT}/cornice-${label}-1-benvenuto.png` });

    // Prima pagina → seconda pagina
    await frame.locator('[data-ready="true"]').waitFor({ timeout: 30000 });
    await frame.locator('[data-student-field="cognome"]').fill('Fittizio');
    await frame.locator('[data-student-field="nome"]').fill('Prova');
    await frame.getByRole('button', { name: 'ENTRA' }).click();
    await frame.locator('.clone-piece-canvas').waitFor({ timeout: 40000 });
    await page.waitForTimeout(1500);
    const h1 = await page.locator('.lf-iframe').evaluate(e => parseFloat(e.style.height) || e.getBoundingClientRect().height);
    assert(h1 > 300 && h1 < 2200, `${label}: altezza della seconda pagina anomala: ${h1}`);
    for (const id of ['select-insieme-soluzioni', 'select-modalita-box']) {
      await frame.getByTestId(id).waitFor({ timeout: 15000 });
    }

    // Dal 20/12/2026 la cornice non ha più il pulsante SCHERMO INTERO
    assert.equal(await page.locator('.lf-full').count(), 0, `${label}: il pulsante SCHERMO INTERO non deve più esistere`);
    await page.screenshot({ path: `${OUT}/cornice-${label}-2-seconda-pagina.png` });

    // Costruzione di un'equazione (IA simulata) e terza pagina
    await frame.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/i }).click();
    await frame.locator('#notazione-pannello').fill('2x^2+3x-2=0');
    await frame.getByRole('button', { name: /AGGIUNGI COME PEZZO/i }).click();
    await frame.getByRole('button', { name: /CONFERMA ESERCIZIO/i }).click();
    await frame.locator('.clone-answer-canvas').first().waitFor({ timeout: 70000 });
    await page.waitForTimeout(800);

    const total = await frame.getByTestId('totale-box-ia').innerText();
    assert(/IN \d+ BOX IN TOTALE/.test(total), `${label} P3: totale dei box mancante: ${total}`);
    const box1 = frame.locator('[data-box="1"]');
    assert.equal(await box1.locator('.clone-context-pill').count(), 1, `${label} P3: una sola pillola per box`);
    assert.equal(await box1.locator('.clone-blue-pill').count(), 0, `${label} P3: la pillola blu non deve esistere`);
    for (const re of [/DIGITA IL VALORE/i, /DETTATURA VOCALE/i, /CALCOLATRICE SCIENTIFICA/i]) {
      assert((await box1.getByRole('button', { name: re }).count()) >= 1, `${label} P3: manca il pulsante ${re} nel box 1`);
    }
    await page.screenshot({ path: `${OUT}/cornice-${label}-3-box1.png` });
    assert.deepEqual(errors, [], `${label}: errori JS nella pagina ospite: ${errors.join(' | ')}`);
    console.log(`PASS ${label}: app online, microfono consentito, menù, nessun pulsante schermo intero, totale box «${total.replace(/\s+/g, ' ')}», pillola unica e pulsanti del box.`);
  } finally {
    await ctx.close();
  }
}

(async () => {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(pageHtml);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    await scenario(browser, base, { label: 'desktop-1440', vp: { width: 1440, height: 900 }, mobile: false });
    await scenario(browser, base, { label: 'telefono-390', vp: { width: 390, height: 844 }, mobile: true });
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
