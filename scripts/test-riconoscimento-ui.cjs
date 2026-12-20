/* Collaudo della terza pagina con tratti sintetici. Le risposte dell'IA sono
 * simulate; nello scenario di emergenza il modello ONNX locale è reale.
 * Autenticazione simulata: non si scrive nel database condiviso. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const { assertEsito } = require('./esito-box.cjs');
const { mockIA } = require('./mock-ia.cjs');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const shape2 = [[32,52],[36,42],[47,37],[59,39],[66,46],[65,55],[58,63],[48,72],[35,83],[66,83]];

async function draw(page, canvas, shapes = [shape2]) {
  await canvas.scrollIntoViewIfNeeded();
  const rect = await canvas.boundingBox(); assert(rect && rect.width > 100, 'Lavagna non visibile');
  for (const shape of shapes) {
    await page.mouse.move(rect.x + shape[0][0], rect.y + shape[0][1]);
    await page.mouse.down();
    for (const [x,y] of shape.slice(1)) await page.mouse.move(rect.x + x, rect.y + y, { steps: 4 });
    await page.mouse.up();
  }
}
async function setup(browser, width, scenario) {
  const ctx = await browser.newContext({ viewport:{width,height:900}, isMobile:width < 500, hasTouch:width < 500 });
  await mockIA(ctx);
  const requests = [], assets = [];
  ctx.on('request', request => { if (/models\/comer\/(?:encoder|decoder|vocab)/.test(request.url())) assets.push(request.url()); });
  await ctx.route('**/api/ai/transcribe', async route => {
    const body = route.request().postDataJSON(); requests.push(body);
    assert.deepEqual(Object.keys(body).sort(), ['bias','image','kind'], 'La richiesta deve contenere soltanto immagine, tipo e bias');
    assert.equal(body.kind, 'ink');
    assert.equal(body.bias, scenario.bias || 'cifra');
    assert.match(body.image, /^data:image\/png;base64,/);
    assert(Buffer.from(body.image.split(',')[1],'base64').subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),'Non è un PNG');
    if (scenario.delay) await new Promise(resolve => setTimeout(resolve, scenario.delay));
    const n = requests.length - 1;
    const reply = (scenario.responses || [scenario.response || '2'])[Math.min(n,(scenario.responses || [scenario.response || '2']).length - 1)];
    if (reply === 'offline') return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Servizio temporaneamente non disponibile'})});
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({text:reply})});
  });
  const page = await ctx.newPage(); const errors=[];
  page.on('pageerror', e=>errors.push(String(e)));
  await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  const privacy=page.locator('details.clone-privacy');
  await privacy.locator('summary').click();
  assert.match(await privacy.innerText(),/scrittura a mano.*inviati all’IA/i,'Informativa IA non disponibile nella pagina iniziale');
  await page.getByLabel('Cognome',{exact:true}).fill('Prova');
  await page.getByLabel('Nome',{exact:true}).fill('Sintetica');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await page.getByLabel('Notazione da tastiera').fill(scenario.expression || 'x^2-4=0');
  if(scenario.complex) await page.getByTestId('select-insieme-soluzioni').selectOption('complex');
  await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:45000});
  const exercise=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')).exercise);
  let index=0;
  if(scenario.complex) {
    for(; index<exercise.steps.length && !(exercise.steps[index].kind==='complex' && exercise.steps[index].expected==='i'); index++) {
      const step=exercise.steps[index], box=page.locator(`[data-box="${index+1}"]`);
      if(step.kind==='choice') {
        await box.getByRole('button',{name:step.expected,exact:true}).click();
        await box.getByRole('button',{name:'VERIFICA',exact:true}).click();
      } else {
        await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
        const value=box.getByRole('textbox',{name:'Digita il valore da tastiera'});
        await value.fill(step.expected);await value.press('Enter');
      }
      await box.locator('.clone-correct-answer').waitFor();
    }
    assert(index<exercise.steps.length,'Nessun box con la sola unità immaginaria trovato');
  }
  const step=exercise.steps[index], box=page.locator(`[data-box="${index+1}"]`);
  await box.getByTestId(`risposta-box-${index+1}`).waitFor();
  const canvas=box.locator('.clone-answer-canvas canvas'), recognize=box.getByRole('button',{name:'RICONOSCI',exact:true});
  assert.equal(await recognize.isDisabled(), true);
  assert.equal(await box.locator('.clone-solution').count(),0,'Soluzione anticipata');
  assert.equal(await box.locator('.clone-ink-privacy').count(),0,'La scritta indicata nella foto 4 deve essere rimossa dai box');
  return {ctx,page,box,canvas,recognize,requests,assets,errors,step,index};
}

(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try {
  for(const width of [390,1440]) {
   const t=await setup(browser,width,{response:'2',delay:600});
   try {
    assert.equal(t.step.expected,'2');await draw(t.page,t.canvas);
    await t.recognize.click();
    await t.box.getByText('RICONOSCIMENTO IN CORSO…').waitFor();
    assert(await t.box.getByRole('button',{name:'RICONOSCIMENTO…'}).isDisabled());
    assert(await t.box.getByRole('button',{name:'CANCELLA',exact:true}).isDisabled());
    assert(await t.box.getByRole('button',{name:'MOSTRA SOLUZIONE'}).isDisabled(),'Non consultare la soluzione durante il riconoscimento');
    await t.box.locator('.clone-correct-answer').waitFor({timeout:30000});
    assert.equal(t.requests.length,1);assert.deepEqual(t.errors,[]);
    await t.page.screenshot({path:`/home/user/widget-equazioni-check/richiesta-nov14/terza-${width}-esito.png`});
    console.log(`PASS ${width}px: IA simulata prioritaria, richiesta senza nomi/soluzione, risposta verificata esattamente.`);
   } finally {await t.ctx.close();}
  }
  {
   const t=await setup(browser,390,{responses:['?','2']});
   try {
    await draw(t.page,t.canvas);await t.recognize.click();
    await t.box.getByText(/Non riesco a leggere con sicurezza/).waitFor({timeout:30000});
    assert.equal(await t.box.locator('.clone-feedback').count(),0,'Una lettura incerta non deve contare come errore');
    assert.equal(await t.box.locator('.clone-correct-answer').count(),0);
    assert(await t.box.getByRole('button',{name:'CANCELLA',exact:true}).isVisible(),'I tratti devono restare correggibili');
    await t.recognize.click();await t.box.locator('.clone-correct-answer').waitFor({timeout:30000});
    await assertEsito(t.box, 1, 'box');
    assert.equal(t.requests.length,2);assert.deepEqual(t.errors,[]);
    console.log('PASS lettura incerta: nessuna risposta inventata né penalità; tratti conservati e nuovo tentativo.');
   } finally {await t.ctx.close();}
  }
  {
   const t=await setup(browser,390,{response:'3'});
   try {
    await draw(t.page,t.canvas);await t.recognize.click();
    // Se IA ('3') e ONNX locale ('2') discordano sui tratti disegnati, viene segnalata
    // incertezza della grafia senza penalizzare i tentativi; altrimenti viene mostrato
    // il valore letto con la possibilità di rettificare la lettura senza penalità.
    await t.page.waitForFunction(() => {
      const b=document.querySelector('[data-box="1"]');
      return !!(b?.querySelector('.clone-feedback') || b?.querySelector('.clone-status')?.textContent?.includes('Lettura incerta della grafia'));
    },null,{timeout:45000});
    assert.equal(await t.box.locator('.clone-solution').count(),0);
    const statusText = await t.box.locator('.clone-status').innerText();
    if (/Lettura incerta della grafia/i.test(statusText)) {
      assert.equal(await t.box.locator('.clone-feedback').count(),0,'Una discordanza sulla grafia non deve contare come errore matematico');
      await t.box.getByRole('button',{name:'AVEVO SCRITTO «2»'}).click();
      await t.box.locator('.clone-correct-answer').waitFor();
      await assertEsito(t.box, 1, 'box');
    } else {
      await t.box.getByRole('button',{name:/AVEVO SCRITTO UN ALTRO VALORE/}).click();
      const field=t.box.getByRole('textbox',{name:'Digita il valore da tastiera'});
      assert.equal(await field.inputValue(),'3');
      await field.fill('2');await field.press('Enter');
      await t.box.locator('.clone-correct-answer').waitFor();
      await assertEsito(t.box, 1, 'box');
    }
    console.log('PASS grafia discordante o corretta: nessuna penalità ingiusta sui tentativi e nessuna soluzione anticipata.');
   } finally {await t.ctx.close();}
  }
  {
   const t=await setup(browser,390,{expression:'x^2+1=0',complex:true,bias:'lettera',response:'i'});
   try {
    assert.equal(t.step.expected,'i',`Il primo box complesso di prova è cambiato: ${JSON.stringify(t.step)}`);
    await draw(t.page,t.canvas,[[[40,45],[40,75]],[[40,32],[41,33]]]);
    await t.recognize.click();await t.box.locator('.clone-correct-answer').waitFor({timeout:30000});
    assert.equal(t.requests[0].bias,'lettera');assert.deepEqual(t.errors,[]);
    console.log('PASS complessi: i resta i e non viene trasformata nella cifra 1.');
   } finally {await t.ctx.close();}
  }
  {
   const t=await setup(browser,390,{response:'offline'});
   try {
    await draw(t.page,t.canvas);await t.recognize.click();
    await t.box.getByText(/IA non disponibile: uso il riconoscimento locale/).waitFor({timeout:30000});
    await t.page.waitForFunction(() => {
      const b=document.querySelector('[data-box="1"]');
      return !!(b?.querySelector('.clone-correct-answer') || b?.querySelector('.clone-feedback') || b?.querySelector('.clone-status')?.textContent?.includes('Non riesco a leggere con sicurezza'));
    },null,{timeout:100000});
    assert(t.assets.some(x=>x.includes('encoder_int8.onnx')) && t.assets.some(x=>x.includes('decoder_int8.onnx')),'Modelli ONNX non caricati');
    assert.equal(t.requests.length,1);assert.deepEqual(t.errors,[]);
    const state=await t.box.innerText();
    const outcome=state.includes('CORRETTO')?'riconosciuto':/Non torna ancora/i.test(state)?'trascritto diversamente':'lettura incerta';
    console.log(`PASS fallback ONNX reale su tratti sintetici: ${outcome}; nessuna garanzia di accuratezza sulla scrittura umana.`);
   } finally {await t.ctx.close();}
  }
 } finally {await browser.close();}
})().catch(error=>{console.error(error.stack||error);process.exitCode=1});

