/* Collaudo del 20/12/2026 — SCHERMO INTERO ELIMINATO: pagine 2 e 3 sempre in colonna unica, larghe al massimo 760 px e con gli elementi
 * sempre nello stesso ordine, su telefono e su PC (390, 748, 1024, 1366 e 1920 px di larghezza della cornice).
 * Controlla anche che:
 *  - la cornice (Codice 2) non abbia più il pulsante SCHERMO INTERO né il suo codice;
 *  - una vecchia cornice già incollata che manda «labvisivo:fullscreen» non cambi più né larghezza né ordine;
 *  - il pulsante CONFERMA ESERCIZIO non abbia più l'icona del robot.
 * Cornice vera in una pagina che imita il blog; IA simulata; dati fittizi. Non certifica telefoni fisici. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { mockIA } = require('./mock-ia.cjs');
const { avviaServer, trovaFrame, cornice } = require('./cornice-prova.cjs');

const APP = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const OUT = '/home/user/widget-equazioni-check/larghezze';
fs.mkdirSync(OUT, { recursive: true });
const LARGHEZZE = (process.env.LARGHEZZE || '390,748,1024,1366,1920').split(',').map(Number);
const MAX = 762; // 760 px di colonna + 2 px di tolleranza per i bordi

const ETICHETTE_P2 = ['TRASCRIZIONE AUDIO E CON TASTIERA', 'SCATTA UNA FOTO DEL TESTO', 'CARICA UNA FOTO', 'INSIEME DELLE SOLUZIONI', 'SELEZIONA MODALITÀ DI SVOLGIMENTO', 'CONFERMA ESERCIZIO'];

/** Per ogni coppia di elementi consecutivi nel documento, il secondo non può stare più in alto del primo né, sulla stessa riga, più a sinistra. */
function ordineVisivoUgualeAlDocumento(rects, nome) {
  for (let i = 1; i < rects.length; i++) {
    const a = rects[i - 1], b = rects[i];
    assert(b.top >= a.top - 1, `${nome}: «${b.nome}» sta più in alto di «${a.nome}» (ordine cambiato): ${Math.round(b.top)} < ${Math.round(a.top)}`);
    if (Math.abs(b.top - a.top) <= 2) assert(b.left >= a.left - 1, `${nome}: «${b.nome}» sta a sinistra di «${a.nome}» sulla stessa riga (ordine cambiato)`);
  }
}

async function entra(frame) {
  await frame.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
  await frame.getByLabel('Cognome', { exact: true }).fill('Fittizio');
  await frame.getByLabel('Nome', { exact: true }).fill('Prova');
  await frame.getByRole('button', { name: 'ENTRA', exact: true }).click();
  await frame.locator('.clone-confirm-exercise').waitFor({ timeout: 40000 });
  await frame.waitForTimeout(500);
}

const misuraPagina2 = frame => frame.evaluate(() => {
  const R = el => { const r = el.getBoundingClientRect(); return { top: r.top, left: r.left, bottom: r.bottom, right: r.right, width: r.width }; };
  const stack = document.querySelector('.clone-action-stack');
  const voci = [...stack.querySelectorAll('.clone-action-main')].map(el => ({ nome: el.innerText.replace(/\s+/g, ' ').trim(), ...R(el) }));
  const contenuto = R(document.querySelector('.clone-input-content'));
  const testata = document.querySelector('.clone-input-header');
  return {
    classi: document.documentElement.className, voci, contenuto, testata: testata ? R(testata) : null,
    traboccaOrizzontale: document.documentElement.scrollWidth > window.innerWidth + 1,
    robot: !!document.querySelector('.clone-confirm-robot') || [...document.querySelectorAll('.clone-confirm-exercise')].some(b => b.innerText.includes('🤖')),
  };
});

const misuraPagina3 = frame => frame.evaluate(() => {
  const R = el => { const r = el.getBoundingClientRect(); return { top: r.top, left: r.left, bottom: r.bottom, right: r.right, width: r.width }; };
  const box1 = document.querySelector('[data-box="1"]');
  // solo elementi davvero visibili e in flusso (esclusi quelli per i lettori di schermo e quelli posizionati in modo assoluto)
  const figli = [...document.querySelector('.clone-exercise-content').children].filter(el => { const cs = getComputedStyle(el); return el.getBoundingClientRect().height > 1 && cs.position !== 'absolute' && cs.position !== 'fixed' && !el.classList.contains('sr-only'); });
  const interni = [...box1.querySelectorAll('.clone-context-pill, .clone-answer-canvas, .clone-answer-actions > button')];
  // nell'ordine del documento
  const elementi = figli.concat(interni).sort((x, y) => (x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  const nome = el => ((el.getAttribute('data-box') ? 'box ' + el.getAttribute('data-box') : String(el.className || el.tagName)).slice(0, 40) + ' · ' + el.innerText.replace(/\s+/g, ' ').trim().slice(0, 24));
  return {
    classi: document.documentElement.className,
    voci: elementi.map(el => ({ nome: nome(el), ...R(el) })),
    contenuto: R(document.querySelector('.clone-exercise-content')),
    traboccaOrizzontale: document.documentElement.scrollWidth > window.innerWidth + 1,
    etichette: [...box1.querySelectorAll('.clone-answer-actions > button')].map(b => b.innerText.replace(/\s+/g, ' ').trim()),
  };
});

(async () => {
  // la cornice (Codice 2): niente pulsante e niente codice dello schermo intero
  const sorgente = cornice(APP);
  for (const vietato of [/lf-full\b/, /requestFullscreen/i, /fullscreenchange/i, /Schermo intero/i, /labvisivo:picker/, /labvisivo:gesture/]) {
    assert(!vietato.test(sorgente), `la cornice contiene ancora ${vietato}`);
  }
  assert(/ripresa=1/.test(sorgente) && /back_forward/.test(sorgente), 'la cornice non contiene la ripresa al ritorno con «indietro»');

  const server = await avviaServer(APP);
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const riassunto = [];
  let sequenzaP2 = null, sequenzaP3 = null;
  try {
    for (const w of LARGHEZZE) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 500, hasTouch: w < 500 });
      await mockIA(ctx);
      const page = await ctx.newPage();
      const errori = [];
      page.on('pageerror', e => errori.push(String(e)));
      try {
        await page.goto(server.base + 'post', { waitUntil: 'domcontentloaded' });
        const frame = await trovaFrame(page, APP);
        assert.equal(await page.locator('.lf-full').count(), 0, `${w}: il pulsante SCHERMO INTERO non deve esistere nella cornice`);
        assert(!/schermo intero/i.test(await page.locator('.lf-cornice').innerText()), `${w}: la cornice nomina ancora lo schermo intero`);
        await entra(frame);

        // ───────── pagina 2 ─────────
        let m = await misuraPagina2(frame);
        assert.deepEqual(m.voci.map(v => v.nome), ETICHETTE_P2, `${w} P2: pulsanti o ordine diversi`);
        assert(!/lf-cornice-fullscreen|lf-fullscreen|lf-own-tall/.test(m.classi), `${w} P2: classi di schermo intero presenti: ${m.classi}`);
        assert(!m.robot, `${w} P2: l'icona del robot è ancora presente`);
        assert(m.contenuto.width <= MAX, `${w} P2: colonna troppo larga (${Math.round(m.contenuto.width)} px)`);
        if (m.testata) assert(m.testata.width <= MAX, `${w} P2: intestazione troppo larga (${Math.round(m.testata.width)} px)`);
        for (const v of m.voci) assert(v.width <= 562, `${w} P2: «${v.nome}» troppo largo (${Math.round(v.width)} px)`);
        assert(!m.traboccaOrizzontale, `${w} P2: la pagina esce di lato`);
        ordineVisivoUgualeAlDocumento(m.voci, `${w} P2`);
        for (let i = 1; i < m.voci.length; i++) assert(m.voci[i].top >= m.voci[i - 1].bottom - 1, `${w} P2: «${m.voci[i].nome}» non sta SOTTO «${m.voci[i - 1].nome}» (colonna unica)`);
        sequenzaP2 = sequenzaP2 || m.voci.map(v => v.nome).join(' | ');
        assert.equal(m.voci.map(v => v.nome).join(' | '), sequenzaP2, `${w} P2: ordine diverso dalle altre larghezze`);

        // una VECCHIA cornice già incollata (labvisivo:fullscreen) non deve più allargare né riordinare
        const token = new URL(frame.url()).searchParams.get('cornice');
        await page.evaluate(t => document.querySelector('.lf-iframe').contentWindow.postMessage({ type: 'labvisivo:fullscreen', active: true, cornice: t }, '*'), token);
        await page.waitForTimeout(1000);
        const dopo = await misuraPagina2(frame);
        assert(!/lf-cornice-fullscreen|lf-fullscreen/.test(dopo.classi), `${w} P2: il vecchio messaggio ha attivato lo schermo intero: ${dopo.classi}`);
        assert(Math.abs(dopo.contenuto.width - m.contenuto.width) <= 1, `${w} P2: il vecchio messaggio ha cambiato la larghezza (${m.contenuto.width} → ${dopo.contenuto.width})`);
        assert.deepEqual(dopo.voci.map(v => v.nome), m.voci.map(v => v.nome), `${w} P2: il vecchio messaggio ha cambiato l'ordine`);
        await page.screenshot({ path: `${OUT}/p2-${w}.png` });

        // ───────── pagina 3 ─────────
        await frame.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
        const campo = frame.getByLabel('Notazione da tastiera');
        await campo.waitFor();
        await campo.fill('x^2-5*x+6=0');
        await frame.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
        await frame.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
        await frame.waitForTimeout(700);
        const p3 = await misuraPagina3(frame);
        assert(!/lf-cornice-fullscreen|lf-fullscreen|lf-own-tall/.test(p3.classi), `${w} P3: classi di schermo intero presenti: ${p3.classi}`);
        assert(p3.contenuto.width <= MAX, `${w} P3: colonna troppo larga (${Math.round(p3.contenuto.width)} px)`);
        assert(!p3.traboccaOrizzontale, `${w} P3: la pagina esce di lato`);
        ordineVisivoUgualeAlDocumento(p3.voci, `${w} P3`);
        const seq3 = p3.etichette.join(' | ');
        sequenzaP3 = sequenzaP3 || seq3;
        assert.equal(seq3, sequenzaP3, `${w} P3: pulsanti del box 1 in ordine diverso dalle altre larghezze`);
        await page.screenshot({ path: `${OUT}/p3-${w}.png` });
        assert.deepEqual(errori, [], `${w}: errori JS: ${errori.join(' | ')}`);
        riassunto.push(`${w}px (P2 ${Math.round(m.contenuto.width)}, P3 ${Math.round(p3.contenuto.width)})`);
      } finally {
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(`PASS pagine 2 e 3 in colonna unica, larghe al massimo 760 px e con gli stessi elementi nello stesso ordine a ${riassunto.join(', ')}; nessun pulsante SCHERMO INTERO nella cornice, vecchio messaggio ignorato, nessuna icona robot.`);
})().catch(e => { console.error(e.stack || e); process.exit(1); });
