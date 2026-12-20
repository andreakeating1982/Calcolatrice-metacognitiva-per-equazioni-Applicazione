/** Collaudo Playwright UI + PDF: equazioni con una frazione che, senza il box aggiuntivo, non avrebbero alcun conto da svolgere
 * (x/7 = −1, x/2 = 0, (1/10)x = −1). Con coefficiente negativo (−(3/4)x = −1) c'è già il box «Isolo la x» con la regola dei segni:
 * vedi test-isolo-x-segno-ui.cjs.
 *
 * Scelta dell'utente del 17/12/2026: UN solo box «Moltiplico per M» sul secondo membro, con il suo segno: 7·(−1) = −7, 2·0 = 0.
 * Su telefono (390 px) la prova verifica che:
 *  - il banner dichiari 1 box in totale e non compaia nessun secondo box;
 *  - il box chieda proprio il prodotto con il segno dentro la parentesi (operazione in evidenza) e prima della risposta non mostri la pillola;
 *  - una risposta che perde il segno («7» al posto di −7) non venga accettata, senza pillola e senza anticipare la soluzione;
 *  - la risposta giusta apra la pillola con il percorso (moltiplico entrambi i membri, il denominatore si semplifica, x = risultato);
 *  - dopo CONTINUA il PDF contenga l'equazione e UNA pillola identica a quella vista, il risultato in marrone e nessuna verifica;
 *  - nessuna frazione sia annidata dentro un'altra nella pillola, nessun overflow orizzontale, nessun errore JavaScript. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { mockIA } = require('./mock-ia.cjs');
const { capturePrintedPdf } = require('./cattura-pdf-test.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check/un-box-termine-noto-ui';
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
/* equazione digitata · operazione richiesta nel box · valore giusto · risposta sbagliata tipica (il segno si perde) · soluzione */
const cases = [
  { slug: 'x-su-7', eq: 'x/7=-1', op: '7\\cdot(-1)', right: '-7', wrong: '7', solution: 'x=-7' },
  { slug: 'x-su-2-zero', eq: 'x/2=0', op: '2\\cdot0', right: '0', wrong: '2', solution: 'x=0' },
  { slug: 'un-decimo', eq: '(1/10)*x=-1', op: '10\\cdot(-1)', right: '-10', wrong: '10', solution: 'x=-10' },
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
  const box = page.locator('[data-box="1"]');
  await box.waitFor({ timeout: 60000 });

  // un solo box, annunciato dal banner, e nessun secondo box anticipato
  const banner = (await page.getByTestId('totale-box-ia').first().innerText()).replace(/\s+/g, ' ');
  assert(/IN 1 BOX IN TOTALE/i.test(banner), `${c.slug}: il banner deve dire 1 box in totale: «${banner}»`);
  assert.equal(await page.locator('[data-box="2"]').count(), 0, `${c.slug}: compare un secondo box`);

  // l'operazione in evidenza è il prodotto con il suo segno; prima della risposta nessuna pillola
  const op = noSpace(await box.getByTestId('operazione-box').locator('annotation[encoding="application/x-tex"]').first().textContent());
  assert.equal(op, c.op, `${c.slug}: operazione del box`);
  assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(), 0, `${c.slug}: pillola prima della risposta`);

  // senza il segno la risposta non torna: nessuna pillola, nessuna soluzione anticipata
  await box.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click({ timeout: 30000 });
  const input = box.getByLabel('Digita il valore da tastiera');
  await input.fill(c.wrong);
  await input.press('Enter');
  await box.getByRole('status').filter({ hasText: /non torna ancora/i }).waitFor({ timeout: 15000 });
  assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(), 0, `${c.slug}: pillola dopo risposta errata`);

  // risposta giusta: compare la pillola con il percorso
  await input.fill(c.right);
  await input.press('Enter');
  const pill = box.locator('[data-testid="pillola-passaggio-da-copiare"]');
  await pill.waitFor({ timeout: 20000 });
  const pillTex = noSpace(await pill.locator('annotation[encoding="application/x-tex"]').first().textContent());
  assert(/\\left\[/.test(pillTex) && /\\cdot/.test(pillTex), `${c.slug}: la pillola deve mostrare la moltiplicazione di entrambi i membri: ${pillTex}`);
  if (c.solution) assert(pillTex.endsWith(c.solution + '\\end{gathered}'), `${c.slug}: la pillola deve finire con ${c.solution}: ${pillTex}`);
  assert(!hasNestedFraction(pillTex), `${c.slug}: frazione annidata nella pillola: ${pillTex}`);
  const overflow = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: document.documentElement.clientWidth }));
  assert(overflow.scroll <= overflow.width + 1, `${c.slug}: overflow orizzontale ${JSON.stringify(overflow)}`);
  await box.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/${c.slug}-box1.png` });

  // CONTINUA → PDF: equazione + UNA pillola identica a quella vista
  const visiblePill = await pill.locator('annotation[encoding="application/x-tex"]').first().textContent();
  await page.getByRole('button', { name: 'CONTINUA', exact: true }).click();
  await page.locator('.clone-download').waitFor({ timeout: 30000 });
  const captured = await capturePrintedPdf(page, `${out}/${c.slug}.pdf`, page, [visiblePill]);
  assert.equal(captured.rows, 2, `${c.slug}: il PDF deve avere l'equazione e una sola pillola`);
  assert.deepEqual(errors, [], `${c.slug}: errori JavaScript`);
  await context.close();
  console.log(`PASS ${c.slug}: ${c.eq} → 1 box «${c.op}», risposta senza segno respinta, pillola, PDF con una sola pillola.`);
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const c of cases) await scenario(browser, c);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
