/* Collaudo del 19/12/2026 — i pulsanti della SECONDA pagina hanno lo STESSO STILE di quelli della foto dell'utente
 * (seconda pagina della Calcolatrice metacognitiva per proporzioni): capsule da 560 px al massimo, raggio 12 px, bordo 2 px,
 * OpenDyslexic grassetto, testi centrati, icone a tratto a sinistra e, per l'ultimo, marrone scuro #6B2E15 (spento) / #5E2710 (attivo).
 * In più rispetto alla foto c'è «INSIEME DELLE SOLUZIONI», il cui titolo NON nomina mai «NUMERI REALI» né «NUMERI COMPLESSI».
 *
 * Misure della foto (716 px di larghezza, scala 1,125): pulsanti 630 × 63 px, spazio 12–13 px, colori #A85838 e #6B2E15.
 * → a 100 % : 560 × 56 px e 12 px di distanza.
 * Prove: 390 px (telefono), 716 px (la foto), 1280 px (desktop); normale e Alto Contrasto; pulsante finale spento/attivo; reali/complessi.
 * IA simulata, dati fittizi. Non certifica telefoni fisici o lettori di schermo. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { mockIA } = require('./mock-ia.cjs');

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check/pulsanti-seconda-pagina';
fs.mkdirSync(out, { recursive: true });

const LABELS = ['TRASCRIZIONE AUDIO E CON TASTIERA', 'SCATTA UNA FOTO DEL TESTO', 'CARICA UNA FOTO', 'INSIEME DELLE SOLUZIONI', 'SELEZIONA MODALITÀ DI SVOLGIMENTO', "CONFERMA ESERCIZIO"];
const ICONS = [2, 1, 1, 1, 1, 0]; // icone SVG per pulsante (microfono + tastiera, fotocamera, caricamento, due frecce dei menù, nessuna: dal 20/12/2026 il pulsante finale non ha più il robot)
const PRIMARY = 'rgb(168, 88, 56)', DARK_OFF = 'rgb(107, 46, 21)', DARK_ON = 'rgb(94, 39, 16)';

async function enter(page) {
  await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
  await page.getByLabel('Cognome', { exact: true }).fill('Fittizio');
  await page.getByLabel('Nome', { exact: true }).fill('Prova');
  await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
  await page.locator('.clone-confirm-exercise').waitFor({ timeout: 40000 });
  await page.waitForTimeout(400);
}

/** I sei pulsanti nell'ordine del documento, con testo, stile calcolato e icone. */
function sixButtons(page) {
  return page.evaluate(() => {
    const stack = document.querySelector('.clone-action-stack');
    const els = [...stack.querySelectorAll('.clone-action-main')];
    // i colori calcolati possono essere in oklch(): li riporto a rgb() con un canvas (il canale alfa si ignora)
    const cv = document.createElement('canvas'); cv.width = cv.height = 1; const g = cv.getContext('2d', { willReadFrequently: true });
    const rgb = c => { g.clearRect(0, 0, 1, 1); g.fillStyle = '#000'; g.fillStyle = c; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return `rgb(${d[0]}, ${d[1]}, ${d[2]})`; };
    return els.map(el => {
      const cs = getComputedStyle(el), r = el.getBoundingClientRect();
      return {
        tag: el.tagName, text: el.innerText.replace(/\s+/g, ' ').trim(), aria: el.getAttribute('aria-label'), icons: el.querySelectorAll('svg').length,
        width: r.width, height: r.height, left: r.left, right: r.right, top: r.top, bottom: r.bottom,
        radius: cs.borderTopLeftRadius, border: cs.borderTopWidth, borderColor: rgb(cs.borderTopColor), bg: rgb(cs.backgroundColor), color: rgb(cs.color),
        family: cs.fontFamily, weight: cs.fontWeight, size: cs.fontSize, spacing: cs.letterSpacing, lineHeight: cs.lineHeight,
        justify: cs.justifyContent, align: cs.alignItems, display: cs.display, shadow: cs.boxShadow, upper: cs.textTransform, opacity: cs.opacity,
      };
    });
  });
}

const CASES = [{ slug: 'telefono-390', w: 390, h: 844, mobile: true }, { slug: 'foto-716', w: 716, h: 1100 }, { slug: 'desktop-1280', w: 1280, h: 1000 }];

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const notes = [];
  try {
    for (const c of CASES) {
      const ctx = await browser.newContext({ viewport: { width: c.w, height: c.h }, isMobile: !!c.mobile, hasTouch: !!c.mobile });
      await mockIA(ctx);
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      await enter(page);

      // ---------- 1) i sei pulsanti, in ordine, con i testi e le icone attesi ----------
      let b = await sixButtons(page);
      assert.equal(b.length, 6, `${c.slug}: devono esserci 6 pulsanti nella pila`);
      b.forEach((x, i) => {
        assert.equal(x.text.trim(), LABELS[i], `${c.slug}: testo del pulsante ${i + 1}`);
        assert.equal(x.icons, ICONS[i], `${c.slug}: icone SVG del pulsante ${i + 1} («${LABELS[i]}»)`);
      });
      for (const x of b) assert.equal(x.text, x.text.toUpperCase(), `${c.slug}: la scritta mostrata deve essere in maiuscolo («${x.text}»)`);
      assert(!/REALI|COMPLESSI/i.test(b[3].text), `${c.slug}: il titolo di INSIEME DELLE SOLUZIONI non deve nominare reali o complessi («${b[3].text}»)`);
      assert(!b[5].text.includes('🤖'), `${c.slug}: l'icona del robot non deve più esserci sul pulsante finale (tolta il 20/12/2026)`);
      assert.equal(b[5].aria, "CONFERMA ESERCIZIO");

      // ---------- 2) STESSO STILE: valori identici su tutti e sei ----------
      for (const key of ['radius', 'border', 'family', 'weight', 'size', 'spacing', 'lineHeight', 'justify', 'align', 'display', 'shadow']) {
        const values = new Set(b.map(x => x[key]));
        assert.equal(values.size, 1, `${c.slug}: «${key}» deve essere identico nei sei pulsanti, invece: ${[...values].join(' | ')}`);
      }
      assert.equal(b[0].radius, '12px', `${c.slug}: raggio degli angoli`);
      assert.equal(b[0].border, '2px', `${c.slug}: spessore del bordo`);
      assert.equal(b[0].weight, '700', `${c.slug}: grassetto`);
      assert.match(b[0].family, /OpenDyslexic/i, `${c.slug}: carattere OpenDyslexic`);
      assert.equal(b[0].justify, 'center', `${c.slug}: testo centrato`);
      assert(parseFloat(b[0].size) >= 18.6, `${c.slug}: carattere almeno 14 pt (${b[0].size})`);

      // ---------- 3) STESSA LARGHEZZA e stessi bordi; 560 px al massimo; altezza minima 52 px ----------
      const maxW = Math.max(...b.map(x => x.width));
      for (const x of b) {
        assert(Math.abs(x.width - maxW) <= 1, `${c.slug}: larghezza ${x.width} diversa da ${maxW} («${x.text}»)`);
        assert(Math.abs(x.left - b[0].left) <= 1 && Math.abs(x.right - b[0].right) <= 1, `${c.slug}: bordi non allineati («${x.text}»)`);
        assert(x.height >= 52 - 0.5, `${c.slug}: altezza ${x.height} sotto i 52 px («${x.text}»)`);
      }
      if (c.w >= 716) assert(Math.abs(maxW - 560) <= 1, `${c.slug}: i pulsanti devono essere larghi 560 px (misurato ${maxW})`);
      else assert(maxW <= c.w - 20 && maxW > c.w * 0.8, `${c.slug}: sul telefono i pulsanti occupano quasi tutta la larghezza (${maxW})`);
      if (c.w >= 716) for (const x of b) assert(Math.abs(x.height - 56) <= 1, `${c.slug}: a una riga i pulsanti sono alti 56 px come nella foto (${x.height}) «${x.text}»`);

      // ---------- 4) COLORI: i cinque pulsanti terracotta #A85838; l'ultimo marrone scuro, spento #6B2E15 ----------
      for (let i = 0; i < 5; i++) assert.equal(b[i].bg, PRIMARY, `${c.slug}: sfondo del pulsante ${i + 1}`);
      assert.equal(b[5].bg, DARK_OFF, `${c.slug}: l'ultimo pulsante spento è #6B2E15 come nella foto`);
      assert.equal(b[5].borderColor, DARK_OFF);
      assert.equal(await page.locator('.clone-confirm-exercise').isDisabled(), true, `${c.slug}: senza equazione il pulsante finale è spento`);
      for (const x of b) assert((x.color.match(/\d+/g) || []).every(n => Number(n) >= 245), `${c.slug}: testo bianco («${x.text}», ${x.color})`);
      if (c.slug === 'foto-716') await page.locator('.clone-action-stack').screenshot({ path: `${out}/${c.slug}-spento.png` });

      // ---------- 5) il titolo di INSIEME DELLE SOLUZIONI non cambia con la scelta ----------
      const domain = page.getByTestId('select-insieme-soluzioni');
      assert.equal(await domain.inputValue(), 'real');
      await domain.selectOption('complex');
      assert.equal(await domain.inputValue(), 'complex');
      b = await sixButtons(page);
      assert.equal(b[3].text, 'INSIEME DELLE SOLUZIONI', `${c.slug}: con i complessi il titolo resta identico`);
      await domain.selectOption('real');
      b = await sixButtons(page);
      assert.equal(b[3].text, 'INSIEME DELLE SOLUZIONI');
      assert.equal(await domain.getAttribute('aria-label'), 'INSIEME DELLE SOLUZIONI', `${c.slug}: nome accessibile del menù`);

      // ---------- 6) con un'equazione scritta il pulsante finale si accende: #5E2710, stessa forma ----------
      await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
      await page.getByLabel('Notazione da tastiera').fill('2*x-6=0');
      await page.waitForTimeout(300);
      b = await sixButtons(page);
      const build = b[b.length - 1];
      assert.equal(build.aria, "CONFERMA ESERCIZIO");
      assert.equal(await page.locator('.clone-confirm-exercise').isDisabled(), false, `${c.slug}: con l'equazione il pulsante finale si abilita`);
      assert.equal(build.bg, DARK_ON, `${c.slug}: l'ultimo pulsante attivo è #5E2710 (rilevato ${build.bg})`);
      assert.equal(build.radius, '12px');
      if (c.slug === 'foto-716') await page.locator('.clone-action-stack').screenshot({ path: `${out}/${c.slug}-attivo.png` });

      // ---------- 7) Alto Contrasto: tutti leggibili (nero su giallo), stessa forma ----------
      await page.evaluate(() => document.documentElement.classList.add('lf-hc'));
      await page.waitForTimeout(250);
      b = await sixButtons(page);
      for (const x of b) {
        assert.equal(x.color, 'rgb(0, 0, 0)', `${c.slug} (alto contrasto): testo nero («${x.text}»)`);
        assert(/rgb\((255, 223, 128|230, 188, 69)\)/.test(x.bg), `${c.slug} (alto contrasto): sfondo giallo («${x.text}», ${x.bg})`);
        assert.equal(x.radius, '12px');
      }
      if (c.slug === 'foto-716') await page.locator('.clone-action-stack').screenshot({ path: `${out}/${c.slug}-alto-contrasto.png` });
      await page.evaluate(() => document.documentElement.classList.remove('lf-hc'));

      assert.deepEqual(errors, [], `${c.slug}: errori di pagina`);
      notes.push(`${c.slug}: 6 pulsanti identici nello stile (larghezza ${Math.round(maxW)} px), INSIEME DELLE SOLUZIONI fisso, finale #6B2E15 → #5E2710, alto contrasto leggibile`);
      await ctx.close();
    }
  } finally { await browser.close(); }
  console.log(`PASS ${CASES.length} larghezze — pulsanti della seconda pagina con lo stile della foto.`);
  for (const n of notes) console.log('  · ' + n);
})().catch(e => { console.error(e); process.exit(1); });
