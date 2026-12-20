/* Sequenza stabile dei box numerici nel browser: dati e quesiti interamente fittizi.
 * L'app propone SOLO calcoli numerici (nessuna scelta multipla): in un esercizio vero di 6 box, costruito dalla UI, si controlla che
 *  - non esista nessuna opzione a scelta (.clone-choice) e nessun pulsante VERIFICA;
 *  - una risposta errata non faccia comparire il box successivo e dia un'indicazione;
 *  - il rientro (ricarica) riprenda i progressi realmente salvati;
 *  - la soluzione volontaria sia reversibile e mostri la risposta attesa;
 *  - l'ordine dei box e il testo registrato restino quelli attesi fino a RISULTATO FINALE. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const {mockIA}=require('./mock-ia.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const key='widget-equazioni-calcoli-v2';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try {for(const width of [390,1440]){
  const ctx=await browser.newContext({viewport:{width,height:844},hasTouch:width<500,isMobile:width<500});
  await mockIA(ctx);
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  try{
   await page.goto(base,{waitUntil:'networkidle'});
   await page.getByLabel('Cognome',{exact:true}).fill('Fittizio');await page.getByLabel('Nome',{exact:true}).fill('Prova');
   await page.getByRole('button',{name:'ENTRA',exact:true}).click();
   await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
   await page.getByLabel('Notazione da tastiera').fill('(3*x+1)*(2*x-2)=3');
   await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
   await page.locator('[data-box="1"]').waitFor({timeout:35000});
   const definitions=await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)).exercise.steps,key);
   assert.equal(definitions.length,6);
   for(let i=0;i<definitions.length;i++){
    const step=definitions[i],box=page.locator(`[data-box="${i+1}"]`);
    await box.waitFor();
    assert.equal(await page.locator('.clone-choice').count(),0,`${width} box ${i+1}: nessuna scelta multipla`);
    assert.equal(await box.getByRole('button',{name:'VERIFICA',exact:true}).count(),0,`${width} box ${i+1}: nessun pulsante VERIFICA`);
    assert.equal(await page.locator(`[data-box="${i+2}"]`).count(),0,`${width}: il box ${i+2} compare in anticipo`);
    await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
    const input=box.getByLabel('Digita il valore da tastiera');
    if(i===0){
      await input.fill('999');await input.press('Enter');
      assert(await box.getByRole('status').filter({hasText:/non torna ancora/i}).isVisible(),'Una risposta errata deve dare un\u2019indicazione');
      assert.equal(await page.locator('[data-box="2"]').count(),0,'Il box successivo non deve comparire con una risposta errata');
    }
    if(i===1){
      await page.reload({waitUntil:'networkidle'});await box.waitFor({timeout:35000});
      assert.equal(await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)).answers.length,key),1,'Il rientro deve conservare la prima risposta');
      assert.equal(await page.locator('[data-box="1"] .clone-correct-answer').count(),1,'Il box 1 resta risolto dopo il rientro');
      await box.getByRole('button',{name:'MOSTRA SOLUZIONE'}).click();
      const solution=await box.getByRole('region',{name:'Soluzione e notazione da tastiera'}).textContent();
      assert(solution.replace(/[\s*]/g,'').includes(step.expected.replace(/[\s*]/g,'')),'La soluzione volontaria deve mostrare la risposta attesa');
      await box.getByRole('button',{name:'NASCONDI SOLUZIONE'}).click();
      assert.equal(await box.getByRole('region',{name:'Soluzione e notazione da tastiera'}).count(),0,'La soluzione deve poter essere nascosta di nuovo');
      await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
    }
    await box.getByLabel('Digita il valore da tastiera').fill(step.expected);await box.getByLabel('Digita il valore da tastiera').press('Enter');
    await box.locator('.clone-correct-answer').waitFor();
    const recorded=await box.locator('.clone-correct-line').textContent();assert(recorded.replace(/\s/g,'').length>0,`Box ${i+1}: risposta registrata assente`);
   }
   assert.equal(await page.getByRole('heading',{name:'RISULTATO FINALE'}).count(),1);
   assert.deepEqual(errors,[]);
   console.log(`PASS ${width}px: 6 box numerici in sequenza, nessuna scelta multipla, errore senza avanzamento, rientro, soluzione volontaria reversibile.`);
  }finally{await ctx.close();}
 }}finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});
