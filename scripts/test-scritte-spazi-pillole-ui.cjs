/* Collaudo mirato delle scritte della foto e degli spazi intorno alle pillole.
 * Chromium, dati fittizi e IA simulata: non certifica screen reader o telefoni fisici. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),crypto=require('node:crypto');
const {mockIA}=require('./mock-ia.cjs');
const {capturePrintedPdf}=require('./cattura-pdf-test.cjs');
const {checkPdfMargins}=require('./check-pdf-margins.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/scritte-spazi';
const key='widget-equazioni-calcoli-v2';
const reference='/home/user/widget-metacognitivo-equazioni/public/guida-notazioni-matematiche.pdf';
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
fs.mkdirSync(out,{recursive:true});

async function run(browser,{width,scale=1,embedded=false,contrast=false}){
 const context=await browser.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600,acceptDownloads:true});
 if(scale!==1||contrast)await context.addInitScript(settings=>{
  try{localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:settings.scale,lineHeight:1.65,ruler:false,mode:settings.contrast?'contrasto':'normale'}));}catch{}
 },{scale,contrast});
 await mockIA(context);
 const page=await context.newPage(),errors=[];
 page.on('pageerror',err=>errors.push(String(err)));
 const name=`${width}-${Math.round(scale*100)}${embedded?'-cornice':''}${contrast?'-contrasto':''}`;
 let target=page,frame=page;
 try{
  if(embedded){
   const url=new URL('/?cornice=scritte-spazi-test',base).href;
   await page.setContent(`<html lang="it"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="App di prova" src="${url}" style="width:100%;height:900px;border:0" allow="microphone"></iframe></body></html>`);
   target=page.frameLocator('iframe');
   frame=await page.locator('iframe').elementHandle().then(handle=>handle.contentFrame());
  }else await page.goto(base,{waitUntil:'networkidle',timeout:60000});
  await target.locator('.equation-widget[data-ready="true"]').waitFor({timeout:60000});
  await target.getByLabel('Cognome',{exact:true}).fill('Fittizio');
  await target.getByLabel('Nome',{exact:true}).fill('Test');
  await target.getByRole('button',{name:'ENTRA',exact:true}).click();
  await target.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  const panel=target.locator('#pannello-audio'),field=target.getByLabel('Notazione da tastiera');
  await field.waitFor();
  assert.equal(await target.locator('#esempi-sistemi-radici').count(),0,'Il blocco della foto deve essere rimosso dal DOM');
  assert.equal(await target.locator('.clone-notation-help').count(),0);
  const content=await panel.innerText();
  for(const text of ['Per un sistema, separa','Per un prodotto:','I parametri letterali non hanno ancora','Per una radice nei REALI:','con indice negativo:']){
   assert(!content.includes(text),`Riga indesiderata nel pannello: ${text}`);
  }
  assert.equal(await field.getAttribute('aria-describedby'),'guida-notazione-pannello');
  const guide=target.locator('#guida-notazione-pannello');
  assert(await guide.isVisible(),'Il collegamento alla guida deve restare visibile');
  assert.equal(await guide.getAttribute('href'),'/guida-notazioni-matematiche.pdf');
  assert.notEqual(await guide.getAttribute('download'),null);
  assert.match(await guide.innerText(),/ISTRUZIONI PER SCRIVERE DA TASTIERA/);
  await guide.scrollIntoViewIfNeeded();
  await page.screenshot({path:`${out}/pannello-${name}.png`});
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:15000}),guide.click()]);
  const downloaded=`${out}/guida-${name}.pdf`;await download.saveAs(downloaded);
  assert.equal(hash(downloaded),hash(reference),'Il download non coincide con la guida originale');

  // Una frazione verificata produce più box e mette alla prova la forma
  // non semplificata, le lettere, la sessione e la progressione del PDF.
  await field.fill('x/2+x/3=1');
  await target.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  await target.locator('[data-box="1"] .clone-answer-actions').waitFor({timeout:60000});
  const sessionKey=embedded?`${key}:cornice`:key;
  const state=await frame.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),sessionKey);
  assert(state.exercise.steps.length>=2,'Servono più box per controllare lo stesso stile');
  const measures=[];
  for(let i=0;i<state.exercise.steps.length;i++){
   const card=target.locator(`[data-box="${i+1}"]`);await card.locator('.clone-answer-actions').waitFor({timeout:30000});
   assert.equal(await card.locator('.clone-pill-after').count(),0,'La parte «dopo» della pillola non deve comparire prima della conferma');
   await card.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
   const input=card.getByLabel('Digita il valore da tastiera');
   await input.fill(i===0?'(3+2)/6*x':state.exercise.steps[i].expected);await input.press('Enter');
   await card.locator('.clone-pill-after').waitFor({timeout:30000});
   const region=card.locator('.clone-correct-answer');
   // Una sola pillola bianca per box: la parte «dopo» (passaggio da copiare) sta DENTRO la pillola unica, sotto una riga tratteggiata.
   assert.equal(await card.locator('.clone-context-pill').count(),1,'Deve esserci una sola pillola per box');
   assert.equal(await card.locator('.clone-blue-pill').count(),0,'La pillola blu deve essere eliminata');
   const measure=await card.evaluate(el=>{
    const pillBox=el.querySelector('.clone-context-pill'),after=pillBox.querySelector('.clone-pill-after'),
     line=el.querySelector('.clone-correct-line');
    const head=pillBox.querySelector(':scope > .math-content'),a=after.getBoundingClientRect(),p=pillBox.getBoundingClientRect(),
     root=getComputedStyle(document.documentElement);
    return {above:head?a.top-head.getBoundingClientRect().bottom:null,inside:a.top>=p.top-0.5&&a.bottom<=p.bottom+0.5&&a.left>=p.left-0.5&&a.right<=p.right+0.5,
     rootFont:parseFloat(root.fontSize),lineOk:!!line,label:line?line.getAttribute('aria-label'):'',captions:el.querySelectorAll('.clone-answer-result').length,
     pillRole:pillBox.getAttribute('role'),tab:pillBox.getAttribute('tabindex'),
     math:after.querySelector('annotation[encoding="application/x-tex"]')?.textContent};
   });
   assert(Math.abs(measure.rootFont-16*scale)<0.2,`L'ingrandimento richiesto non è applicato: ${measure.rootFont}`);
   assert(measure.above===null||measure.above>=9.5,`Spazio tra le due parti della pillola insufficiente: ${JSON.stringify(measure)}`);
   assert(measure.inside,`La parte «dopo» deve stare dentro la pillola unica: ${JSON.stringify(measure)}`);
   assert(measure.lineOk,'Riga della risposta verificata mancante');
   assert.equal(measure.pillRole,'region');assert.equal(measure.tab,'0');
   assert(measure.math&&measure.label.trim(),'Formula o conferma mancanti');
   assert.equal(measure.captions,0,'Dopo una risposta corretta non deve comparire nessuna scritta sui tentativi');
   if(i===0){assert(measure.math.includes('3+2')&&measure.math.includes('x'),'La frazione confermata è stata semplificata o persa');}
   measures.push({box:i+1,above:measure.above,rootFont:measure.rootFont,math:measure.math});
   await region.scrollIntoViewIfNeeded();
   await page.screenshot({path:`${out}/box-${i+1}-${name}.png`});
   await region.screenshot({path:`${out}/risposta-${i+1}-${name}.png`});
  }
  const pills=await target.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
  const before=await frame.evaluate(k=>JSON.parse(sessionStorage.getItem(k)).answers,sessionKey);
  assert.equal(before.length,state.exercise.steps.length,'La sessione deve contenere tutte le risposte confermate');
  // L'app diretta riprende il lavoro; la cornice, per contratto, ricomincia
  // dalla prima pagina quando si ricarica. Stampiamo la cornice PRIMA di
  // ricaricarla: non chiediamo un ripristino che l'app non promette.
  if(!embedded){
   await page.reload({waitUntil:'networkidle',timeout:60000});
   await target.locator('.clone-final').waitFor({timeout:60000});
   const after=await frame.evaluate(k=>JSON.parse(sessionStorage.getItem(k)).answers,sessionKey);
   assert.deepEqual(after,before,'Le risposte confermate devono sopravvivere alla ricarica diretta');
   assert.deepEqual(await target.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents(),pills);
  }
  const extent=await frame.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert(extent.scroll<=extent.client+1,`Overflow orizzontale: ${JSON.stringify(extent)}`);
  await target.getByRole('button',{name:'CONTINUA',exact:true}).click();
  const file=`${out}/svolgimento-${name}.pdf`;
  await capturePrintedPdf(page,file,frame,pills);checkPdfMargins(file);
  if(embedded){
   await frame.goto(frame.url(),{waitUntil:'networkidle',timeout:60000});
   await target.locator('.equation-widget[data-ready="true"]').waitFor({timeout:60000});
   assert(await target.getByRole('heading',{name:/CALCOLATRICE METACOGNITIVA/}).isVisible(),'La cornice ricaricata deve mostrare la pagina iniziale');
  }
  assert.deepEqual(errors,[],'Errore JavaScript rilevato');
  console.log(`PASS ${name}: tre istruzioni rimosse, guida originale scaricabile, ${measures.length} pillole distanziate, ${embedded?'riavvio della cornice':'ripristino della sessione'} e PDF fedeli; IA simulata.`,JSON.stringify(measures));
 }finally{await context.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  await run(browser,{width:390});
  await run(browser,{width:1440});
  await run(browser,{width:320,scale:1.6,embedded:true,contrast:true});
 }finally{await browser.close();}
})().catch(err=>{console.error(err.stack||err);process.exitCode=1});

