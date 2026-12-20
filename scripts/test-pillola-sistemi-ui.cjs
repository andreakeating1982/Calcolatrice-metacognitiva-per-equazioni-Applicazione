/* Collaudo nel browser del 19/12/2026 — SISTEMI: la pillola BIANCA di OGNI box riporta sempre TUTTE le equazioni del sistema.
 *
 * Richiesta dell'utente: «Quando bisogna risolvere un sistema (preferibilmente col metodo della sostituzione) nella pillola bianca
 * riporta sempre ENTRAMBI i membri del sistema (anche se i calcoli vengono svolti solo in uno dei due membri) in modo che l'utente
 * possa ricopiare sul quaderno tutto il contenuto della pillola bianca mettendovi sempre i due membri del sistema».
 *
 * La prova costruisce davvero l'esercizio nell'app (IA simulata, dati fittizi, nessuna scrittura nel database), risponde a OGNI box
 * con il valore atteso e, in ciascun box, legge dal DOM la formula mostrata dalla pillola bianca:
 *   • PRIMA della risposta: una graffa «\begin{cases}…» con almeno tante righe quante sono le equazioni del sistema, con il calcolo
 *     da svolgere in rosso (#C81E1E) e la pillola dentro lo schermo;
 *   • DOPO la risposta: la parte in alto resta com'era e il «passaggio da copiare» è anch'esso una graffa con tutte le righe;
 *   • nessun errore KaTeX e nessun errore di pagina.
 * Sistemi provati: sostituzione semplice, quadratico, con frazioni (denominatore comune), a tre incognite, per riduzione, triangolare
 * a tre incognite nei reali e nei complessi. Larghezze: 390 (telefono), 716, 1280.
 * Non certifica telefoni fisici né lettori di schermo. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { mockIA } = require('./mock-ia.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = process.env.SYS_UI_OUTPUT || '/home/user/widget-equazioni-check/pillola-sistemi';
const key = 'widget-equazioni-calcoli-v2';
const RED = 'rgb(200, 30, 30)';
fs.mkdirSync(out, { recursive: true });

/** Le graffe «\begin{cases}…\end{cases}» di una formula, ciascuna con le sue righe di primo livello:
 *  gli ambienti annidati (alignedat/aligned/array) valgono UNA riga, come nel quaderno. */
function caseBlocks(latex) {
  const flat = latex.replace(/\\begin\{(alignedat|aligned|array)\}(?:\{[^}]*\})?[\s\S]*?\\end\{\1\}/g, 'N');
  const blocks = [];
  for (const m of flat.matchAll(/\\begin\{cases\}([\s\S]*?)\\end\{cases\}/g)) blocks.push(m[1].split('\\\\').map(r => r.trim()).filter(Boolean));
  return blocks;
}

const SCENARI = [
  { name: 'sostituzione-semplice', width: 390, equation: 'x+y=5; x-y=1', rows: 2, shots: [1, 4] },
  { name: 'sostituzione-quadratica', width: 390, equation: 'x^2+y^2=25; x-y=1', rows: 2, shots: [1, 5] },
  { name: 'sostituzione-frazioni', width: 716, equation: 'x/2+y/3=2; x-y=1', rows: 2, shots: [1, 3] },
  { name: 'tre-incognite', width: 390, equation: '2*x+y+z=7; x+3*y+2*z=13; 3*x+2*y+z=10', rows: 3, shots: [1, 6] },
  { name: 'riduzione', width: 1280, equation: 'x^2+y^2=5; x^2-y^2=3', rows: 2, shots: [1, 10] },
  { name: 'triangolare-reali', width: 390, equation: 'x^2+y^2+z^2=3; y=x; z=x', rows: 3, shots: [1] },
  { name: 'triangolare-complessi', width: 390, equation: 'x^2+1=0; y=x^2; z=x', rows: 3, domain: 'complex', shots: [1] },
];

async function scenario(browser, { name, width, equation, rows, domain = 'real', shots = [] }) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: width < 600, isMobile: width < 600 });
  await mockIA(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  try {
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 45000 });
    await page.getByLabel('Cognome', { exact: true }).fill('Fittizio');
    await page.getByLabel('Nome', { exact: true }).fill('Prova');
    await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
    await page.getByTestId('select-modalita-box').waitFor({ timeout: 30000 });
    if (domain === 'complex') await page.getByTestId('select-insieme-soluzioni').selectOption('complex');
    await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click({ timeout: 30000 });
    await page.getByLabel('Notazione da tastiera').fill(equation);
    await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click({ timeout: 30000 });
    await page.locator('[data-box="1"]').waitFor({ timeout: 60000 });
    await page.waitForFunction(({ key }) => { try { return JSON.parse(sessionStorage.getItem(key)).answers.length === 0; } catch { return false; } }, { key }, { timeout: 20000 });
    const steps = (await page.evaluate(k => JSON.parse(sessionStorage.getItem(k)), key)).exercise.steps;
    assert(steps.length >= 3, `${name}: percorso troppo corto (${steps.length} box)`);

    let checks = 0;
    for (let i = 0; i < steps.length; i++) {
      const tag = `${name} #${i + 1} «${steps[i].title}»`;
      const box = page.locator(`[data-box="${i + 1}"]`);
      await box.locator(`[data-testid="risposta-box-${i + 1}"]`).waitFor({ timeout: 30000 });
      assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(), 0, `${tag}: il passaggio da copiare non c'è prima della risposta`);
      const outer = box.locator('[data-testid="pillola-equazione-calcolo"]');
      assert.equal(await outer.count(), 1, `${tag}: deve esserci UNA pillola bianca già prima della risposta`);
      const top = outer.locator('.math-content').first();

      // ---------- PRIMA della risposta ----------
      const preLatex = await top.getAttribute('aria-label');
      const preBlocks = caseBlocks(preLatex || '');
      assert(preBlocks.length >= 1, `${tag}: prima della risposta manca la graffa del sistema → ${preLatex}`);
      for (const b of preBlocks) assert(b.length >= rows, `${tag}: prima della risposta la graffa ha ${b.length} righe invece di ${rows} → ${preLatex}`);
      const red = await top.evaluate((el, RED) => [...el.querySelectorAll('*')].filter(n => getComputedStyle(n).color === RED).length, RED);
      assert(red > 0, `${tag}: il calcolo da svolgere non è evidenziato in rosso`);
      assert.equal(await outer.locator('.katex-error').count(), 0, `${tag}: errore KaTeX prima della risposta`);
      checks += 4;

      // ---------- risposta ----------
      await box.getByRole('button', { name: '✎ DIGITA IL VALORE' }).click({ timeout: 30000 });
      const input = box.getByLabel('Digita il valore da tastiera');
      await input.fill(steps[i].expected);
      await input.press('Enter');
      const after = box.locator('[data-testid="pillola-passaggio-da-copiare"]');
      await after.waitFor({ timeout: 20000 });

      // ---------- DOPO la risposta ----------
      assert.equal(await box.locator('[data-testid="pillola-equazione-calcolo"]').count(), 1, `${tag}: dopo la risposta resta UNA sola pillola bianca`);
      const stillTop = await outer.locator('.math-content').first().getAttribute('aria-label');
      assert.equal(stillTop, preLatex, `${tag}: la parte in alto non deve cambiare dopo la risposta`);
      const labels = await after.locator('.math-content').evaluateAll(els => els.map(e => e.getAttribute('aria-label') || ''));
      assert(labels.length >= 1, `${tag}: manca la formula del passaggio da copiare`);
      const postBlocks = caseBlocks(labels.join('\n'));
      assert(postBlocks.length >= 1, `${tag}: nel passaggio da copiare manca la graffa del sistema → ${labels.join(' | ')}`);
      for (const b of postBlocks) assert(b.length >= rows, `${tag}: nel passaggio da copiare la graffa ha ${b.length} righe invece di ${rows} → ${labels.join(' | ')}`);
      assert.equal(await outer.locator('.katex-error').count(), 0, `${tag}: errore KaTeX dopo la risposta`);
      const m = await outer.evaluate(el => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right }; });
      assert(m.right <= width + 1 && m.left >= -1, `${tag}: la pillola esce dallo schermo (${Math.round(m.left)}…${Math.round(m.right)} su ${width})`);
      checks += 6;

      if (shots.includes(i + 1)) { await outer.scrollIntoViewIfNeeded(); await page.waitForTimeout(400); await outer.screenshot({ path: `${out}/${name}-box-${i + 1}.png` }); }
    }
    assert.equal(errors.length, 0, `${name}: errori di pagina ${errors.join(' | ')}`);
    console.log(`  ok ${name.padEnd(26)} ${String(steps.length).padStart(2)} box, ${rows} equazioni per graffa, ${checks} controlli (larghezza ${width})`);
    return { boxes: steps.length, checks };
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  let boxes = 0, checks = 0;
  try {
    for (const s of SCENARI) { const r = await scenario(browser, s); boxes += r.boxes; checks += r.checks; }
  } finally { await browser.close(); }
  console.log(`PASS pillola bianca dei sistemi nel browser: ${SCENARI.length} sistemi, ${boxes} box, ${checks} controlli — sempre tutte le equazioni, prima e dopo la risposta.`);
})().catch(e => { console.error(e); process.exit(1); });
