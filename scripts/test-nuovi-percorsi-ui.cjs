/** Collaudo Playwright UI + PDF dei percorsi aggiunti il 17/12/2026, su telefono (390 px):
 *  - sistemi «delegati» risolti per SOSTITUZIONE: x³ = y ; y = 8  (1 box) e  y = x² ; y = x³  (2 box);
 *  - frazione algebrica per un polinomio, prima annidata: (x + 1)/2 · (x + 1) = x  → si moltiplica per 2 e restano 3 box a numeri interi;
 *  - radice con frazioni dentro: √(2x/3 + 1) = x/3 (5 box, senza frazioni annidate).
 * Per ogni esercizio la prova verifica che:
 *  - il banner dichiari il numero giusto di box in totale;
 *  - una risposta sbagliata nel primo box non venga accettata (nessuna pillola, nessuna soluzione anticipata);
 *  - ogni risposta giusta apra la pillola e non compaia nessuna frazione dentro un'altra frazione;
 *  - la prima pillola mostri «ricavo l'incognita» (sistemi) oppure la moltiplicazione per il denominatore comune (frazioni);
 *  - dopo CONTINUA il PDF contenga l'equazione e UNA pillola per box, identiche a quelle viste, il risultato in marrone e nessuna verifica;
 *  - nessun overflow orizzontale e nessun errore JavaScript. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { mockIA } = require('./mock-ia.cjs');
const { capturePrintedPdf } = require('./cattura-pdf-test.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check/nuovi-percorsi-ui';
fs.mkdirSync(out, { recursive: true });

const noSpace = s => String(s || '').replace(/\s+/g, '');
/** true se una frazione ha un'altra frazione nel numeratore o nel denominatore (lettura delle parentesi graffe). */
function hasNestedFraction(tex) {
  const re = /\\[dt]?frac/g;
  let m;
  while ((m = re.exec(tex))) {
    let i = m.index + m[0].length;
    for (let arg = 0; arg < 2; arg++) {
      while (tex[i] === ' ') i++;
      if (tex[i] !== '{') break;
      let depth = 0, j = i;
      for (; j < tex.length; j++) { if (tex[j] === '{') depth++; else if (tex[j] === '}') { depth--; if (!depth) break; } }
      if (/\\[dt]?frac/.test(tex.slice(i, j + 1))) return true;
      i = j + 1;
    }
  }
  return false;
}

/* equazione digitata · risposte giuste, box per box · parti che la PRIMA pillola deve contenere · parti che l'ULTIMA pillola deve contenere */
const cases = [
  { slug: 'sistema-potenza', eq: 'x^3=y; y=8', answers: ['2'], first: ['y=8', 'x^{3}=8'], last: ['\\sqrt[3]{8}=2'] },
  { slug: 'sistema-parabola-cubica', eq: 'y=x^2; y=x^3', answers: ['-x+1', '1'], first: ['y=x^{2}', 'x^{2}=x^{3}'], last: ['x_{2}=1'] },
  // frazione algebrica nel sistema: si ricava y, si sostituisce, si moltiplica per (x − 1) e si arriva a x² − 4x + 4 = 0 con la condizione x ≠ 1
  { slug: 'sistema-frazione', eq: '1/(x-1)+y=3; y=x', answers: ['1', 'x^2-x', '3x-3', '-4x', '4', '0', '2'], first: ['y=x', '\\frac{1}{x-1}+x=3', 'x\\ne1'], last: ['x_{1}=\\dfrac{4+\\sqrt{0}}{2\\cdot(1)}=2'] },
  // stessa forma con Δ < 0: 6 box, nessuna soluzione reale e nessun box in più per dimostrarlo
  { slug: 'sistema-frazione-senza-soluzioni', eq: '1/(x-1)+y=2; y=x', answers: ['1', 'x^2-x', '2x-2', '-3x', '3', '-3'], first: ['y=x', '\\frac{1}{x-1}+x=2', 'x\\ne1'], last: ['\\Delta=\\left(-3\\right)^{2}-4\\cdot\\left(1\\right)\\cdot\\left(3\\right)=-3'], final: 'nessuna soluzione reale' },
  { slug: 'frazione-per-binomio', eq: '(x+1)/2*(x+1)=x', answers: ['x^2+x', 'x^2+2x+1', '0'], first: ['2\\cdot\\left[\\frac{x+1}{2}\\cdot(x+1)\\right]', '(x+1)\\cdot(x+1)=2x'], last: ['x^{2}+1=0'] },
  { slug: 'radice-con-frazioni', eq: 'sqrt(2*x/3+1)=x/3', answers: ['(1/9)*x^2', '6', '72', '3-3*sqrt(2)', '3+3*sqrt(2)'], first: [], last: ['3+3\\sqrt{2}'] },
];

async function scenario(browser, c) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true });
  await mockIA(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR ' + String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text().slice(0, 200)); });
  await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
  await page.getByLabel('Cognome', { exact: true }).fill('Fittizio');
  await page.getByLabel('Nome', { exact: true }).fill('Test');
  await page.getByLabel('Data', { exact: true }).fill('17/12/2026');
  await page.getByLabel('Classe', { exact: true }).fill('3A');
  await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
  await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
  const field = page.getByLabel('Notazione da tastiera');
  await field.waitFor({ timeout: 30000 });
  await field.fill(c.eq);
  await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
  await page.locator('[data-box="1"]').waitFor({ timeout: 60000 });

  // il banner annuncia il numero di box e non ce ne sono altri
  const total = c.answers.length;
  const banner = (await page.getByTestId('totale-box-ia').first().innerText()).replace(/\s+/g, ' ');
  assert(new RegExp(`IN ${total} BOX IN TOTALE`, 'i').test(banner), `${c.slug}: il banner deve dire ${total} box in totale: «${banner}»`);
  assert.equal(await page.locator(`[data-box="${total + 1}"]`).count(), 0, `${c.slug}: compare un box in più`);

  const visiblePills = [];
  for (let i = 1; i <= total; i++) {
    const box = page.locator(`[data-box="${i}"]`);
    await box.waitFor({ timeout: 60000 });
    await box.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click({ timeout: 30000 });
    const input = box.getByLabel('Digita il valore da tastiera');
    if (i === 1) {
      // una risposta sbagliata non viene accettata: nessuna pillola, nessuna soluzione anticipata
      await input.fill('7');
      await input.press('Enter');
      await box.getByRole('status').filter({ hasText: /non torna ancora/i }).waitFor({ timeout: 15000 });
      assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(), 0, `${c.slug}: pillola dopo risposta errata`);
    }
    await input.fill(c.answers[i - 1]);
    await input.press('Enter');
    const pill = box.locator('[data-testid="pillola-passaggio-da-copiare"]');
    await pill.waitFor({ timeout: 20000 });
    const tex = await pill.locator('annotation[encoding="application/x-tex"]').first().textContent();
    visiblePills.push(tex);
    assert(!hasNestedFraction(tex), `${c.slug}, box ${i}: frazione annidata nella pillola: ${noSpace(tex)}`);
    if (i === 1) for (const part of c.first) assert(noSpace(tex).includes(noSpace(part)), `${c.slug}: la prima pillola deve contenere ${part}: ${noSpace(tex)}`);
    if (i === total) {
      for (const part of c.last) assert(noSpace(tex).includes(noSpace(part)), `${c.slug}: l'ultima pillola deve contenere ${part}: ${noSpace(tex)}`);
      await box.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${out}/${c.slug}-ultimo-box.png` });
    }
    if (i === total && c.final) {
      await page.waitForFunction(t => document.body.innerText.toLowerCase().includes(t), c.final, { timeout: 20000 });
    }
    const overflow = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: document.documentElement.clientWidth }));
    assert(overflow.scroll <= overflow.width + 1, `${c.slug}, box ${i}: overflow orizzontale ${JSON.stringify(overflow)}`);
  }

  // CONTINUA → PDF: equazione + una pillola per box, identiche a quelle viste
  await page.getByRole('button', { name: 'CONTINUA', exact: true }).click();
  await page.locator('.clone-download').waitFor({ timeout: 30000 });
  const captured = await capturePrintedPdf(page, `${out}/${c.slug}.pdf`, page, visiblePills);
  assert.equal(captured.rows, total + 1, `${c.slug}: il PDF deve avere l'equazione e ${total} pillole`);
  assert.deepEqual(errors, [], `${c.slug}: errori JavaScript`);
  await context.close();
  console.log(`PASS ${c.slug}: ${c.eq} → ${total} box, risposta sbagliata respinta, nessuna frazione annidata, PDF con ${total} pillole identiche a quelle viste.`);
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const c of cases) await scenario(browser, c);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
