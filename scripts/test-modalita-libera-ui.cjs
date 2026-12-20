/* Collaudo nel browser della modalità «senza feedback immediato»: menù a tendina della pagina 2,
 * registrazione dei risultati sbagliati senza alcun giudizio, box successivi calcolati sul valore scritto,
 * riepilogo con il confronto e avviso per le equazioni non supportate. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const { mockIA } = require('./mock-ia.cjs');
const assert = require('node:assert/strict');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';

async function openPage2(ctx) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('.equation-widget[data-ready="true"]').waitFor({ timeout: 60000 });
  await page.getByLabel('Cognome', { exact: true }).fill('Fittizio');
  await page.getByLabel('Nome', { exact: true }).fill('Test');
  await page.getByRole('button', { name: 'ENTRA', exact: true }).click();
  await page.getByTestId('select-modalita-box').waitFor({ timeout: 30000 });
  return { page, errors };
}

async function build(page, equation) {
  await page.getByRole('button', { name: /TRASCRIZIONE AUDIO E CON TASTIERA/ }).click();
  const field = page.getByLabel('Notazione da tastiera'); await field.waitFor(); await field.fill(equation);
  await page.getByRole('button', { name: /^CONFERMA ESERCIZIO/ }).click();
  await page.locator('[data-box="1"] .clone-answer-actions').waitFor({ timeout: 60000 });
}

async function answer(page, box, value) {
  const card = page.locator(`[data-box="${box}"]`);
  await card.getByRole('button', { name: /DIGITA IL VALORE/ }).click();
  const input = card.getByRole('textbox').first();
  await input.fill(value);
  await input.press('Enter');
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await mockIA(ctx);
  let ok = 0;
  const pass = label => { ok++; console.log('PASS', label); };

  // ---- 1) pagina 2: menù a tendina
  {
    const { page, errors } = await openPage2(ctx);
    const domainSelect = page.getByTestId('select-insieme-soluzioni');
    const modeSelect = page.getByTestId('select-modalita-box');
    assert.equal(await domainSelect.evaluate(el => el.tagName), 'SELECT');
    assert.deepEqual(await domainSelect.locator('option').allTextContents(), ['NUMERI REALI (ℝ)', 'NUMERI COMPLESSI (ℂ)']);
    assert.equal(await page.locator('fieldset.clone-domain').count(), 0, 'niente più radio per l’insieme delle soluzioni');
    assert.deepEqual(await modeSelect.locator('option').allTextContents(), ['SELEZIONA MODALITÀ DI SVOLGIMENTO', 'CON FEEDBACK IMMEDIATO SUI BOX', 'SENZA FEEDBACK IMMEDIATO (RISPOSTE LIBERE)']);
    assert.equal(await page.getByTestId('spiegazione-modalita-box').count(), 0);
    await modeSelect.selectOption('free');
    assert.match(await page.getByTestId('spiegazione-modalita-box').innerText(), /Svolgimento autonomo/);
    // 19/12/2026: il titolo del pulsante è SEMPRE «INSIEME DELLE SOLUZIONI», senza «NUMERI REALI/COMPLESSI»; la scelta resta nel menù e nel valore.
    const domainButton = page.locator('[data-testid="sezione-insieme-soluzioni"] .clone-action-main');
    assert.equal((await domainButton.innerText()).trim(), 'INSIEME DELLE SOLUZIONI');
    await domainSelect.selectOption('complex');
    assert.equal(await domainSelect.inputValue(), 'complex');
    assert.equal((await domainButton.innerText()).trim(), 'INSIEME DELLE SOLUZIONI', 'con i numeri complessi il titolo non deve cambiare');
    assert(!/REALI|COMPLESSI/i.test(await domainButton.innerText()), 'il pulsante non deve nominare reali o complessi');
    await domainSelect.selectOption('real');
    assert.equal((await domainButton.innerText()).trim(), 'INSIEME DELLE SOLUZIONI');
    pass('pagina 2: due menù a tendina (insieme delle soluzioni e modalità di svolgimento)');
    assert.deepEqual(errors, []);
    await page.close();
  }

  // ---- 2) svolgimento libero con delta sbagliato
  {
    const { page, errors } = await openPage2(ctx);
    await page.getByTestId('select-modalita-box').selectOption('free');
    await build(page, '2*x^2+3*x-2=0');
    assert.match(await page.getByTestId('totale-box-ia').innerText(), /L'IA HA COSTRUITO L'EQUAZIONE IN 3 BOX IN TOTALE/);
    assert.match(await page.getByTestId('modalita-senza-feedback').innerText(), /SENZA FEEDBACK IMMEDIATO/);
    const buttons = await page.locator('[data-box="1"] button').allTextContents();
    assert(!buttons.some(t => /MOSTRA SOLUZIONE|COMPLETA ESERCIZIO/.test(t)), 'in modalità libera niente soluzione né completamento: ' + buttons.join('|'));
    assert(buttons.some(t => /DETTATURA VOCALE/.test(t)) && buttons.some(t => /CALCOLATRICE SCIENTIFICA/.test(t)));
    pass('pagina 3 libera: banner dei box, avviso di modalità, nessuna soluzione offerta');

    await answer(page, 1, '36'); // il delta esatto è 25
    await page.locator('[data-box="1"] .clone-recorded-badge').waitFor({ timeout: 20000 });
    const box1 = await page.locator('[data-box="1"]').innerText();
    assert.match(box1, /RISULTATO REGISTRATO/);
    assert(!/✓|CORRETTO|ERRAT|SBAGLIAT|Controlla/i.test(box1), 'nessun feedback immediato: ' + box1);
    pass('delta sbagliato (36): registrato senza alcun feedback');

    await page.locator('[data-box="2"]').waitFor({ timeout: 20000 });
    const box2 = await page.locator('[data-box="2"]').innerText();
    assert(/36/.test(box2) || await page.locator('[data-box="2"] .katex-mathml').allTextContents().then(t => t.join(' ').includes('36')), 'il box 2 usa il delta scritto (36): ' + box2);
    pass('box 2 aperto in base al delta sbagliato');

    await answer(page, 2, '3/4');  // (-3+6)/4
    await page.locator('[data-box="3"]').waitFor({ timeout: 20000 });
    await answer(page, 3, '-9/4'); // (-3-6)/4
    await page.locator('[data-testid="risultato-scorribile"]').first().waitFor({ timeout: 20000 });
    const finalText = await page.locator('.clone-final').innerText();
    assert.match(finalText, /RISULTATO OTTENUTO DAI TUOI CALCOLI/);
    assert(/3/.test(finalText) && /9/.test(finalText), 'risultato finale dell’utente: ' + finalText);
    await page.getByRole('button', { name: 'CONTINUA', exact: true }).click();
    const summary = await page.getByTestId('riepilogo-senza-feedback').innerText();
    assert.match(summary, /RISULTATO OTTENUTO DAI TUOI CALCOLI/);
    assert.match(summary, /SOLUZIONE MATEMATICA ESATTA/);
    pass('riepilogo finale: risultato dell’utente e soluzione esatta a confronto');
    assert.deepEqual(errors, []);
    await page.close();
  }

  // ---- 3) equazione lineare: coefficiente sbagliato al primo box
  {
    const { page, errors } = await openPage2(ctx);
    await page.getByTestId('select-modalita-box').selectOption('free');
    await build(page, '3*x-5=2*x+4');
    await answer(page, 1, '2'); // esatto 1
    await page.locator('[data-box="1"] .clone-recorded-badge').waitFor({ timeout: 20000 });
    await page.locator('[data-box="2"]').waitFor({ timeout: 20000 });
    await answer(page, 2, '4.5'); // esatto 9: il coefficiente (2) e 4,5 portano a un terzo box (4,5 : 2)
    await page.locator('[data-box="3"]').waitFor({ timeout: 20000 });
    assert.match(await page.getByTestId('totale-box-ia').innerText(), /BOX ATTUALI APERTI IN BASE AI TUOI RISULTATI: 3/);
    await answer(page, 3, '9/4');
    await page.locator('.clone-final').waitFor({ timeout: 20000 });
    const linearFinal = await page.locator('.clone-final').innerText();
    assert.match(linearFinal, /RISULTATO OTTENUTO DAI TUOI CALCOLI/);
    assert(/9/.test(linearFinal) && /4/.test(linearFinal), 'risultato lineare dell’utente: ' + linearFinal);
    pass('equazione lineare: due risultati sbagliati e un terzo box aperto in base ad essi');
    assert.deepEqual(errors, []);
    await page.close();
  }

  // ---- 4) equazione non supportata: avviso e percorso guidato (con ✓)
  {
    const { page, errors } = await openPage2(ctx);
    await page.getByTestId('select-modalita-box').selectOption('free');
    await build(page, 'x^4-5*x^2+4=0');
    await page.getByTestId('modalita-libera-non-disponibile').waitFor({ timeout: 20000 });
    assert.equal(await page.getByTestId('modalita-senza-feedback').count(), 0);
    pass('equazione non supportata: avviso chiaro e percorso con feedback');
    assert.deepEqual(errors, []);
    await page.close();
  }

  // ---- 5) modalità guidata: feedback immediato invariato
  {
    const { page, errors } = await openPage2(ctx);
    await page.getByTestId('select-modalita-box').selectOption('guided');
    await build(page, '2*x+1=5');
    await answer(page, 1, '7'); // esatto 4
    await page.locator('[data-box="1"] .clone-feedback').waitFor({ timeout: 20000 });
    assert.equal(await page.locator('[data-box="1"] .clone-recorded-badge').count(), 0);
    pass('modalità guidata: un risultato sbagliato riceve ancora il feedback');
    assert.deepEqual(errors, []);
    await page.close();
  }

  await browser.close();
  console.log(`\n${ok} controlli superati`);
})().catch(e => { console.error('FAIL', e.message.split('\n').slice(0, 6).join('\n')); process.exit(1); });
