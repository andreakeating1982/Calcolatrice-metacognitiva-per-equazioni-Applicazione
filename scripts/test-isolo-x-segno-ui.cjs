/** Collaudo Playwright UI + PDF: il box «Isolo la x» per le equazioni con coefficiente NEGATIVO e quoziente irriducibile
 * (−3x = −4, −3x = 4, −9x = −8, −5x = 2), per le forme con frazioni che si riducono a queste (−(3/4)x = −1, −3x/4 = 1)
 * e per quelle con coefficiente ±1 e termine noto frazionario (−x = 3/4, 3/4 = −x, 0 = −x + 3/4, −1·x = 1/2, x/2 + −1 = 0), che prima restavano a 0 box.
 *
 * Scelta dell'utente del 17/12/2026: «il box «Isolo la x» anche per −3x = −4 e simili» (prima: 0 box, nessun conto per lo studente).
 * Su telefono (390 px) la prova verifica che:
 *  - il banner dichiari 1 box in totale e non compaia nessun secondo box (né un «Moltiplico per M» in più con le frazioni);
 *  - il box mostri l'equazione da risolvere e l'istruzione giusta («Divido entrambi i membri…», oppure «Porto il termine noto…» se il termine noto sta con la x);
 *  - una risposta che perde il segno (4/3 al posto di −4/3, o il contrario) non venga accettata: nessuna pillola, nessuna soluzione anticipata;
 *  - la risposta giusta apra la pillola con la formula e i segni (x = (−4 − 0)/(−3) = 4/3), preceduta dalla moltiplicazione per il denominatore quando c'è;
 *  - dopo CONTINUA il PDF contenga l'equazione e UNA pillola identica a quella vista, il risultato in marrone e nessuna verifica;
 *  - nessuna frazione sia annidata dentro un'altra nella pillola, nessun overflow orizzontale, nessun errore JavaScript. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { mockIA } = require('./mock-ia.cjs');
const { capturePrintedPdf } = require('./cattura-pdf-test.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check/isolo-x-segno-ui';
fs.mkdirSync(out, { recursive: true });

const noSpace = s => String(s || '').replace(/\s+/g, '');
/** toglie i colori della pillola rossa: {\color{#C81E1E}-3}x → -3x */
const noColor = s => String(s || '').replace(/\\(?:text)?color\{[^}]*\}/g, '').replace(/[{}]/g, m => m);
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
const DIVIDE = /DIVIDO ENTRAMBI I MEMBRI PER IL COEFFICIENTE DELLA X E SCRIVO IL VALORE DI X/i;
const CARRY = /PORTO IL TERMINE NOTO A DESTRA CAMBIANDOLO DI SEGNO E ISOLO LA X/i;
/* equazione digitata · equazione mostrata nel box · valore giusto · risposta col segno perso · fine della pillola · moltiplicazione per il denominatore? · istruzione */
const cases = [
  { slug: 'meno-tre-meno-quattro', eq: '-3*x=-4', op: '-3x=-4', right: '4/3', wrong: '-4/3', pillEnd: 'x=\\dfrac{-4-0}{-3}=\\frac{4}{3}', multiplied: false, prompt: DIVIDE },
  { slug: 'meno-tre-quattro', eq: '-3*x=4', op: '-3x=4', right: '-4/3', wrong: '4/3', pillEnd: 'x=\\dfrac{4-0}{-3}=-\\frac{4}{3}', multiplied: false, prompt: DIVIDE },
  { slug: 'meno-nove-meno-otto', eq: '-9*x=-8', op: '-9x=-8', right: '8/9', wrong: '-8/9', pillEnd: 'x=\\dfrac{-8-0}{-9}=\\frac{8}{9}', multiplied: false, prompt: DIVIDE },
  { slug: 'meno-cinque-due', eq: '-5*x=2', op: '-5x=2', right: '-2/5', wrong: '2/5', pillEnd: 'x=\\dfrac{2-0}{-5}=-\\frac{2}{5}', multiplied: false, prompt: DIVIDE },
  { slug: 'termine-noto-da-portare', eq: '-7*x+1=0', op: '-7x+1=0', right: '1/7', wrong: '-1/7', pillEnd: 'x=\\dfrac{-1}{-7}=\\frac{1}{7}', multiplied: false, prompt: CARRY },
  { slug: 'meno-tre-quarti', eq: '-(3/4)*x=-1', op: '-3x=-4', right: '4/3', wrong: '-4/3', pillEnd: 'x=\\dfrac{-4-0}{-3}=\\frac{4}{3}', multiplied: true, prompt: DIVIDE },
  { slug: 'meno-x-tre-quarti', eq: '-x=3/4', op: '-4x=3', right: '-3/4', wrong: '3/4', pillEnd: 'x=\\dfrac{3-0}{-4}=-\\frac{3}{4}', multiplied: true, prompt: DIVIDE },
  { slug: 'meno-x-meno-sei-quinti', eq: '-x=-6/5', op: '-5x=-6', right: '6/5', wrong: '-6/5', pillEnd: 'x=\\dfrac{-6-0}{-5}=\\frac{6}{5}', multiplied: true, prompt: DIVIDE },
  { slug: 'meno-uno-per-x', eq: '-1*x=1/2', op: '-2x=1', right: '-1/2', wrong: '1/2', pillEnd: 'x=\\dfrac{1-0}{-2}=-\\frac{1}{2}', multiplied: true, prompt: DIVIDE },
  { slug: 'tre-quarti-uguale-meno-x', eq: '3/4=-x', op: '3=-4x', right: '-3/4', wrong: '3/4', pillEnd: 'x=\\dfrac{-3}{4}=-\\frac{3}{4}', multiplied: true, prompt: CARRY },
  { slug: 'zero-uguale-meno-x-piu-tre-quarti', eq: '0=-x+3/4', op: '0=-4x+3', right: '3/4', wrong: '-3/4', pillEnd: 'x=\\dfrac{3-0}{4}=\\frac{3}{4}', multiplied: true, prompt: CARRY },
  { slug: 'doppio-segno', eq: 'x/2+-1=0', op: 'x-2=0', right: '2', wrong: '-2', pillEnd: 'x=2', multiplied: true, prompt: CARRY },
  { slug: 'meno-tre-su-quattro', eq: '-3*x/4=1', op: '-3x=4', right: '-4/3', wrong: '4/3', pillEnd: 'x=\\dfrac{4-0}{-3}=-\\frac{4}{3}', multiplied: true, prompt: DIVIDE },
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

  // un solo box, annunciato dal banner: nessun secondo box e nessun «Moltiplico per M» in più
  const banner = (await page.getByTestId('totale-box-ia').first().innerText()).replace(/\s+/g, ' ');
  assert(/IN 1 BOX IN TOTALE/i.test(banner), `${c.slug}: il banner deve dire 1 box in totale: «${banner}»`);
  assert.equal(await page.locator('[data-box="2"]').count(), 0, `${c.slug}: compare un secondo box`);
  const boxText = (await box.innerText()).replace(/\s+/g, ' ');
  assert(!/MOLTIPLICO PER \d+ ·|TERMINE NOTO −?\d+ PER \d+: CALCOLO/i.test(boxText), `${c.slug}: non deve esserci il box «Moltiplico per M»: «${boxText.slice(0, 300)}»`);
  assert(c.prompt.test(boxText), `${c.slug}: istruzione del box non trovata: «${boxText.slice(0, 400)}»`);

  // l'equazione da risolvere è nel box; prima della risposta nessuna pillola
  const opTex = noSpace(noColor(await box.getByTestId('operazione-box').locator('annotation[encoding="application/x-tex"]').first().textContent()));
  assert.equal(opTex, c.op, `${c.slug}: equazione mostrata nel box`);
  assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(), 0, `${c.slug}: pillola prima della risposta`);

  // il segno perso non torna: nessuna pillola, nessuna soluzione anticipata
  await box.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click({ timeout: 30000 });
  const input = box.getByLabel('Digita il valore da tastiera');
  await input.fill(c.wrong);
  await input.press('Enter');
  await box.getByRole('status').filter({ hasText: /non torna ancora/i }).waitFor({ timeout: 15000 });
  assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(), 0, `${c.slug}: pillola dopo risposta errata`);

  // risposta giusta: compare la pillola con la formula e i segni
  await input.fill(c.right);
  await input.press('Enter');
  const pill = box.locator('[data-testid="pillola-passaggio-da-copiare"]');
  await pill.waitFor({ timeout: 20000 });
  const pillTex = noSpace(await pill.locator('annotation[encoding="application/x-tex"]').first().textContent());
  assert(pillTex.endsWith(c.pillEnd) || pillTex.endsWith(c.pillEnd + '\\end{gathered}'), `${c.slug}: la pillola deve finire con ${c.pillEnd}: ${pillTex}`);
  if (c.multiplied) assert(/\\left\[/.test(pillTex) && /\\cdot/.test(pillTex) && pillTex.includes(c.op), `${c.slug}: la pillola deve mostrare la moltiplicazione e l'equazione ${c.op}: ${pillTex}`);
  else assert(!/\\left\[/.test(pillTex), `${c.slug}: nessuna moltiplicazione per il denominatore attesa: ${pillTex}`);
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
  console.log(`PASS ${c.slug}: ${c.eq} → 1 box «${c.op}», segno perso respinto, pillola con la formula, PDF con una sola pillola.`);
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const c of cases) await scenario(browser, c);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
