/* Collaudo del 18/12/2026: i SEI pulsanti della seconda pagina (3 di inserimento: TRASCRIZIONE AUDIO E CON TASTIERA, SCATTA UNA FOTO,
 * CARICA UNA FOTO; 2 menù: INSIEME DELLE SOLUZIONI, MODALITÀ DI SVOLGIMENTO; CONFERMA ESERCIZIO) sono TUTTI alla stessa distanza.
 * Prima: 12 px fra i primi tre, ~86 px (una riga vuota della griglia) fra CARICA UNA FOTO e il primo menù, 18 px fra i menù, 28 px prima di COSTRUISCI.
 * Ora: un solo valore (--clone-action-gap: 12 px) in ogni larghezza e in ogni stato:
 *  - pagina chiusa, con la spiegazione della modalità visibile, con il pannello audio aperto;
 *  - telefono, tablet (la larghezza della foto dell'utente), desktop;
 *  - nessuna riga vuota nella griglia dei tre pulsanti; COSTRUISCI senza margini propri; larghezze e bordi invariati.
 * 19/12/2026: COSTRUISCI è ora un normale .clone-action-main (stesso stile dei pulsanti della foto dell'utente: 560 px, 12 px di raggio, stesso carattere),
 * figlio diretto del contenitore, senza il vecchio involucro .clone-build-wrap.
 * IA simulata, dati fittizi. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { mockIA } = require('./mock-ia.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check/distanza-pulsanti';
fs.mkdirSync(out, { recursive: true });
const TOL = 0.6;

const CASES = [
  { slug: 'telefono-390', w: 390, h: 844, mobile: true, gap: 12 },
  { slug: 'tablet-659', w: 659, h: 900, gap: 12 },
  { slug: 'desktop-1280', w: 1280, h: 900, gap: 12 },
];

async function enter(page, full) {
  await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
  await page.getByLabel('Cognome', { exact: true }).fill('Fittizio');
  await page.getByLabel('Nome', { exact: true }).fill('Prova');
  await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
  await page.locator('.clone-piece-canvas').waitFor({ timeout: 40000 });
  await page.waitForTimeout(500);
}

/** Rettangoli (px CSS) di tutti gli elementi che contano, nello stato attuale della pagina. */
function measure(page) {
  return page.evaluate(() => {
    const R = el => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; };
    const stack = document.querySelector('.clone-action-stack');
    const group = stack && stack.querySelector('.clone-input-buttons');
    const menus = stack ? [...stack.querySelectorAll(':scope > .clone-mode-control')] : [];
    const cs = stack && getComputedStyle(stack);
    return {
      hasStack: !!stack,
      stackParentIsContent: !!stack && stack.parentElement.classList.contains('clone-input-content'),
      stackGap: cs && cs.rowGap,
      varGap: stack && getComputedStyle(stack).getPropertyValue('--clone-action-gap').trim(),
      ing: group ? [...group.querySelectorAll(':scope > .clone-action-main')].map(R) : [],
      group: R(group),
      groupRows: group ? getComputedStyle(group).gridTemplateRows.split(' ').length : 0,
      menus: menus.map(R),
      nota: R(stack && stack.querySelector('[data-testid="spiegazione-modalita-box"]')),
      panel: R(stack && stack.querySelector('.clone-audio-panel')),
      build: R(stack && stack.querySelector(':scope > .clone-confirm-exercise')),
      buildMargins: stack && stack.querySelector(':scope > .clone-confirm-exercise') ? (() => { const s = getComputedStyle(stack.querySelector(':scope > .clone-confirm-exercise')); return [s.marginTop, s.marginBottom]; })() : null,
      content: R(document.querySelector('.clone-input-content')),
    };
  });
}

const near = (a, b, msg) => assert(Math.abs(a - b) <= TOL, `${msg}: ${a.toFixed(2)} invece di ${b}`);

/** Sequenza verticale di elementi: ognuno deve stare esattamente `gap` px sotto il precedente. */
function checkVertical(label, items, gap) {
  for (let i = 1; i < items.length; i++) near(items[i].rect.top - items[i - 1].rect.bottom, gap, `${label}: spazio «${items[i - 1].name}» → «${items[i].name}»`);
}

async function main() {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const notes = [];
  for (const c of CASES) {
    const ctx = await browser.newContext({ viewport: { width: c.w, height: c.h }, isMobile: !!c.mobile, hasTouch: !!c.mobile });
    await mockIA(ctx);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await enter(page, c.full);

    // ---------- A) pagina chiusa ----------
    let m = await measure(page);
    assert(m.hasStack && m.stackParentIsContent, `${c.slug}: manca il contenitore unico dei pulsanti`);
    assert.equal(m.ing.length, 3, `${c.slug}: devono esserci 3 pulsanti di inserimento`);
    assert.equal(m.menus.length, 2, `${c.slug}: devono esserci 2 menù`);
    assert.equal(m.varGap, `${c.gap}px`, `${c.slug}: valore di --clone-action-gap`);
    assert.equal(m.stackGap, `${c.gap}px`, `${c.slug}: gap del contenitore`);
    const sideBySide = new Set(m.ing.map(r => Math.round(r.top))).size === 1;
    // Dal 20/12/2026 lo schermo intero non esiste più: i tre pulsanti stanno SEMPRE in colonna, a ogni larghezza.
    assert(!sideBySide, `${c.slug}: i tre pulsanti devono stare in colonna (non più in riga)`);
    const seq = (sideBySide ? [{ name: 'pulsanti di inserimento (riga)', rect: m.ing[0] }]
      : m.ing.map((r, i) => ({ name: ['TRASCRIZIONE AUDIO E CON TASTIERA', 'SCATTA UNA FOTO DEL TESTO', 'CARICA UNA FOTO'][i], rect: r })))
      .concat([{ name: 'INSIEME DELLE SOLUZIONI', rect: m.menus[0] }, { name: 'MODALITÀ DI SVOLGIMENTO', rect: m.menus[1] }, { name: 'COSTRUISCI', rect: m.build }]);
    checkVertical(`${c.slug} (chiusa)`, seq, c.gap);
    // nessuna riga vuota nella griglia: il gruppo finisce dove finisce l'ultimo pulsante
    near(m.group.bottom, Math.max(...m.ing.map(r => r.bottom)), `${c.slug}: riga vuota in fondo al gruppo dei tre pulsanti`);
    assert.equal(m.groupRows, sideBySide ? 1 : 3, `${c.slug}: righe della griglia`);
    // COSTRUISCI senza margini né spessori propri; stesse larghezze e stessi bordi di prima
    assert(m.build, `${c.slug}: manca il pulsante COSTRUISCI come figlio diretto del contenitore`);
    assert.deepEqual(m.buildMargins, ['0px', '0px'], `${c.slug}: COSTRUISCI non deve avere margini verticali propri`);
    for (const menu of m.menus) { near(menu.left, m.build.left, `${c.slug}: bordo sinistro menù/COSTRUISCI`); near(menu.right, m.build.right, `${c.slug}: bordo destro menù/COSTRUISCI`); }
    if (!sideBySide) for (const r of m.ing) { near(r.left, m.build.left, `${c.slug}: bordo sinistro pulsante/COSTRUISCI`); near(r.right, m.build.right, `${c.slug}: bordo destro pulsante/COSTRUISCI`); }
    if (c.slug === 'tablet-659' || c.slug === 'telefono-390') await page.locator('.clone-action-stack').screenshot({ path: `${out}/${c.slug}-chiusa.png` });

    // ---------- B) con la spiegazione della modalità sotto i menù ----------
    await page.getByTestId('select-modalita-box').selectOption('guided');
    await page.getByTestId('spiegazione-modalita-box').waitFor({ timeout: 10000 });
    await page.waitForTimeout(250);
    m = await measure(page);
    assert(m.nota, `${c.slug}: la spiegazione della modalità non compare`);
    checkVertical(`${c.slug} (con spiegazione)`, [
      { name: 'INSIEME DELLE SOLUZIONI', rect: m.menus[0] }, { name: 'MODALITÀ DI SVOLGIMENTO', rect: m.menus[1] },
      { name: 'spiegazione', rect: m.nota }, { name: 'COSTRUISCI', rect: m.build }], c.gap);
    if (c.slug === 'tablet-659') await page.locator('.clone-action-stack').screenshot({ path: `${out}/${c.slug}-con-spiegazione.png` });

    // ---------- C) con il pannello audio aperto ----------
    await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
    await page.locator('.clone-audio-panel').waitFor({ timeout: 10000 });
    await page.waitForTimeout(250);
    m = await measure(page);
    assert.equal(m.ing.length, 1, `${c.slug}: con il pannello audio aperto resta il solo pulsante CHIUDI LA TRASCRIZIONE`);
    assert.equal(m.groupRows, 1, `${c.slug}: con il pannello audio aperto la griglia ha una sola riga (niente righe vuote)`);
    near(m.group.bottom, m.ing[0].bottom, `${c.slug}: riga vuota sotto CHIUDI LA TRASCRIZIONE`);
    checkVertical(`${c.slug} (audio aperto)`, [
      { name: 'CHIUDI LA TRASCRIZIONE', rect: m.ing[0] }, { name: 'pannello audio', rect: m.panel },
      { name: 'INSIEME DELLE SOLUZIONI', rect: m.menus[0] }, { name: 'MODALITÀ DI SVOLGIMENTO', rect: m.menus[1] },
      { name: 'spiegazione', rect: m.nota }, { name: 'COSTRUISCI', rect: m.build }], c.gap);
    if (c.slug === 'tablet-659') await page.screenshot({ path: `${out}/${c.slug}-audio-aperto.png` });

    assert.deepEqual(errors, [], `${c.slug}: errori di pagina`);
    notes.push(`${c.slug}: 6 pulsanti a ${c.gap} px (chiusa, con spiegazione, audio aperto)`);
    await ctx.close();
  }
  await browser.close();
  console.log(`PASS ${CASES.length} configurazioni — tutti i pulsanti alla stessa distanza, nessuna riga vuota, larghezze e bordi invariati.`);
  for (const n of notes) console.log('  · ' + n);
}

main().catch(e => { console.error(e); process.exit(1); });
