/* Collaudo UI/PDF su desktop, telefono emulato e cornice 320px al 160%.
 * I nomi sono fittizi, l'IA di preparazione è simulata e non si modifica
 * alcun database. La prova non sostituisce un telefono o uno screen reader reali. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {mockIA}=require('./mock-ia.cjs');
const {capturePrintedPdf}=require('./cattura-pdf-test.cjs');
const {checkPdfMargins}=require('./check-pdf-margins.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const output='/home/user/widget-equazioni-check/multi-fattori-addendi-ui';
const key='widget-equazioni-calcoli-v2';
fs.mkdirSync(output,{recursive:true});

async function enter(target,equation){
 await target.locator('.equation-widget[data-ready="true"]').waitFor({timeout:60000});
 await target.getByLabel('Cognome',{exact:true}).fill('Prova');
 await target.getByLabel('Nome',{exact:true}).fill('Fittizia');
 await target.getByRole('button',{name:'ENTRA',exact:true}).click();
 await target.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
 await target.getByLabel('Notazione da tastiera').fill(equation);
 await target.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
 await target.locator('[data-box="1"] .clone-answer-actions').waitFor({timeout:60000});
}
async function run(browser,{width,embedded=false,scale=1,contrast=false,system=false}){
 const context=await browser.newContext({viewport:{width,height:width<600?844:900},isMobile:width<600,hasTouch:width<600,acceptDownloads:true});
 if(scale!==1||contrast)await context.addInitScript(settings=>{
  try{localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:settings.scale,lineHeight:1.65,ruler:false,mode:settings.contrast?'contrasto':'normale'}));}catch{}
 },{scale,contrast});
 await mockIA(context);
 const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
 let target=page,frame=page;const name=`${width}-${Math.round(scale*100)}${embedded?'-cornice':''}${system?'-sistema':''}`;
 try{
  if(embedded){
   const url=new URL('/?cornice=multi-gruppi-test',base).href;
   await page.setContent(`<html lang="it"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="App di prova" src="${url}" style="width:100%;height:900px;border:0" allow="microphone"></iframe></body></html>`);
   target=page.frameLocator('iframe');frame=await page.locator('iframe').elementHandle().then(h=>h.contentFrame());
  }else await page.goto(base,{waitUntil:'networkidle',timeout:60000});
  const equation=system?'2*y^2+2*y+4*x=6;y^2+3*y+2*x=4':'x+2*4*4+2*2*2=0';
  await enter(target,equation);
  const sessionKey=embedded?`${key}:cornice`:key;
  const state=await frame.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),sessionKey),steps=state.exercise.steps;
  if(system){
   // x è di primo grado: il sistema si risolve per sostituzione (non più per risultante).
   assert(!steps.some(s=>/^Risultante/.test(s.title)),'Sistema con incognita ricavabile: metodo di sostituzione');
   assert(/^Equazione in y/.test(steps[0].title),'Il primo box appartiene all\u2019equazione ottenuta per sostituzione');
   assert.equal(steps[steps.length-1].expected,'9/8','Ultimo box: valore di x');
  }else{
   assert.deepEqual(steps.map(s=>s.expected),['32','8','40']);
   assert.equal(steps.length,3,'Due prodotti e una somma, non sette conti a coppie');
  }
  const first=target.locator('[data-box="1"]');
  if(!system){
   const instruction=(await first.innerText()).replace(/\s+/g,' ');
   const prompt=(await first.locator('.clone-step-prompt').textContent()||'').replace(/\s+/g,' ');
   assert.match(prompt,/Moltiplico tutti i fattori indicati/i,`Guida chiara per un prodotto numerico: ${prompt}`);
   assert(!/parte letterale|esponenti delle lettere|monomio completo/i.test(instruction),`Nessun riferimento a lettere inesistenti: ${instruction}`);
  }
  assert.equal(await target.locator('[data-box]').count(),1,'Il box successivo non deve essere anticipato');
  assert.equal(await first.locator('.clone-pill-after').count(),0,'La pillola non deve essere anticipata');
  await first.scrollIntoViewIfNeeded();await page.screenshot({path:`${output}/inizio-${name}.png`});
  if(!system){
   await first.getByRole('button',{name:'MOSTRA SOLUZIONE',exact:true}).click();
   assert.equal(await first.locator('[data-testid="soluzione-calcolatrice"]').count(),1);
   await first.getByRole('button',{name:'NASCONDI SOLUZIONE',exact:true}).click();
   assert.equal(await first.locator('[data-testid="soluzione-calcolatrice"]').count(),0);
  }
  for(let i=0;i<steps.length;i++){
   const card=target.locator(`[data-box="${i+1}"]`);await card.locator('.clone-answer-actions').waitFor({timeout:30000});
   assert.equal(await target.locator(`[data-box="${i+2}"]`).count(),0,`Box ${i+2} anticipato`);
   assert.equal(await card.locator('.clone-pill-after').count(),0,`Risultato anticipato nel box ${i+1}`);
   await card.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
   const input=card.getByLabel('Digita il valore da tastiera');
   if(!system&&i===0){
    assert(!/parte letterale/i.test(await input.getAttribute('placeholder')||''),'Il suggerimento della tastiera non deve chiedere lettere assenti');
    await input.fill('31');await input.press('Enter');
    await card.getByText(/Non torna ancora/i).waitFor({timeout:10000});
    assert.equal(await target.locator('[data-box="2"]').count(),0,'Risposta sbagliata non deve far avanzare');
   }
   await input.fill(steps[i].expected);await input.press('Enter');
   await card.locator('.clone-pill-after').waitFor({timeout:30000});
   const clipped=await frame.evaluate(boxIndex=>{
    const card=document.querySelector(`[data-box="${boxIndex}"]`),outer=card.getBoundingClientRect();
    return [...card.querySelectorAll('.clone-step-guidance,.clone-step-operation,.clone-pill-after,.clone-guidance-item .clone-formula-scroll')]
     .map(node=>node.getBoundingClientRect()).filter(r=>r.left<outer.left-2||r.right>outer.right+2).length;
   },i+1);
   assert.equal(clipped,0,`Formula tagliata o esterna al box ${i+1}: ${name}`);
   if(!system&&i===0){
    const firstPill=await card.locator('.clone-pill-after annotation[encoding="application/x-tex"]').textContent();
    assert(firstPill.includes('32')&&firstPill.includes('2\\cdot 2\\cdot 2'),'Il prodotto successivo deve rimanere visibile e non svolto');
    assert(!firstPill.includes('40'),'La somma non deve essere anticipata');
    await card.scrollIntoViewIfNeeded();await page.screenshot({path:`${output}/prima-pillola-${name}.png`});
   }
  }
  await target.locator('.clone-final').waitFor({timeout:30000});
  assert.equal(await target.locator('.katex-error').count(),0,`Errore di formula in ${name}`);
  const extent=await frame.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert(extent.scroll<=extent.client+1,`Overflow ${name}: ${JSON.stringify(extent)}`);
  const pills=await target.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
  assert.equal(pills.length,steps.length);
  await target.locator('.clone-final').scrollIntoViewIfNeeded();await page.screenshot({path:`${output}/finale-${name}.png`});
  await target.getByRole('button',{name:'CONTINUA',exact:true}).click();
  const pdf=`${output}/quaderno-${name}.pdf`;
  await capturePrintedPdf(page,pdf,frame,pills);checkPdfMargins(pdf);
  assert.deepEqual(errors,[],`Errori JS in ${name}`);
  console.log(`PASS ${name}: ${steps.length} box, ordine e non anticipazione, PDF identico alle pillole, nessun overflow/errore JS; IA simulata.`);
 }finally{await context.close();}
}
async function fraction(browser){
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await mockIA(context);
 const page=await context.newPage();try{
  await page.goto(base,{waitUntil:'networkidle',timeout:60000});await enter(page,'x+1/3+2/5+1/2=0');
  const state=await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),key);
  assert.equal(state.exercise.steps.length,1);
  const card=page.locator('[data-box="1"]');await card.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
  const input=card.getByLabel('Digita il valore da tastiera');await input.fill('(10+12+15)/30');await input.press('Enter');
  await card.locator('.clone-pill-after').waitFor({timeout:30000});
  const pill=await card.locator('.clone-pill-after annotation[encoding="application/x-tex"]').textContent();
  assert(pill.includes('10+12+15'),'La pillola deve conservare il numeratore scelto');
  await page.getByRole('button',{name:'CONTINUA',exact:true}).click();
  await capturePrintedPdf(page,`${output}/frazioni-390.pdf`,page,[pill]);
  console.log('PASS 390px: tre frazioni in un box, forma equivalente scritta dallo studente nella pillola e nel PDF.');
 }finally{await context.close();}
}
async function longGroups(browser){
 const cases=[
  {name:'addendi',equation:'x+1+2+3+4+5+6+7+8+9+10+11+12=0',expected:'78'},
  {name:'fattori',equation:'x+2*3*4*5*6*7*8=0',expected:'40320'},
  {name:'frazioni',equation:'x+1/2+1/3+1/4+1/5+1/6+1/7+1/8+1/9+1/10=0',expected:'4861/2520'},
 ];
 for(const {name,equation,expected} of cases){
  const context=await browser.newContext({viewport:{width:320,height:844},isMobile:true,hasTouch:true});
  await context.addInitScript(()=>localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:1.6,lineHeight:1.65,ruler:false,mode:'contrasto'})));
  await mockIA(context);const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
  try{
   await page.goto(base,{waitUntil:'networkidle',timeout:60000});await enter(page,equation);
   const state=await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),key);
   assert.equal(state.exercise.steps.length,1,`${name}: una catena, un solo box`);
   const card=page.locator('[data-box="1"]'),operation=card.locator('[data-testid="operazione-box"]');
   await operation.scrollIntoViewIfNeeded();
   const size=await operation.evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth}));
   if(name!=='fattori')assert(size.scroll>size.client+1,`${name}: la prova deve riguardare una formula realmente lunga`);
   if(size.scroll>size.client+1){
    await operation.focus();await operation.press('End');await page.waitForTimeout(100);
    const end=await operation.evaluate(el=>({left:el.scrollLeft,max:el.scrollWidth-el.clientWidth,right:el.getBoundingClientRect().right,math:el.querySelector('.katex-html').getBoundingClientRect().right}));
    assert(end.left>=end.max-1&&end.math<=end.right+1,`${name}: fine della formula non raggiungibile da tastiera`);
    await page.screenshot({path:`${output}/lungo-${name}-320-fine.png`});
    await operation.press('Home');
    const rect=await operation.boundingBox(),client=await context.newCDPSession(page),y=rect.y+rect.height/2,startX=rect.x+rect.width*.8,endX=rect.x+rect.width*.2;
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:startX,y,id:0}]});
    for(let i=1;i<=8;i++){await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:startX+(endX-startX)*i/8,y,id:0}]});await page.waitForTimeout(25);}
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(300);
    assert((await operation.evaluate(el=>el.scrollLeft))>0,`${name}: formula non scorre con tocco simulato`);
    await client.detach();
   }
   await card.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
   const input=card.getByLabel('Digita il valore da tastiera');await input.fill(expected);await input.press('Enter');
   await card.locator('.clone-pill-after').waitFor({timeout:30000});
   const pill=await card.locator('.clone-pill-after annotation[encoding="application/x-tex"]').textContent();
   await page.getByRole('button',{name:'CONTINUA',exact:true}).click();
   const pdf=`${output}/lungo-${name}-320.pdf`;await capturePrintedPdf(page,pdf,page,[pill]);checkPdfMargins(pdf);
   assert.deepEqual(errors,[],`${name}: errori JS`);
   const extent=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
   assert(extent.scroll<=extent.client+1,`${name}: overflow dell'intera pagina`);
   console.log(`PASS ${name} lungo, 320px 160% contrasto: un box, formula raggiungibile, pillola e margini PDF corretti; IA simulata.`);
  }finally{await context.close();}
 }
}
async function previousSession(browser){
 const old={page:2,student:{nome:'Fittizia',cognome:'Prova',classe:'3A',data:'23/11/2026'},notation:'x+2+3+4-5=0',domain:'real',
  exercise:{original:'x+2+3+4-5=0',family:'Equazione di primo grado',numericPathVersion:2,progressPillVersion:4,answers:['-4'],answerLatex:['-4'],steps:[
   {title:'Preparazione · raccolgo termine noto',prompt:'Raccolgo i termini simili.',kind:'number',operationLatex:'2+3',solvedLeftLatex:'2+3',expected:'5',equationProgressLatex:'x+5+4-5=0'},
   {title:'Preparazione · raccolgo termine noto',prompt:'Raccolgo i termini simili.',kind:'number',operationLatex:'5+4',solvedLeftLatex:'5+4',expected:'9',equationProgressLatex:'x+9-5=0'},
   {title:'Preparazione · raccolgo termine noto',prompt:'Raccolgo i termini simili.',kind:'number',operationLatex:'9-5',solvedLeftLatex:'9-5',expected:'4',equationProgressLatex:'x+4=0'}]},
  answers:[{value:'5',attempts:2,revealed:false}]};
 const context=await browser.newContext({viewport:{width:390,height:844}});await mockIA(context);
 await context.addInitScript(({key,value})=>sessionStorage.setItem(key,JSON.stringify(value)),{key,value:old});
 const page=await context.newPage();try{
  await page.goto(base,{waitUntil:'networkidle',timeout:60000});await page.locator('[data-box="2"] .clone-answer-actions').waitFor({timeout:60000});
  const stored=await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),key);
  assert.equal(stored.exercise.steps.length,3,'La sessione precedente non va ricostruita');
  assert.deepEqual(stored.answers,old.answers,'La risposta già confermata deve essere conservata');
  assert.equal(stored.exercise.steps[1].operationLatex,'5+4');
  console.log('PASS sessione precedente: box e risposta già confermata conservati; nuovo raggruppamento nei nuovi esercizi.');
 }finally{await context.close();}
}
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 await run(browser,{width:390});
 await run(browser,{width:1440,system:true});
 await run(browser,{width:320,scale:1.6,embedded:true,contrast:true});
 await fraction(browser);
 await longGroups(browser);
 await previousSession(browser);
}finally{await browser.close();}})().catch(error=>{console.error(error.stack||error);process.exitCode=1});

