/* Test del flusso didattico su dati sintetici: nessun accesso ai dati reali. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { mockIA } = require('./mock-ia.cjs');
const { capturePrintedPdf } = require('./cattura-pdf-test.cjs');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = '/home/user/widget-equazioni-check';
fs.mkdirSync(out, { recursive: true });

async function run(width, mobile) {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width, height: mobile ? 844 : 900 }, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  // Le risposte IA sono simulate solo in questo collaudo grafico.
  await mockIA(context);
  try {
    await page.goto(base, { waitUntil: 'networkidle', timeout: 45000 });
    await page.getByRole('heading', { name: /CALCOLATRICE METACOGNITIVA/ }).waitFor();
    await page.screenshot({ path: path.join(out, `clone-${width}-1-benvenuto.png`) });
    await page.getByRole('textbox', { name: 'Cognome' }).fill('Rossi');
    await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('Test');
    await page.getByRole('textbox', { name: 'Classe' }).fill('3A');
    await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
    await page.getByRole('heading', { name: "SCRIVI QUI L'EQUAZIONE" }).waitFor({ timeout: 45000 });
    await page.screenshot({ path: path.join(out, `clone-${width}-2-ingresso.png`) });

    // Verifica lavagna, tratti, pulsante gomma e ripulitura.
    const canvas = page.locator('.clone-piece-canvas canvas');
    await canvas.waitFor();
    const rect = await canvas.boundingBox();
    assert(rect && rect.width > 100 && rect.height > 50, 'Lavagna non visibile');
    await page.mouse.move(rect.x + 35, rect.y + 30);
    await page.mouse.down(); await page.mouse.move(rect.x + 60, rect.y + 65, { steps: 8 }); await page.mouse.up();
    await page.waitForTimeout(200);
    const addHand = page.getByRole('button', { name: 'AGGIUNGI PEZZO' });
    assert(await addHand.isEnabled(), 'La scrittura non abilita AGGIUNGI PEZZO');
    await page.getByRole('button', { name: 'CANCELLA', exact: true }).click();
    assert(await addHand.isDisabled(), 'CANCELLA non svuota la lavagna');

    await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
    await page.getByRole('textbox', { name: 'Testo dettato' }).fill('due x più tre uguale sette');
    await page.getByRole('button', { name: 'ANALIZZA CON IA' }).click();
    await page.waitForFunction(()=>document.querySelector('[aria-label="Notazione da tastiera"]')?.value==='2x+3=7',null,{timeout:15000});
    assert.equal(await page.getByRole('textbox', { name: 'Notazione da tastiera' }).inputValue(), '2x+3=7');
    await page.screenshot({ path: path.join(out, `clone-${width}-2-audio-tastiera.png`) });
    assert(await page.getByRole('button', { name: 'Inizia a registrare il dettato' }).isVisible());
    assert.equal(await page.getByText(/Il dettato usa il browser/).count(),0);

    // Costruzione con un primo pezzo e una seconda parte ancora nel pannello.
    await page.getByRole('textbox', { name: 'Notazione da tastiera' }).fill('2*x+');
    await page.getByRole('button', { name: /AGGIUNGI COME PEZZO/ }).click();
    await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
    await page.getByRole('textbox', { name: 'Notazione da tastiera' }).fill('3=7');
    await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
    await page.getByRole('heading', { name: "L'EQUAZIONE DA RISOLVERE" }).waitFor({ timeout: 35000 });
    await page.locator('[data-testid="risposta-box-1"] canvas').waitFor({ timeout: 45000 });
    await page.screenshot({ path: path.join(out, `clone-${width}-3-svolgimento.png`) });
    const session = await page.evaluate(() => JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')));
    assert.equal(session.exercise.original.replace(/[·*]/g, '*'), '2*x+3=7');
    const steps = session.exercise.steps;
    assert(steps.length >= 2, 'Il percorso deve contenere più passaggi');
    assert(steps.every(step => step.kind !== 'choice'), 'Nessuna scelta multipla: ogni box è un calcolo');
    assert.equal(await page.locator('.clone-solution').count(), 0, 'Soluzione anticipata');
    assert.equal(await page.getByRole('button',{name:'MODIFICA EQUAZIONE'}).count(),0);
    const firstBox=page.locator('[data-box="1"]');
    assert.equal(await firstBox.locator('[data-testid="operazione-box"] .math-content').getAttribute('aria-label'),'(7)-(3)');
    assert.equal(await firstBox.locator('[data-testid="pillola-passaggio-da-copiare"]').count(),0,'Pillola mostrata prima della verifica');

    let testedReveal = false;
    let testedWrong = false;
    for (let i=0; i<steps.length; i++) {
      const step = steps[i];
      const box = page.locator(`[data-box="${i+1}"]`);
      await box.waitFor({ timeout: 20000 });
      {
        // nessun box a scelta multipla: si risponde soltanto con un calcolo
        if (!testedReveal) {
          await box.getByRole('button', {name:'MOSTRA SOLUZIONE'}).click();
          assert(await box.getByRole('region', {name:'Soluzione e notazione da tastiera'}).isVisible());
          await box.getByRole('button', {name:'NASCONDI SOLUZIONE'}).click();
          testedReveal = true;
        }
        await box.getByRole('button', {name:'✎ DIGITA IL VALORE'}).click();
        const input = box.getByRole('textbox', {name:'Digita il valore da tastiera'});
        if (!testedWrong) {
          await input.fill('999999'); await input.press('Enter');
          assert(await box.getByRole('status').filter({hasText:/non torna ancora|non riesco/i}).isVisible(), 'La risposta errata non viene segnalata');
          assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(),0,'La pillola è apparsa dopo una risposta errata');
          testedWrong = true;
        }
        await input.fill(step.expected);
        assert.equal(await box.getByRole('status').filter({hasText:/non torna ancora|non riesco/i}).count(),0,'Il vecchio errore deve sparire non appena si modifica la risposta');
        await input.press('Enter');
      }
      await box.locator('.clone-correct-answer').waitFor({timeout:10000});
      assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"] .math-content').getAttribute('aria-label'),step.progressLatex);
      if(i===0) {
        assert((await box.locator('.clone-correct-line .math-content').getAttribute('aria-label')).includes(`=${step.expected}`),'Il verde deve mostrare l’operazione completa e il risultato');
        assert((await box.locator('.clone-pill-after .math-content').getAttribute('aria-label')).includes('x'),'La pillola deve mostrare la riga progressiva, non soltanto il risultato');
        assert.equal(await box.locator('.clone-correct-line').evaluate(e=>getComputedStyle(e).color),'rgb(37, 129, 66)');
        // UNA sola pillola bianca per box: il passaggio da copiare sta dentro di essa (la vecchia pillola blu non esiste più)
        assert.equal(await box.locator('.clone-context-pill').count(),1,'Deve esserci una sola pillola per box');
        assert.equal(await box.locator('.clone-context-pill').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)','La pillola deve avere lo sfondo bianco');
        assert.equal(await box.locator('.clone-pill-after').evaluate(e=>getComputedStyle(e).color),await box.locator('.clone-context-pill').evaluate(e=>getComputedStyle(e).color),'Il passaggio da copiare è parte della stessa pillola');
        assert.equal(await box.locator('[data-testid="operazione-box"] .katex').first().evaluate(e=>getComputedStyle(e).fontWeight),'700','Le formule del box sono in grassetto');
        await box.scrollIntoViewIfNeeded();
        await page.screenshot({path:path.join(out,`clone-${width}-3-progressione.png`)});
      }
    }
    assert(testedWrong && testedReveal);
    await page.getByRole('button', {name:'CONTINUA', exact:true}).click();
    await page.getByRole('heading', {name:'HAI TERMINATO!'}).waitFor();
    // 18/12/2026: la schermata finale non conta più i tentativi: niente stelle, niente «Risposte giuste al primo colpo».
    assert.equal(await page.getByText(/Risposte giuste al primo colpo/i).count(), 0, 'La schermata finale non deve più contare i tentativi');
    assert.equal(await page.locator('.clone-stars').count(), 0, 'La schermata finale non deve più mostrare le stelle');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'titolo-esito-finale');
    await page.screenshot({ path: path.join(out, `clone-${width}-4-finale.png`) });
    const pdf = await capturePrintedPdf(page, path.join(out, `esercizio-test-${width}.pdf`));
    assert(pdf.header.includes('Rossi Test') && pdf.header.includes('Classe 3A'), 'Dati dello studente sbagliati nel PDF');
    assert(!/primo colpo|\d+ su \d+/i.test(pdf.header), 'Il PDF non deve più contare le risposte al primo colpo');
    await page.getByRole('button', {name:'RIVEDI I PASSAGGI'}).click();
    assert.equal(await page.getByRole('button',{name:'MODIFICA EQUAZIONE'}).count(),0);
    // Attendo che l'effetto React abbia salvato il ritorno alla pagina 2;
    // ricaricare nello stesso millisecondo del click è una gara del test.
    await page.waitForFunction(n=>{try{const s=JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2'));return s.page===2&&s.answers.length===n}catch{return false}},steps.length,{timeout:10000});
    await page.reload({waitUntil:'networkidle'});
    await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor();
    const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')));
    assert.equal(saved.notation.replace(/[·*]/g,'*'), '2*x+3=7');
    assert.equal(saved.answers.length,steps.length,'Il ricaricamento deve conservare i passaggi già svolti');

    const overflow = await page.evaluate(() => ({w: document.documentElement.clientWidth, s: document.documentElement.scrollWidth}));
    assert(overflow.s <= overflow.w+1, `Overflow orizzontale pagina: ${JSON.stringify(overflow)}`);
    const criticalErrors = errors.filter(e => !e.includes('404') && !e.includes('net::ERR_') && !e.includes('Failed to load resource'));
    if (criticalErrors.length) throw new Error('Errori console: ' + criticalErrors.join('\n'));
    console.log(`PASS ${width}px (IA simulata): barra, notazione, ${steps.length} box con operazioni e pillole, errore/correzione, soluzione reversibile, feedback, PDF, rientro; no overflow.`);
  } finally { await context.close(); await browser.close(); }
}
(async () => { await run(1440, false); await run(390, true); })().catch(err => { console.error(err.stack || err); process.exitCode = 1; });

