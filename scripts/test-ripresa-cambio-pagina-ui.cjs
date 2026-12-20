/* Collaudo del 20/12/2026 — RIPRESA DEL CALCOLO dopo un cambio di pagina del blog.
 * «Se inavvertitamente uno studente che sta usando l'app nel mio blog dovesse andare in una nuova pagina del mio blog, permetti allo
 * studente di poter tornare indietro e riprendere il calcolo esattamente da dove si trova.»
 *
 * Con la cornice vera (Codice 2) in una pagina che imita il blog (browser senza «bfcache»: al ritorno la pagina viene ricaricata, il caso più
 * difficile), si controlla che:
 *  A) lavoro → altra pagina del blog → pulsante «indietro»: la terza pagina ricompare con la stessa equazione, il box 1 già svolto e nel
 *     box 2 il valore che stava scrivendo (e la soluzione mostrata, se era aperta);
 *  B) il pulsante RICARICA della cornice dopo il ritorno ricomincia dalla prima pagina;
 *  C) arrivare di nuovo al post con un normale collegamento (non «indietro») ricomincia dalla prima pagina;
 *  D) F5 sulla pagina del blog ricomincia dalla prima pagina;
 *  E) il lavoro di un'altra scheda non si mescola: una scheda nuova parte dalla prima pagina.
 * IA simulata, dati fittizi. Non certifica telefoni fisici. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { mockIA } = require('./mock-ia.cjs');
const { avviaServer, trovaFrame } = require('./cornice-prova.cjs');

const APP = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const OUT = '/home/user/widget-equazioni-check/ripresa';
fs.mkdirSync(OUT, { recursive: true });

async function apriEsercizio(frame) {
  await frame.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
  await frame.getByLabel('Cognome', { exact: true }).fill('Fittizio');
  await frame.getByLabel('Nome', { exact: true }).fill('Prova');
  await frame.getByRole('button', { name: 'ENTRA', exact: true }).click();
  await frame.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
  const campo = frame.getByLabel('Notazione da tastiera');
  await campo.waitFor();
  await campo.fill('x^2-5*x+6=0');
  await frame.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
  await frame.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
}

async function rispondiBox1(frame) {
  const box1 = frame.locator('[data-box="1"]');
  await box1.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
  await box1.getByLabel('Digita il valore da tastiera').fill('1');
  await box1.getByLabel('Digita il valore da tastiera').press('Enter');
  await box1.locator('.clone-pill-after').waitFor({ timeout: 15000 });
}

const stato = frame => frame.evaluate(() => ({
  benvenuto: !!document.querySelector('[data-student-field="cognome"]'),
  terzaPagina: !!document.querySelector('[data-box]'),
  equazione: (document.querySelector('.clone-original-equation')?.innerText || '').replace(/\s+/g, ' ').trim(),
  completati: document.querySelectorAll('[data-box] .clone-pill-after').length,
}));

async function attendiBenvenuto(page) {
  const frame = await trovaFrame(page, APP);
  await frame.locator('[data-student-field="cognome"]').waitFor({ timeout: 60000 });
  const s = await stato(frame);
  assert(s.benvenuto && !s.terzaPagina, 'doveva ripartire dalla prima pagina');
  return frame;
}

(async () => {
  const server = await avviaServer(APP);
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await mockIA(ctx);
  const page = await ctx.newPage();
  const errori = [];
  page.on('pageerror', e => errori.push(String(e)));
  const esiti = [];
  try {
    // ───── A) lavoro → altra pagina → «indietro» ─────
    await page.goto(server.base + 'post', { waitUntil: 'domcontentloaded' });
    let frame = await trovaFrame(page, APP);
    assert(!/ripresa=1/.test(frame.url()), 'apertura normale: la cornice non deve chiedere la ripresa');
    await apriEsercizio(frame);
    await rispondiBox1(frame);
    const box2 = frame.locator('[data-box="2"]');
    await box2.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click();
    await box2.getByLabel('Digita il valore da tastiera').fill('5');
    await box2.getByRole('button', { name: /MOSTRA SOLUZIONE/ }).first().click();
    await page.waitForTimeout(700);
    const prima = await stato(frame);
    assert(prima.terzaPagina && prima.completati === 1 && prima.equazione, `stato di partenza inatteso: ${JSON.stringify(prima)}`);
    await page.screenshot({ path: `${OUT}/A1-prima-di-uscire.png` });

    await page.click('#vai-altra');
    await page.locator('#titolo-altra').waitFor();
    await page.goBack({ waitUntil: 'domcontentloaded' });
    frame = await trovaFrame(page, APP);
    assert(/ripresa=1/.test(frame.url()), `dopo «indietro» la cornice deve chiedere la ripresa: ${frame.url()}`);
    await frame.locator('[data-box="2"]').waitFor({ timeout: 60000 });
    await frame.waitForTimeout(600);
    const dopo = await stato(frame);
    assert.equal(dopo.equazione, prima.equazione, 'equazione diversa dopo il ritorno');
    assert.equal(dopo.completati, prima.completati, 'box svolti diversi dopo il ritorno');
    const box2b = frame.locator('[data-box="2"]');
    assert.equal(await box2b.getByLabel('Digita il valore da tastiera').inputValue(), '5', 'il valore che stava scrivendo nel box 2 non è tornato');
    assert((await box2b.innerText()).includes('NASCONDI SOLUZIONE'), 'la soluzione che era aperta nel box 2 non è tornata aperta');
    await page.screenshot({ path: `${OUT}/A2-dopo-il-ritorno.png` });
    esiti.push('A) «indietro» riprende: stessa equazione, box 1 svolto, valore nel box 2 e soluzione aperta');

    // ───── B) RICARICA della cornice → prima pagina ─────
    await page.locator('.lf-reload').click();
    await page.waitForTimeout(500);
    frame = await attendiBenvenuto(page);
    esiti.push('B) RICARICA della cornice ricomincia dalla prima pagina');

    // ───── C) normale collegamento al post (non «indietro») → prima pagina ─────
    await apriEsercizio(frame);
    await rispondiBox1(frame);
    await page.waitForTimeout(500);
    await page.click('#vai-altra');
    await page.locator('#titolo-altra').waitFor();
    await page.click('#torna-al-post');
    await page.locator('.lf-cornice').waitFor();
    frame = await attendiBenvenuto(page);
    assert(!/ripresa=1/.test(frame.url()), 'un collegamento normale non deve chiedere la ripresa');
    esiti.push('C) un normale collegamento al post ricomincia dalla prima pagina');

    // ───── D) F5 → prima pagina ─────
    await apriEsercizio(frame);
    await rispondiBox1(frame);
    await page.waitForTimeout(500);
    await page.reload({ waitUntil: 'domcontentloaded' });
    frame = await attendiBenvenuto(page);
    esiti.push('D) F5 ricomincia dalla prima pagina');

    // ───── E) una scheda nuova non eredita il lavoro dell'altra ─────
    await apriEsercizio(frame);
    await rispondiBox1(frame);
    await page.waitForTimeout(500);
    const page2 = await ctx.newPage();
    await page2.goto(server.base + 'post', { waitUntil: 'domcontentloaded' });
    await attendiBenvenuto(page2);
    await page2.close();
    esiti.push('E) una scheda nuova parte dalla prima pagina');

    assert.deepEqual(errori, [], `errori JS: ${errori.join(' | ')}`);
  } finally {
    await browser.close();
    server.close();
  }
  console.log(`PASS ripresa del calcolo dopo il cambio di pagina del blog: ${esiti.join('; ')}.`);
})().catch(e => { console.error(e.stack || e); process.exit(1); });
