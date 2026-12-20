/* Percorso reale di un'equazione con frazioni (due divisioni di polinomio per monomio, poi la somma delle frazioni che porta alla
 * forma normale in UN box) in browser simulato, con IA simulata e dati sintetici.
 * Verifica sequenza, nascondimento della forma normale prima del suo box, errore, rientro e stampa. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {mockIA}=require('./mock-ia.cjs');
const {capturePrintedPdf}=require('./cattura-pdf-test.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/forma-normale-ui';fs.mkdirSync(out,{recursive:true});
const equation='(x^2-1)/2=(5*x-5)/4';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{for(const scenario of [
  {width:390,iframe:false,scale:1,pdf:true},
  {width:320,iframe:true,scale:1.6,pdf:false},
  {width:1440,iframe:false,scale:1,pdf:true},
 ].filter(s=>!process.env.ONLY_IFRAME||s.iframe)){
  const {width,iframe,scale,pdf}=scenario;
  const context=await browser.newContext({viewport:{width,height:844},hasTouch:width<600,isMobile:width<600});
  await mockIA(context);
  await context.addInitScript(scale=>{try{localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:scale,lineHeight:1.65,ruler:false,mode:'normale'}))}catch{}},scale);
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  try{
   let target=page,frame=page;
   if(iframe){
    // Il contenitore non carica l'app: evitiamo che il vecchio script React
    // possa rimpiazzare l'iframe durante l'idratazione del documento padre.
    const frameUrl=new URL('/?cornice=prova-forma-normale',base).href;
    await page.setContent(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="Cornice di prova" src="${frameUrl}" style="width:100%;height:844px;border:0"></iframe></body></html>`);
    target=page.frameLocator('iframe');
    frame=await page.locator('iframe').elementHandle().then(h=>h.contentFrame());
   }else await page.goto(base,{waitUntil:'networkidle'});
   await target.getByRole('heading',{name:/CALCOLATRICE METACOGNITIVA/}).waitFor({timeout:30000});
   await target.locator('.equation-widget[data-ready="true"]').waitFor({timeout:30000});
   await target.getByLabel('Cognome').fill('Fittizio');
   await target.getByLabel('Nome',{exact:true}).fill('Test');
   await target.getByRole('button',{name:'ENTRA',exact:true}).click();
   await target.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
   await target.getByLabel('Notazione da tastiera').fill(equation);
   await target.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
   await target.locator('[data-box="1"]').waitFor({timeout:35000});
   const getState=()=>frame.evaluate(()=>{const token=new URLSearchParams(location.search).get('cornice');const key='widget-equazioni-calcoli-v2'+(window.self!==window.top&&token?`:cornice`:'');return JSON.parse(sessionStorage.getItem(key));});
   const state=await getState(),steps=state.exercise.steps;
   assert.equal(state.exercise.original.replace(/[⁄÷]/g,'/').replace(/[·×]/g,'*'),equation);
   assert(steps.every(s=>s.kind!=='choice'),'Nessuna scelta multipla: ogni box è un calcolo');
   assert.equal(steps.filter(s=>/divisione di monomio e polinomio/i.test(s.title)).length,2,'Due divisioni di polinomio per monomio');
   const normalIndex=steps.findIndex(s=>/somma o differenza fra due frazioni/i.test(s.title));
   const mcmIndex=normalIndex;                       // il box della somma contiene anche il minimo comune multiplo (4)
   assert(mcmIndex===2&&normalIndex>=0);assert.equal(steps[mcmIndex].expected,'3/4');
   const finalTex=steps[normalIndex].equationProgressLatex||steps[normalIndex].progressLatex;
   await target.locator('[data-box="1"]').scrollIntoViewIfNeeded();
   await page.screenshot({path:`${out}/inizio-${width}${iframe?'-iframe':''}.png`});
   for(let i=0;i<steps.length;i++){
    const step=steps[i],box=target.locator(`[data-box="${i+1}"]`);
    await box.waitFor({timeout:20000});
    assert.equal(await target.locator(`[data-box="${i+2}"]`).count(),0,`Box ${i+2} anticipato`);
    assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(),0,`Risultato anticipato nel box ${i+1}`);
    if(i<normalIndex){
      const visible=await target.locator('[data-testid="operazione-box"] .math-content, [data-testid="pillola-passaggio-da-copiare"] .math-content').evaluateAll(xs=>xs.map(x=>x.getAttribute('aria-label')));
      assert(!visible.includes(finalTex),'Forma normale mostrata prima del relativo box');
    }
    {
      await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
      const input=box.getByLabel('Digita il valore da tastiera');
      if(i===mcmIndex){
       await box.scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/mcm-${width}${iframe?'-iframe':''}.png`});
       await input.fill('5');await input.press('Enter');assert(await box.getByRole('status').filter({hasText:/non torna ancora/i}).isVisible());
       assert.equal(await target.locator(`[data-box="${i+2}"]`).count(),0,'Il box successivo appare con risposta errata');
      }
      await input.fill(step.expected);await input.press('Enter');
    }
    await box.locator('.clone-correct-answer').waitFor({timeout:15000});
    if(i===mcmIndex&&!iframe){
      await frame.waitForFunction(n=>{try{return JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')).answers.length===n}catch{return false}},i+1,{timeout:10000});
      await page.reload({waitUntil:'networkidle'});
      await target.locator(`[data-box="${i+2}"]`).waitFor({timeout:15000});
      const restored=await getState();assert.equal(restored.answers.length,i+1,'Avanzamento perso al rientro diretto');
    }
   }
   await target.getByRole('heading',{name:'RISULTATO FINALE'}).waitFor();
   await target.getByRole('button',{name:'CONTINUA',exact:true}).click();
   await target.getByRole('heading',{name:'HAI TERMINATO!'}).waitFor();
   if(pdf){const output=`${out}/esercizio-${width}.pdf`;const data=await capturePrintedPdf(page,output,frame);assert(data.header.includes('Fittizio Test'));}
   const overflow=await frame.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
   assert(overflow.s<=overflow.w+1,`Overflow orizzontale ${JSON.stringify(overflow)}`);
   assert.deepEqual(errors,[]);
   if(iframe){
    // Il comportamento chiesto per la cornice è differente dal percorso
    // diretto: Ricarica deve ripartire dalla prima pagina, senza residui.
    await frame.goto(frame.url(),{waitUntil:'networkidle'});
    await target.locator('.equation-widget[data-ready="true"]').waitFor({timeout:30000});
    await target.getByRole('heading',{name:/CALCOLATRICE METACOGNITIVA/}).waitFor({timeout:15000});
    assert.equal(await target.locator('[data-box]').count(),0,'La cornice non è ripartita da capo');
    assert.equal(await target.getByLabel('Nome',{exact:true}).inputValue(),'');
    const restarted=await getState();assert.equal(restarted.page,0);assert.equal(restarted.answers.length,0);
   }
   console.log(`PASS ${width}px ${iframe?'iframe':'diretto'} ${Math.round(scale*100)}%: ${steps.length} box, somma delle frazioni, risposta errata, ${iframe?'riavvio della cornice':'rientro diretto'}, ${pdf?'PDF e ':''}nessuna soluzione anticipata; IA simulata.`);
  }finally{await context.close();}
 }}finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

