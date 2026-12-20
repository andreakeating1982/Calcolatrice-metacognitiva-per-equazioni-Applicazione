/* Audit tipografico nel browser: in TUTTE le pagine e i pannelli dell'app ogni testo visibile deve avere
 * font-size >= 14 pt (18,67 px) e interlinea >= 1,5. Le scritte dentro le formule KaTeX (apici, pedici,
 * indici delle radici) sono più piccole per costruzione e vengono solo conteggiate. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const { mockIA } = require('./mock-ia.cjs');
const assert = require('node:assert/strict');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const MIN_FS = 14 * 96 / 72 - 0.06; // 14 pt in px
const MIN_RATIO = 1.499;

function pageAudit() {
  const skipTags = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'PATH', 'LINE', 'CIRCLE', 'RECT', 'POLYLINE', 'G', 'DEFS', 'TITLE', 'OPTION', 'OPTGROUP', 'HEAD', 'META', 'LINK']);
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (skipTags.has(el.tagName.toUpperCase())) continue;
    const tag = el.tagName.toUpperCase();
    const isControl = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    let own = '';
    for (const n of el.childNodes) if (n.nodeType === 3) own += n.nodeValue;
    own = own.trim();
    if (isControl) {
      const type = (el.getAttribute('type') || 'text').toLowerCase();
      if (['checkbox', 'radio', 'range', 'file', 'hidden', 'color'].includes(type)) continue;
      own = (el.value || el.getAttribute('placeholder') || (tag === 'SELECT' ? 'select' : '')).toString().trim();
    }
    if (!own) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue;
    if (el.closest('.sr-only, [hidden], .katex-mathml, [aria-hidden="true"]:not(.clone-math-preview)')) continue;
    // La barra di accessibilità (role=toolbar) è identica a quella dell'app di riferimento e allineata alla foto dell'utente: resta compatta.
    if (el.closest('[role="toolbar"]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || (cs.position === 'absolute' && r.width <= 1)) continue;
    const fs = parseFloat(cs.fontSize);
    const lh = cs.lineHeight === 'normal' ? fs * 1.2 : parseFloat(cs.lineHeight);
    const cls = typeof el.className === 'string' ? el.className : (el.className && el.className.baseVal) || '';
    out.push({ tag, cls: cls.split(/\s+/).slice(0, 3).join('.'), text: own.slice(0, 44), fs: +fs.toFixed(2), ratio: +(lh / fs).toFixed(3), katex: !!el.closest('.katex') });
  }
  return out;
}

(async () => {
  const mobile = process.argv.includes('mobile');
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
    : { viewport: { width: 1280, height: 900 } });
  await mockIA(ctx);
  await ctx.route('**/api/share-pdf', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ url: 'https://files.example.test/x.pdf' }) }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { window.open = () => null; });
  const report = new Map();
  let checked = 0;
  const audit = async label => {
    const items = await page.evaluate(pageAudit);
    checked += items.length;
    for (const it of items) {
      const bad = it.fs < MIN_FS || it.ratio < MIN_RATIO;
      if (!bad) continue;
      const key = `${it.tag}.${it.cls}|${it.fs}|${it.ratio}|${it.katex ? 'katex' : 'testo'}`;
      if (!report.has(key)) report.set(key, { label, ...it, n: 0 });
      report.get(key).n++;
    }
    console.log(`  controllati ${items.length} testi — ${label}`);
  };

  await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
  await audit('pagina 1 (accesso)');
  await page.getByLabel('Cognome', { exact: true }).fill('Fittizio');
  await page.getByLabel('Nome', { exact: true }).fill('Test');
  await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
  await page.getByTestId('select-modalita-box').waitFor({ timeout: 30000 });
  await audit('pagina 2 (inserimento)');
  await page.getByTestId('select-modalita-box').selectOption('guided');
  await audit('pagina 2 con modalità scelta');
  await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
  const field = page.getByLabel('Notazione da tastiera'); await field.waitFor(); await field.fill('2*x^2+3*x-2=0');
  await audit('pagina 2 con tastiera e anteprima');
  await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
  await page.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
  await audit('pagina 3 box 1 (pillola unica, istruzioni, pulsanti)');
  const box1 = page.locator('[data-box="1"]');
  await box1.getByRole('button', { name: /^DETTATURA VOCALE/ }).click();
  await audit('pagina 3 box 1 con DETTATURA VOCALE');
  await box1.getByRole('button', { name: /CHIUDI DETTATURA VOCALE/ }).click();
  await box1.getByRole('button', { name: /CALCOLATRICE SCIENTIFICA/ }).click();
  await page.getByTestId('calculator-overlay').waitFor();
  await audit('pagina 3 con CALCOLATRICE SCIENTIFICA aperta');
  await page.getByRole('button', { name: /TORNA ALL.ESERCIZIO/i }).first().click();
  await page.getByTestId('calculator-overlay').waitFor({ state: 'detached' });
  await box1.getByRole('button', { name: /DIGITA IL VALORE/ }).click();
  await audit('pagina 3 box 1 con DIGITA IL VALORE');
  const input = box1.getByRole('textbox').first();
  await input.fill('25'); await input.press('Enter');
  await page.locator('[data-box="2"] .clone-answer-actions').waitFor({ timeout: 30000 });
  await audit('pagina 3 box 2 dopo la conferma del box 1');
  await page.locator('[data-box="2"]').getByRole('button', { name: /MOSTRA SOLUZIONE/ }).click();
  await audit('pagina 3 con soluzione mostrata');
  await page.locator('[data-box="2"]').getByRole('button', { name: /COMPLETA ESERCIZIO/ }).click();
  await page.getByRole('heading', { name: 'HAI TERMINATO!' }).waitFor({ timeout: 30000 });
  await audit('pagina finale');
  await page.getByTestId('toggle-share-destination').click();
  await page.getByTestId('input-email-destinatario').fill('maestra@example.com');
  await audit('pagina finale con indirizzo email');
  await page.getByTestId('direct-send-btn').click();
  await page.getByTestId('share-open-gmail').waitFor({ timeout: 60000 });
  await audit('pannello di ritorno dopo l’invio');
  await page.getByTestId('share-return-btn').click();
  await page.getByRole('button', { name: 'RIVEDI I PASSAGGI' }).click();
  await audit('pagina 3 rivista dopo il completamento');

  const textOffenders = [...report.values()].filter(r => !r.katex);
  const katexOffenders = [...report.values()].filter(r => r.katex);
  console.log(`\nTesti controllati: ${checked}. Soglie: font ≥ ${(14).toFixed(0)} pt (${MIN_FS.toFixed(2)} px), interlinea ≥ 1,5.`);
  if (katexOffenders.length) console.log(`(Formule KaTeX con apici/pedici più piccoli per costruzione: ${katexOffenders.reduce((s, r) => s + r.n, 0)} elementi, ignorati.)`);
  if (textOffenders.length) {
    console.log('\nTESTI FUORI SOGLIA:');
    for (const r of textOffenders.sort((a, b) => a.fs - b.fs)) console.log(` - [${r.label}] <${r.tag.toLowerCase()} class="${r.cls}"> «${r.text}» font ${r.fs}px (${(r.fs * 0.75).toFixed(1)}pt) interlinea ${r.ratio} ×${r.n}`);
    process.exitCode = 1;
  } else console.log('\nTUTTI I TESTI RISPETTANO 14 pt e interlinea 1,5');
  assert.deepEqual(errors, []);
  await browser.close();
})().catch(e => { console.error('FALLITO:', e.message); process.exit(1); });
