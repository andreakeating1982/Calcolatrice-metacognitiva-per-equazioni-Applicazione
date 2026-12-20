/* Collaudo del 18/12/2026 sulla TERZA pagina (svolgimento dell'equazione).
 *
 * Richieste dell'utente (foto «CORRETTO AL PRIMO TENTATIVO» e foto «distanzia»):
 *  1) non si indicano più i tentativi: dopo una risposta corretta il box NON scrive «CORRETTO AL PRIMO TENTATIVO» né «CORRETTO DOPO N TENTATIVI»
 *     (né al primo colpo né dopo un errore). Il numero resta solo come dato interno (data-attempts); la schermata finale e il PDF non lo mostrano
 *     più (vedi test-esito-finale-ui.cjs).
 *     Restano «SOLUZIONE CONSULTATA» (e «COMPLETATO AUTOMATICAMENTE», già provata in test-completa-esercizio-ui), che non contano i tentativi.
 *  2) pagina più ariosa: ogni spazio FRA gli elementi (intestazione, banner, titolo, equazione, titolo del passaggio, box, pillola, operazione,
 *     istruzione, risposta, risultato finale) è quello di prima × 1,6 (--p3-k), uguale prima e dopo la risposta, su telefono, tablet e desktop;
 *  3) (tolto il 20/12/2026: lo schermo intero non esiste più, gli spazi sono ×1,6 a ogni larghezza).
 * Chromium, dati fittizi e IA simulata: non certifica screen reader o telefoni fisici. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { mockIA } = require('./mock-ia.cjs');
const { assertEsito } = require('./esito-box.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check/aria-terza-pagina-test';
const KEY = 'widget-equazioni-calcoli-v2';
fs.mkdirSync(out, { recursive: true });

/* spazi attesi (px CSS) = valori di prima × 1,6; tolleranza 1 px */
const K = 1.6;
const EXPECT = {
  headerBanner: 12 * K, bannerTitle: 18 * K, titleEquation: 10 * K, equationSteps: 18 * K, h3Card: 10 * K,
  numPill: 10 * K, pillOp: 12 * K, opPrompt: 10 * K,
};
const near = (v, e, tol = 1) => typeof v === 'number' && Math.abs(v - e) <= tol;

async function reach3(page, eq) {
  await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
  await page.getByLabel('Cognome', { exact: true }).fill('COLLAUDO');
  await page.getByLabel('Nome', { exact: true }).fill('TEST');
  await page.getByLabel('Data', { exact: true }).fill('18/12/2026');
  await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
  await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
  const field = page.getByLabel('Notazione da tastiera');
  await field.waitFor({ timeout: 30000 });
  await field.fill(eq);
  await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
  await page.locator('[data-box="1"]').waitFor({ timeout: 60000 });
  await page.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
}
async function type(page, i, value, expectOk = true) {
  const box = page.locator(`[data-box="${i}"]`);
  const open = box.getByRole('button', { name: '✎ DIGITA IL VALORE' });
  if (await open.count()) await open.click({ timeout: 30000 });
  const input = box.getByLabel('Digita il valore da tastiera');
  await input.fill(value);
  await input.press('Enter');
  if (expectOk) await box.locator('.clone-correct-answer').waitFor({ timeout: 30000 });
  return box;
}
const expectedValues = page => page.evaluate(k => JSON.parse(sessionStorage.getItem(k)).exercise.steps.map(s => s.expected), KEY);

/** Spazi con nome fra gli elementi della terza pagina (box 1). */
function gaps(page) {
  return page.evaluate(() => {
    const q = s => document.querySelector(s);
    const gap = (a, b) => (a && b) ? Math.round((b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) * 10) / 10 : null;
    const card = q('[data-box="1"]'), ctx = card.querySelector('.clone-step-context');
    const pill = ctx.querySelector('.clone-context-pill'), after = pill.querySelector('.clone-pill-after');
    const head = pill.querySelector(':scope > .math-content');
    const content = q('.clone-exercise-content');
    return {
      k: getComputedStyle(content).getPropertyValue('--p3-k').trim(),
      headerBanner: gap(q('.clone-student-header'), q('.clone-total-boxes-banner')),
      bannerTitle: gap(q('.clone-total-boxes-banner'), q('.clone-original-title')),
      titleEquation: gap(q('.clone-original-title'), q('.clone-original-equation')),
      equationSteps: gap(q('.clone-original-equation'), q('.clone-steps')),
      h3Card: gap(card.parentElement.querySelector('h3'), card),
      numPill: gap(ctx.querySelector('.clone-box-number'), pill),
      pillOp: gap(pill, ctx.querySelector('.clone-step-operation')),
      opPrompt: gap(ctx.querySelector('.clone-step-operation'), ctx.querySelector('.clone-step-prompt')),
      below: gap(ctx, card.querySelector('.clone-correct-answer') || card.querySelector('.clone-step-answer-col')),
      solved: !!card.querySelector('.clone-correct-answer'),
      pillInner: (after && head) ? Math.round((after.getBoundingClientRect().top - head.getBoundingClientRect().bottom) * 10) / 10 : null,
      stepsFinal: q('.clone-final') ? gap(q('.clone-steps'), q('.clone-final')) : null,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
}
function checkAria(g, name) {
  for (const [key, exp] of Object.entries(EXPECT)) assert(near(g[key], exp), `${name}: spazio «${key}» = ${g[key]} px, atteso ${exp.toFixed(1)} px (prima ${(exp / K).toFixed(0)} px)`);
  assert.equal(g.k, '1.6', `${name}: fattore di spaziatura`);
  const belowExp = g.solved ? 10 * K : 18 * K;
  assert(near(g.below, belowExp), `${name}: spazio sotto il contesto = ${g.below} px, atteso ${belowExp.toFixed(1)} px (${g.solved ? 'risposta verde' : 'lavagna'})`);
  if (g.solved) assert(g.pillInner === null || g.pillInner >= 15, `${name}: spazio dentro la pillola ${g.pillInner} px`);
  assert(g.overflow <= 1, `${name}: overflow orizzontale ${g.overflow}`);
}

async function scenario(browser, { name, width, height = 1800, dpr = 1, mobile = false }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile });
  await mockIA(context);
  const errors = [];
  const results = {};
  try {
    /* --- A) risposta giusta al primo colpo: nessuna scritta, dato = 1; spazi prima e dopo la risposta --- */
    let page = await context.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    await reach3(page, '3x+2x-1=0');
    const active = await gaps(page);
    checkAria(active, `${name} box attivo`);
    const ex = await expectedValues(page);
    const box = await type(page, 1, ex[0]);
    await assertEsito(box, 1, `${name} primo colpo`);
    const solved = await gaps(page);
    checkAria(solved, `${name} box risolto`);
    assert(near(active.pillOp, solved.pillOp, 1), `${name}: distanza pillola→operazione diversa prima (${active.pillOp}) e dopo (${solved.pillOp}) la risposta`);
    assert(near(active.numPill, solved.numPill, 1), `${name}: distanza numero→pillola diversa prima e dopo la risposta`);
    assert(near(solved.stepsFinal, 22 * K), `${name}: spazio fra l'ultimo box e il risultato finale = ${solved.stepsFinal} px`);
    await page.screenshot({ path: `${out}/${name}-risolto.png` });
    results.primoColpo = { active, solved };
    await page.close();

    /* --- B) un errore e poi la risposta giusta: nessuna scritta, data-attempts = 2 e la schermata finale NON giudica i tentativi --- */
    page = await context.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    await reach3(page, '3x+2x-1=0');
    const ex2 = await expectedValues(page);
    await type(page, 1, '9x', false);
    await page.locator('[data-box="1"]').getByRole('status').filter({ hasText: /non torna ancora/i }).waitFor({ timeout: 15000 });
    assert.equal(await page.locator('[data-box="1"] .clone-correct-answer').count(), 0, `${name}: risposta sbagliata accettata`);
    const box2 = await type(page, 1, ex2[0]);
    await assertEsito(box2, 2, `${name} dopo un errore`);
    await page.getByRole('button', { name: 'CONTINUA', exact: true }).click();
    await page.locator('.clone-download').waitFor({ timeout: 30000 });
    const fin = await page.locator('.clone-feedback-card').innerText();
    assert(!/primo colpo|stell|ECCELLENTE|OTTIMO LAVORO|\bBENE!|CONTINUA A ESERCITARTI|\d+\s+su\s+\d+/i.test(fin), `${name}: la schermata finale non deve più giudicare i tentativi: «${fin.slice(0, 200)}»`);
    assert.equal(await page.locator('.clone-stars').count(), 0, `${name}: stelle ancora presenti`);
    await page.getByRole('button', { name: 'RIVEDI I PASSAGGI' }).click();
    await assertEsito(page.locator('[data-box="1"]'), 2, `${name} dopo RIVEDI I PASSAGGI`);
    await page.close();

    /* --- C) soluzione consultata: la scritta resta, perché non conta i tentativi --- */
    page = await context.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    await reach3(page, '3x+2x-1=0');
    const ex3 = await expectedValues(page);
    await page.locator('[data-box="1"]').getByRole('button', { name: 'MOSTRA SOLUZIONE', exact: true }).click();
    const box3 = await type(page, 1, ex3[0]);
    assert.equal(await box3.locator('.clone-correct-answer').getAttribute('data-revealed'), '1', `${name}: soluzione consultata non registrata`);
    assert.match(await box3.locator('.clone-answer-result').innerText(), /^SOLUZIONE CONSULTATA$/, `${name}: scritta SOLUZIONE CONSULTATA`);
    assert.doesNotMatch(await box3.innerText(), /TENTATIV/i, `${name}: nessuna scritta sui tentativi`);
    await page.close();

    assert.deepEqual(errors, [], `${name}: errori JavaScript`);
  } finally {
    await context.close();
  }
  console.log(`PASS ${name}: nessuna scritta sui tentativi (dato interno conservato, schermata finale senza stelle né punteggio, «SOLUZIONE CONSULTATA» resta) e spazi ×1,6 uguali prima e dopo la risposta${width >= 900 ? '; schermo intero compatto invariato' : ''}.`, JSON.stringify({ attivo: results.primoColpo.active, risolto: { ...results.primoColpo.solved } }).slice(0, 600));
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    await scenario(browser, { name: 'telefono-390', width: 390, height: 1800, mobile: true });
    await scenario(browser, { name: 'tablet-766-125', width: 766, height: 1800, dpr: 1.25 });
    await scenario(browser, { name: 'desktop-1280', width: 1280, height: 1000 });
  } finally { await browser.close(); }
})().catch(error => { console.error(error.stack || error); process.exit(1); });
