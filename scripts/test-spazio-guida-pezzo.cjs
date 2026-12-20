/* Riproduce lo screenshot dell'utente: correzione di un pezzo e guida da tastiera. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const { mockIA } = require('./mock-ia.cjs');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const width of [320, 390, 1440]) for (const zoom of [100, 160]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 500, hasTouch: width < 500 });
      try {
        await mockIA(context);
        const page = await context.newPage();
        await page.goto(base, { waitUntil: 'networkidle', timeout: 45000 });
        if (zoom === 160) for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Aumenta la dimensione del testo' }).click();
        await page.getByLabel('Cognome', { exact: true }).fill('Esempio');
        await page.getByLabel('Nome', { exact: true }).fill('Test');
        await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
        await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
        await page.getByLabel('Notazione da tastiera').fill('3*x+3-6');
        await page.getByRole('button', { name: /AGGIUNGI COME PEZZO/ }).click();
        await page.getByRole('button', { name: 'Correggi con la tastiera il pezzo 1' }).click();
        const row = page.locator('.clone-piece-edit-row');
        const input = row.getByLabel('Correggi con la tastiera il pezzo 1');
        const guide = page.locator('.clone-piece-row-editing > .clone-keyboard-guide');
        await input.focus();
        await guide.scrollIntoViewIfNeeded();
        const data = await page.locator('.clone-piece-row-editing').evaluate(el => {
          const outer = el.getBoundingClientRect();
          const row = el.querySelector('.clone-piece-edit-row').getBoundingClientRect();
          const input = el.querySelector('input').getBoundingClientRect();
          const link = el.querySelector('.clone-keyboard-guide');
          const guide = link.getBoundingClientRect();
          return { bottom: Math.max(row.bottom, input.bottom), guideTop: guide.top,
            gap: guide.top - Math.max(row.bottom, input.bottom), guideLeft: guide.left,
            guideRight: guide.right, centreOffset: (guide.left + guide.right - outer.left - outer.right) / 2,
            textAlign: getComputedStyle(link).textAlign, guideHeight: guide.height,
            viewportWidth: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth };
        });
        await page.screenshot({ path: `/home/user/widget-equazioni-check/guida-pezzo-${width}-${zoom}.png` });
        assert(data.gap >= 12, `Guida troppo vicina o sovrapposta a campo e pulsanti: ${JSON.stringify(data)}`);
        assert(Math.abs(data.centreOffset) <= 1.5, `Guida non centrata nell’intero box: ${JSON.stringify(data)}`);
        assert.equal(data.textAlign, 'center', 'Il testo del pulsante non è centrato');
        assert(data.guideHeight >= 44, `Area tattile troppo piccola: ${JSON.stringify(data)}`);
        assert(data.guideLeft >= -1 && data.guideRight <= data.viewportWidth + 1, `Guida fuori schermo: ${JSON.stringify(data)}`);
        assert(data.scrollWidth <= data.viewportWidth + 1, `Pagina fuori schermo: ${JSON.stringify(data)}`);
        // La trascrizione converte il segno * nel punto centrale per la visualizzazione.
        assert.match(await input.inputValue(), /^3[·*]x\+3-6$/);
        assert.equal(await guide.getAttribute('href'), '/guida-notazioni-matematiche.pdf');
        console.log(`PASS ${width}px, font ${zoom}%: guida distante ${data.gap}px, centro ${data.centreOffset.toFixed(2)}px, campo modificabile.`);
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error.stack || error); process.exitCode = 1; });

