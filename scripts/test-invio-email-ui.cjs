/* Collaudo nel browser dell'invio del PDF finale per email (modello: Mappe Matematica e Fisica):
 * pulsante nell'ultima pagina, indirizzo predefinito modificabile e ripristinabile, validazione,
 * PDF vettoriale reale generato nel browser, caricamento sul server, apertura di Gmail con il link,
 * pannello di ritorno e riuso del PDF già pronto se lo svolgimento non è cambiato. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const { mockIA } = require('./mock-ia.cjs');
const assert = require('node:assert/strict');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const DEFAULT_EMAIL = 'andrea.centinaro@gmail.com';

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await mockIA(ctx);
  let posted = [];
  await ctx.route('**/api/share-pdf', async route => {
    posted.push(JSON.parse(route.request().postData() || '{}'));
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ url: 'https://files.example.test/Equazione-Fittizio-Test.pdf' }) });
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.addInitScript(() => {
    window.__opens = [];
    const fake = () => ({ closed: false, opener: {}, location: { replace(u) { window.__opens.push({ replaced: u }); } }, close() { this.closed = true; window.__opens.push({ closed: true }); } });
    window.open = (url, target) => { window.__opens.push({ url, target }); return url === 'about:blank' ? fake() : null; };
  });
  let ok = 0;
  const pass = label => { ok++; console.log('PASS', label); };

  await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
  await page.getByLabel('Cognome', { exact: true }).fill('Fittizio');
  await page.getByLabel('Nome', { exact: true }).fill('Test');
  await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
  await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
  const field = page.getByLabel('Notazione da tastiera'); await field.waitFor(); await field.fill('x^2-5*x+6=0');
  await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
  await page.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
  await page.locator('[data-box="1"]').getByRole('button', { name: /COMPLETA ESERCIZIO/ }).click();
  await page.getByRole('heading', { name: 'HAI TERMINATO!' }).waitFor({ timeout: 30000 });

  // ---- 1) pulsante e pannello dell'indirizzo
  const send = page.getByTestId('direct-send-btn');
  assert.match(await send.innerText(), /INVIA IL PDF PER EMAIL/);
  const details = page.getByTestId('share-destination-details');
  assert.equal(await details.evaluate(el => el.open), false, 'il pannello dell’indirizzo parte chiuso');
  await page.getByTestId('toggle-share-destination').click();
  const input = page.getByTestId('input-email-destinatario');
  assert.equal(await input.inputValue(), DEFAULT_EMAIL);
  assert.equal(await page.getByTestId('reset-email-default').count(), 0, 'nessun ripristino finché l’indirizzo è quello predefinito');
  pass('ultima pagina: pulsante INVIA IL PDF PER EMAIL e indirizzo predefinito modificabile');

  // ---- 2) indirizzo non valido
  await input.fill('indirizzo-sbagliato');
  await send.click();
  assert.match(await page.getByTestId('errore-invio-email').innerText(), /indirizzo email valido/i);
  assert.equal(posted.length, 0, 'con un indirizzo non valido non si prepara nulla');
  pass('indirizzo non valido: messaggio chiaro, nessun invio');

  // ---- 3) indirizzo personalizzato, ripristino e memoria
  await input.fill('maestra@example.com');
  assert.equal(await page.evaluate(() => localStorage.getItem('widget-equazioni-email-destinatario')), 'maestra@example.com');
  assert.equal(await page.getByTestId('reset-email-default').count(), 1);
  pass('indirizzo personalizzato salvato e ripristinabile');

  // ---- 4) invio: PDF reale + link + Gmail
  await send.click();
  await page.getByTestId('share-open-gmail').waitFor({ timeout: 60000 });
  assert.equal(posted.length, 1);
  assert.match(posted[0].fileName, /^Equazione-FittizioTest\.pdf$|^Equazione-Fittizio-Test\.pdf$/);
  const bytes = Buffer.from(posted[0].pdfBase64, 'base64');
  assert.equal(bytes.subarray(0, 5).toString('latin1'), '%PDF-');
  assert(bytes.length > 8000, 'PDF troppo piccolo: ' + bytes.length);
  const opens = await page.evaluate(() => window.__opens);
  const gmail = opens.find(o => o.replaced)?.replaced || opens.find(o => /mail\.google\.com/.test(o.url || ''))?.url;
  assert(gmail, 'Gmail non aperto: ' + JSON.stringify(opens));
  const g = new URL(gmail);
  assert.equal(g.hostname, 'mail.google.com');
  assert.equal(g.searchParams.get('to'), 'maestra@example.com');
  assert.match(g.searchParams.get('su'), /^Equazione svolta — Fittizio Test$/);
  assert.match(g.searchParams.get('body'), /Calcolatrice metacognitiva per equazioni/);
  assert.match(g.searchParams.get('body'), /https:\/\/files\.example\.test\/Equazione-Fittizio-Test\.pdf/);
  pass('invio: PDF reale (' + bytes.length + ' byte), link nel corpo, Gmail aperto con il destinatario scelto');

  // ---- 5) pannello di ritorno e riuso del PDF
  const panelText = await page.locator('body').innerText();
  assert(/maestra@example\.com/.test(panelText), 'il pannello deve riportare il destinatario');
  await page.getByTestId('share-return-btn').click();
  await page.getByTestId('direct-send-btn').click();
  await page.getByTestId('share-open-gmail').waitFor({ timeout: 30000 });
  assert.equal(posted.length, 1, 'senza modifiche il PDF già caricato viene riusato');
  pass('pannello di ritorno e riuso del PDF già pronto');

  // ---- 6) ripristino dell'indirizzo predefinito
  await page.getByTestId('share-return-btn').click();
  await page.getByTestId('reset-email-default').click();
  assert.equal(await page.getByTestId('input-email-destinatario').inputValue(), DEFAULT_EMAIL);
  assert.equal(await page.evaluate(() => localStorage.getItem('widget-equazioni-email-destinatario')), null);
  pass('ripristino dell’indirizzo predefinito');

  await page.screenshot({ path: '/home/user/widget-equazioni-check/shots/email-finale.png', fullPage: false });
  assert.deepEqual(errors, []);
  console.log(`\nTUTTI I ${ok} CONTROLLI SUPERATI`);
  await browser.close();
})().catch(e => { console.error('FALLITO:', e.message); process.exit(1); });
