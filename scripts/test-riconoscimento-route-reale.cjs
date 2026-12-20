/* Prova completa della route IA dalla terza pagina, con una cifra sintetica.
 * Solo la preparazione didattica è simulata; autenticazione anonima, route
 * dell'app, limitazione delle richieste e vision sono REALI. Il test crea
 * una normale sessione anonima nel database condiviso e NON elimina nulla.
 * La sessione usa dati fittizi locali, e alla route sono inviati soltanto
 * i tratti PNG, il tipo e il bias. Non stampare token o credenziali. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const points = [[32,52],[36,42],[47,37],[59,39],[66,46],[65,55],[58,63],[48,72],[35,83],[66,83]];

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, isMobile: true, hasTouch: true });
  const observed = { auth: null, vision: null, body: null };
  try {
    await context.route('**/api/ai/prepara', async route => {
      const input = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({tags: input.steps.map(() => 'calcolo')}) });
    });
    await context.route('**/api/ai/transcribe', async route => {
      const body = route.request().postDataJSON();
      assert.deepEqual(Object.keys(body).sort(), ['bias', 'image', 'kind']);
      assert.equal(body.kind, 'ink');
      assert.equal(body.bias, 'cifra');
      assert.match(body.image, /^data:image\/png;base64,/);
      observed.body = { bias: body.bias, kind: body.kind, image: 'PNG' };
      await route.continue();
    });
    const page = await context.newPage();
    page.on('response', response => {
      const url = new URL(response.url());
      if (url.pathname === '/api/auth/sign-in/anonymous') observed.auth = response.status();
      if (url.pathname === '/api/ai/transcribe') observed.vision = response.status();
    });
    await page.goto(base, { waitUntil: 'networkidle', timeout: 45000 });
    await page.getByLabel('Cognome',{exact:true}).fill('Esempio');
    await page.getByLabel('Nome',{exact:true}).fill('Prova');
    await page.getByRole('button',{name:'ENTRA',exact:true}).click();
    await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
    await page.getByLabel('Notazione da tastiera').fill('2*x+3=7');
    await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
    await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:45000});
    const box = page.locator('[data-box="1"]'), canvas = box.locator('.clone-answer-canvas canvas');
    await canvas.scrollIntoViewIfNeeded();
    const r = await canvas.boundingBox(); assert(r);
    await page.mouse.move(r.x + points[0][0], r.y + points[0][1]);
    await page.mouse.down();
    for (const [x,y] of points.slice(1)) await page.mouse.move(r.x + x, r.y + y, { steps: 4 });
    await page.mouse.up();
    const [response] = await Promise.all([
      page.waitForResponse(r => new URL(r.url()).pathname === '/api/ai/transcribe', { timeout: 45000 }),
      box.getByRole('button',{name:'RICONOSCI',exact:true}).click(),
    ]);
    assert.equal(response.status(), 200, `Route di trascrizione: HTTP ${response.status()}`);
    const json = await response.json();
    assert.equal(json.text, '2', `Risposta del servizio alla cifra sintetica: ${JSON.stringify(json.text)}`);
    await box.locator('.clone-correct-answer').waitFor({timeout: 30000});
    assert.equal(observed.auth, 200, 'La sessione anonima reale non si è avviata');
    assert.equal(observed.vision, 200);
    assert.deepEqual(observed.body, { bias: 'cifra', kind: 'ink', image: 'PNG' });
    console.log('PASS terza pagina completa: sessione anonima reale, route IA reale e risposta verificata; 2 sintetico, nessun nome o soluzione trasmessa.');
  } finally { await context.close(); await browser.close(); }
})().catch(error => { console.error(error.stack || error); process.exitCode = 1; });

