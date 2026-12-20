/* Collaudo UI sintetico: nessun dato reale, IA simulata; copre desktop,
 * telefono, iframe, rientro, nascondimento, errore e quaderno PDF. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {mockIA}=require('./mock-ia.cjs');
const {capturePrintedPdf}=require('./cattura-pdf-test.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/calcoli-ui-17nov';fs.mkdirSync(out,{recursive:true});
const key='widget-equazioni-calcoli-v2';      // sessione corrente
const oldKey='widget-equazioni-calcoli-v1';   // sessione precedente: letta, mai modificata né rimossa
async function waitState(frame,key,count){
 await frame.waitForFunction(({key,count})=>{try{return JSON.parse(sessionStorage.getItem(key)).answers.length===count}catch{return false}},{key,count},{timeout:15000});
}
async function scenario(browser,{width,iframe,equation,pdf,scale=1}){
 const context=await browser.newContext({viewport:{width,height:844},hasTouch:width<600,isMobile:width<600});
 await mockIA(context);
 await context.addInitScript(scale=>{try{localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:scale,lineHeight:1.65,ruler:false,mode:'normale'}))}catch{}},scale);
 const page=await context.newPage(),errors=[],requests=[];page.on('pageerror',error=>errors.push(String(error)));
 page.on('request',request=>{if(new URL(request.url()).pathname==='/api/ai/prepara')requests.push(request.postDataJSON());});
 try {
  let target=page,frame=page;
  const sessionKey=iframe?`${key}:cornice`:key;
  if(iframe){
   const url=new URL('/?cornice=prova-calcoli',base).href;
   await page.setContent(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="Cornice di prova" src="${url}" style="width:100%;height:844px;border:0"></iframe></body></html>`);
   target=page.frameLocator('iframe');frame=await page.locator('iframe').elementHandle().then(h=>h.contentFrame());
  }else await page.goto(base,{waitUntil:'networkidle'});
  await target.locator('.equation-widget[data-ready="true"]').waitFor({timeout:30000});
  await target.getByLabel('Cognome',{exact:true}).fill('Fittizio');
  await target.getByLabel('Nome',{exact:true}).fill('Prova');
  await target.getByRole('button',{name:'ENTRA',exact:true}).click();
  await target.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await target.getByLabel('Notazione da tastiera').fill(equation);
  await target.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  await target.locator('[data-box="1"]').waitFor({timeout:45000});
  await waitState(frame,sessionKey,0);
  const initial=await frame.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),sessionKey),steps=initial.exercise.steps;
  assert(steps.every(s=>s.kind!=='choice'&&!s.options?.length),'Il percorso contiene ancora domande a scelta');
  assert(requests.length>0&&requests.every(r=>r.steps.every(s=>!('expected' in s)&&!('options' in s)&&s.kind!=='choice')),'La preparazione IA riceve soluzioni o scelte');
  const first=target.locator('[data-box="1"]');
  await first.locator('[data-testid="risposta-box-1"]').waitFor({timeout:30000});
  await first.scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/box-iniziale-${width}${iframe?'-iframe':''}.png`});
  for(let i=0;i<steps.length;i++){
   const step=steps[i],box=target.locator(`[data-box="${i+1}"]`);await box.waitFor({timeout:20000});
   assert.equal(await target.locator('.clone-choice').count(),0,'Pulsante di risposta multipla presente');
   assert.equal(await target.locator(`[data-box="${i+2}"]`).count(),0,`Box ${i+2} anticipato`);
   assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(),0,`Risposta anticipata nel box ${i+1}`);
   assert.equal(await box.locator('[data-testid="soluzione-calcolatrice"]').count(),0,'Soluzione mostrata senza richiesta');
   if(i===0){
    await box.getByRole('button',{name:'MOSTRA SOLUZIONE'}).click();
    // la soluzione volontaria mostra la formula e, sotto, «DA TASTIERA: …» con la stessa risposta da digitare
    assert(await box.getByRole('region',{name:'Soluzione e notazione da tastiera'}).isVisible());
    const typed=(await box.getByTestId('soluzione-da-tastiera').textContent()).replace(/[*\s]/g,'');
    assert.equal(typed,step.expected.replace(/[*\s]/g,''),'La notazione da tastiera della soluzione non coincide con la risposta attesa');
    await box.getByRole('button',{name:'NASCONDI SOLUZIONE'}).click();
    assert.equal(await box.locator('[data-testid="soluzione-calcolatrice"]').count(),0);
   }
   await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
   const input=box.getByLabel('Digita il valore da tastiera');
   if(i===0){
    await box.scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/primo-box-${width}${iframe?'-iframe':''}.png`});
    await input.fill('999999');await input.press('Enter');
    assert(await box.getByRole('status').filter({hasText:/non torna ancora/i}).isVisible(),'Un errore non dà feedback');
    assert.equal(await target.locator(`[data-box="${i+2}"]`).count(),0,'Avanza dopo una risposta errata');
    assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(),0,'Pillola mostrata dopo una risposta errata');
   }
   await input.fill(step.expected);await input.press('Enter');
   await box.locator('.clone-correct-answer').waitFor({timeout:15000});
   if(!iframe&&i===0){
    await waitState(frame,sessionKey,1);await page.reload({waitUntil:'networkidle'});
    await target.locator('[data-box="2"]').waitFor({timeout:20000});
    assert.equal((await frame.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),sessionKey)).answers.length,1,'Rientro perso');
   }
  }
  await target.getByRole('heading',{name:'RISULTATO FINALE'}).waitFor({timeout:15000});
  assert.equal(await target.locator('.clone-choice').count(),0);
  const visiblePills=await target.locator('[data-testid="pillola-passaggio-da-copiare"] .math-content').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label')));
  assert.equal(visiblePills.length,steps.length,'Non tutte le pillole sono state confermate');
  await target.getByRole('button',{name:'CONTINUA',exact:true}).click();
  await target.getByRole('heading',{name:'HAI TERMINATO!'}).waitFor();
  if(pdf){
   const result=await capturePrintedPdf(page,`${out}/quaderno-${width}.pdf`,frame,visiblePills);
   assert(result.header.includes('Fittizio Prova'));
  }
  const overflow=await frame.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert(overflow.scroll<=overflow.width+1,`Overflow: ${JSON.stringify(overflow)}`);
  assert.deepEqual(errors,[],'Errore JavaScript nella UI');
  if(iframe){
   await frame.goto(frame.url(),{waitUntil:'networkidle'});
   await target.locator('.equation-widget[data-ready="true"]').waitFor({timeout:30000});
   await target.getByRole('heading',{name:/CALCOLATRICE METACOGNITIVA/}).waitFor();
   assert.equal(await target.locator('[data-box]').count(),0,'Cornice non riavviata');
  }
  console.log(`PASS ${width}px ${iframe?'iframe':'diretto'}: ${steps.length} box numerici, nessuna scelta, soluzione volontaria reversibile, ${iframe?'riavvio cornice':'rientro'}, ${pdf?'quaderno PDF, ':''}IA simulata.`);
 }finally{await context.close();}
}
async function rejectParam(browser){
 const ctx=await browser.newContext({viewport:{width:390,height:844}});await mockIA(ctx);const p=await ctx.newPage();
 try{await p.goto(base,{waitUntil:'networkidle'});await p.locator('.equation-widget[data-ready="true"]').waitFor();
  await p.getByLabel('Cognome').fill('Fittizio');await p.getByLabel('Nome',{exact:true}).fill('Prova');
  await p.getByRole('button',{name:'ENTRA',exact:true}).click();await p.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await p.getByLabel('Notazione da tastiera').fill('a*x+b=0');await p.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  await p.getByText(/parametri letterali servono passaggi simbolici/i).waitFor();
  assert.equal(await p.locator('[data-box]').count(),0);console.log('PASS: parametri simbolici rifiutati con spiegazione, nessuna soluzione inventata.');
 }finally{await ctx.close();}
}
async function legacy(browser){
 const ctx=await browser.newContext();await mockIA(ctx);
 const previous={page:2,student:{nome:'Prova',cognome:'Fittizio',classe:'1A',data:'17/11/2026'},domain:'real',notation:'2*x+3=7',
  exercise:{original:'2*x+3=7',family:'vecchio esercizio',steps:[{title:'Vecchia scelta',kind:'choice',expected:'una',options:['una','due']}]},answers:[{value:'una',attempts:1,revealed:false}]};
 await ctx.addInitScript(({key,old})=>sessionStorage.setItem(key,JSON.stringify(old)),{key:oldKey,old:previous});
 const p=await ctx.newPage();try{
  await p.goto(base,{waitUntil:'networkidle'});await p.locator('.equation-widget[data-ready="true"]').waitFor();
  await p.locator('[data-box="1"]').waitFor();assert.equal(await p.locator('.clone-choice').count(),0);
  const stored=await p.evaluate(({key,oldKey})=>({new:JSON.parse(sessionStorage.getItem(key)),old:JSON.parse(sessionStorage.getItem(oldKey))}),{key,oldKey});
  assert.deepEqual(stored.old,previous,'La vecchia sessione è stata modificata');
  assert.equal(stored.new.answers.length,0,'Un quiz non deve diventare un calcolo confermato');
  assert(stored.new.exercise.steps.every(s=>s.kind!=='choice'));
  console.log('PASS: rientro dalla sessione precedente senza eliminare i dati e senza promuovere quiz a risposte numeriche.');
 }finally{await ctx.close();}
}
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 const only=process.env.TEST_SCENARIO||'all';
 if(only==='all'||only==='mobile')await scenario(browser,{width:390,equation:'(x^2-1)/2=(5*x-5)/4',pdf:true});
 if(only==='all'||only==='desktop')await scenario(browser,{width:1440,equation:'x+2*y=0;x-y=-1',pdf:true});
 if(only==='all'||only==='iframe')await scenario(browser,{width:320,iframe:true,equation:'2*x+3=7',scale:1.6,pdf:true});
 if(only==='all'||only==='limits')await rejectParam(browser);
 if(only==='all'||only==='legacy')await legacy(browser);
}finally{await browser.close();}})().catch(error=>{console.error(error.stack||error);process.exitCode=1});

