/* UI e PDF della revisione BES. Dati fittizi, IA simulata, Chromium headless:
 * non sono prove di accuratezza della grafia né di telefoni fisici. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const {mockIA}=require('./mock-ia.cjs');
const {capturePrintedPdf}=require('./cattura-pdf-test.cjs');
const {checkPdfMargins}=require('./check-pdf-margins.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/bes-ui-18nov';fs.mkdirSync(out,{recursive:true});
const key='widget-equazioni-calcoli-v2';
async function start(target,eq){
 await target.locator('.equation-widget[data-ready="true"]').waitFor({timeout:45000});
 await target.getByLabel('Cognome',{exact:true}).fill('Fittizio');
 await target.getByLabel('Nome',{exact:true}).fill('Test');
 await target.getByRole('button',{name:'ENTRA',exact:true}).click();
 await target.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
 await target.getByLabel('Notazione da tastiera').fill(eq);
 await target.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
 await target.locator('[data-box="1"] .clone-answer-actions').waitFor({timeout:45000});
}
async function widths(browser,width,scale=1,iframe=false){
 const context=await browser.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});
 if(scale!==1)await context.addInitScript(scale=>{try{localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:scale,lineHeight:1.65,ruler:false,mode:'normale'}))}catch{}},scale);
 await mockIA(context);const page=await context.newPage();let target=page,frame=page;const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 try{
  if(iframe){
   const url=new URL('/?cornice=bes-ui',base).href;
   await page.setContent(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="Cornice di prova" src="${url}" style="width:100%;height:900px;border:0"></iframe></body></html>`);
   target=page.frameLocator('iframe');frame=await page.locator('iframe').elementHandle().then(h=>h.contentFrame());
  } else await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  await start(target,'(2*x-3)*5*x=0');
  const box=target.locator('[data-box="1"]'),buttons=box.locator('.clone-answer-actions > button');
  assert.equal(await buttons.count(),5);
  const dimensions=await buttons.evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {label:n.textContent.trim(),width:r.width,height:r.height,left:r.left,right:r.right,top:r.top,bottom:r.bottom}}));
  if(width<640){
   assert(Math.max(...dimensions.map(v=>v.width))-Math.min(...dimensions.map(v=>v.width))<1,`${width}: larghezze diverse ${JSON.stringify(dimensions)}`);
   assert(dimensions.every(v=>v.height>=44&&v.left>=-1&&v.right<=width+1),`${width}: pulsanti tagliati o piccoli ${JSON.stringify(dimensions)}`);
   assert(dimensions.every((d,i)=>i===0||dimensions[i-1].bottom<=d.top),'I pulsanti si sovrappongono');
  }
  const overflow=await frame.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert(overflow.scroll<=overflow.width+1,`${width}: overflow ${JSON.stringify(overflow)}`);
  await box.locator('.clone-answer-actions').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.waitForTimeout(500);await page.screenshot({path:`${out}/box-${width}-${scale}${iframe?'-iframe':''}.png`});
  assert.deepEqual(errors,[]);
  console.log(`PASS UI ${width}px ${scale*100}% ${iframe?'iframe':'diretto'}: ampiezze ${dimensions.map(d=>Math.round(d.width)).join('/')}, leggibilità, assenza overflow; IA simulata.`);
 }finally{await context.close();}
}
async function answer(box,value){
 await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
 const field=box.getByLabel('Digita il valore da tastiera');await field.fill(value);await field.press('Enter');
 await box.locator('.clone-pill-after').waitFor({timeout:15000});
}
async function keyboardAndPdf(browser){
 const context=await browser.newContext({viewport:{width:390,height:900},isMobile:true,hasTouch:true});await mockIA(context);
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 try{
  await page.goto(base,{waitUntil:'networkidle'});await start(page,'x^2-34=0');
  const state=await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key);
  assert.equal(state.exercise.steps.filter(s=>/Calcolo il delta$/.test(s.title)).length,0,'Equazione pura: non usare il delta standard');
  assert.equal(state.exercise.steps.filter(s=>/Calcolo x[₁₂12]$/.test(s.title)).length,2);
  assert(!state.exercise.steps.some(s=>/verifica|radice del delta|calcolo −b|Coefficiente [abc]/i.test(s.title)));
  const firstRoot=state.exercise.steps.findIndex(s=>/Calcolo x₁$/.test(s.title));assert(firstRoot>=0);
  for(let i=0;i<firstRoot;i++){
   const box=page.locator(`[data-box="${i+1}"]`);await box.locator('.clone-answer-actions').waitFor({timeout:30000});
   await answer(box,state.exercise.steps[i].expected);
  }
  const box=page.locator(`[data-box="${firstRoot+1}"]`);await box.locator('.clone-answer-actions').waitFor({timeout:30000});
  assert.equal(await box.locator('.clone-solution').count(),0,'La soluzione è visibile prima della richiesta');
  await box.getByRole('button',{name:'MOSTRA SOLUZIONE',exact:true}).click();
  assert.equal(await box.getByTestId('soluzione-da-tastiera').textContent(),'(34)^(1/2)');
  assert.match(await box.locator('.clone-solution-math annotation').textContent(),/\\sqrt\{34\}/);
  await box.locator('.clone-solution').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.waitForTimeout(250);await page.screenshot({path:`${out}/soluzione-radice-390.png`});
  await box.getByRole('button',{name:'NASCONDI SOLUZIONE',exact:true}).click();
  assert.equal(await box.locator('.clone-solution').count(),0,'La soluzione non è reversibile');
  await answer(box,'(34)^(1/2)');
  const other=page.locator(`[data-box="${firstRoot+2}"]`);await other.locator('.clone-answer-actions').waitFor({timeout:30000});
  await answer(other,'-(34)^(1/2)');
  await page.locator('.clone-final').waitFor({timeout:30000});
  const visible=await page.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
  assert.equal(visible.length,state.exercise.steps.length);
  await page.getByRole('button',{name:'CONTINUA',exact:true}).click();
  const output=`${out}/radici-e-pillole.pdf`;
  await capturePrintedPdf(page,output,page,visible);checkPdfMargins(output);
  const pdf=cp.execFileSync('pdftotext',['-layout',output,'-'],{encoding:'utf8'});
  assert.match(pdf,/RISULTATO FINALE/);assert(!/\bVERIFICA\b/i.test(pdf));
  assert.deepEqual(errors,[]);
  console.log(`PASS notazione da tastiera e grafica √34, nascondi/mostra, ${visible.length} pillole identiche nel PDF, nessuna verifica; IA simulata.`);
 }finally{await context.close();}
}
async function alreadySolved(browser){
 const context=await browser.newContext({viewport:{width:390,height:900},isMobile:true,hasTouch:true});await mockIA(context);const page=await context.newPage();
 try{
  await page.goto(base,{waitUntil:'networkidle'});
  await page.locator('.equation-widget[data-ready="true"]').waitFor({timeout:45000});
  await page.getByLabel('Cognome',{exact:true}).fill('Fittizio');await page.getByLabel('Nome',{exact:true}).fill('Test');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await page.getByLabel('Notazione da tastiera').fill('x=3');
  await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  await page.locator('.clone-final').waitFor({timeout:45000});
  assert.equal(await page.locator('[data-box]').count(),0,'Non creare un box per ricopiare una soluzione già evidente');
  await page.getByRole('button',{name:'CONTINUA',exact:true}).click();
  assert(await page.getByText('Questo percorso non richiede calcoli aggiuntivi.').isVisible());
  assert.equal(await page.locator('.clone-stars').count(),0,'Nessuna valutazione negativa per zero box');
  console.log('PASS equazione già risolta: risultato diretto e nessun box o punteggio negativo.');
 }finally{await context.close();}
}
async function migration(browser){
 const context=await browser.newContext({viewport:{width:900,height:900}});await mockIA(context);const page=await context.newPage();
 try{
  await page.goto(base,{waitUntil:'networkidle'});await start(page,'x^2-5*x+6=0');
  const one=page.locator('[data-box="1"]');await answer(one,'1');
  const old=await page.evaluate(key=>{
   const data=JSON.parse(sessionStorage.getItem(key));data.exercise.numericPathVersion=1;
   const raw=JSON.stringify(data);sessionStorage.setItem('widget-equazioni-calcoli-v1',raw);sessionStorage.removeItem(key);return raw;
  },key);
  await page.reload({waitUntil:'networkidle'});await page.locator('[data-box="2"] .clone-answer-actions').waitFor({timeout:45000});
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('widget-equazioni-calcoli-v1')),old,'La vecchia sessione è stata sovrascritta');
  const migrated=await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key);
  assert.equal(migrated.answers.length,1);assert.equal(migrated.answers[0].value,'1');
  assert.equal(migrated.exercise.numericPathVersion,2);
  console.log('PASS migrazione conservativa della sessione: chiave precedente intatta e risposta compatibile mantenuta.');
 }finally{await context.close();}
}
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 await widths(browser,320);await widths(browser,390);await widths(browser,320,1.6,true);await widths(browser,1440);await keyboardAndPdf(browser);await alreadySolved(browser);await migration(browser);
}finally{await browser.close();}})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

