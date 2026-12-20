/* Regressione UI/PDF della scritta nel box di secondo grado. Simula l'IA
 * e usa esclusivamente studenti fittizi in browser isolati. Non certifica
 * grafia, voce, screen reader o telefoni fisici. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const { assertEsito } = require('./esito-box.cjs');
const {mockIA}=require('./mock-ia.cjs');
const {capturePrintedPdf}=require('./cattura-pdf-test.cjs');
const {checkPdfMargins}=require('./check-pdf-margins.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const output='/home/user/widget-equazioni-check/coefficiente-secondo-grado';fs.mkdirSync(output,{recursive:true});
const sessionKey='widget-equazioni-calcoli-v2';
const exactEquation='(2*x+3)/(3*x-1)+(2*x+1)/(3*x)=0';
const oldExpression='(2*x+3)*3*x+(2*x+1)*(3*x-1)=0';
const oldPrompt='Porto tutto a sinistra e individuo il coefficiente del termine di secondo grado.';
const normalPrompt='INDIVIDUO IL COEFFICIENTE DEL TERMINE DI SECONDO GRADO.';

async function openExercise(target,equation){
 await target.locator('.equation-widget[data-ready="true"]').waitFor({timeout:60000});
 await target.getByLabel('Cognome',{exact:true}).fill('Fittizio');
 await target.getByLabel('Nome',{exact:true}).fill('Prova');
 await target.getByRole('button',{name:'ENTRA',exact:true}).click();
 await target.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
 await target.getByLabel('Notazione da tastiera').fill(equation);
 await target.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
 await target.locator('[data-box="1"] .clone-answer-actions').waitFor({timeout:60000});
}
async function answer(box,value){
 await box.locator('.clone-answer-actions').waitFor({timeout:45000});
 await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
 const field=box.getByLabel('Digita il valore da tastiera');await field.fill(value);await field.press('Enter');
 await box.locator('.clone-pill-after').waitFor({timeout:20000});
}
async function session(frame,iframe){
 return frame.evaluate(({sessionKey,iframe})=>{
  const token=new URLSearchParams(location.search).get('cornice');
  const key=iframe?`${sessionKey}:cornice`:sessionKey;
  const value=sessionStorage.getItem(key);if(!value)throw Error(`Sessione fittizia assente: ${key}`);
  return JSON.parse(value);
 },{sessionKey,iframe});
}
async function checkBox(box,expectedNormalForm){
 const guideFormulas=await box.locator('.clone-step-guidance annotation[encoding="application/x-tex"]').allTextContents();
 assert(guideFormulas.some(f=>f.includes(expectedNormalForm)&&f.includes('a=')&&f.includes('b=')&&f.includes('c=')),`La guida sopra il delta deve mostrare la forma normale ${expectedNormalForm} e a, b, c: ${JSON.stringify(guideFormulas)}`);
 const text=await box.innerText();
 assert(!/EQUAZIONE DI LAVORO/i.test(text),'Non riproporre l’equazione precedente');
 assert(!/PORTO TUTTO A SINISTRA/i.test(text),'Non richiedere uno spostamento già effettuato');
 assert(!/DOPO I CALCOLI SVOLTI, RACCOLGO I TERMINI/i.test(text),'Non ripetere la forma normale già visibile nella guida');
 assert.equal(await box.locator('.clone-pill-after').count(),0,'La risposta non deve essere anticipata');
}
async function runPhoto(browser,{width,iframe=false,scale=1,pdf=false,legacy=false}){
 const context=await browser.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});
 if(scale!==1)await context.addInitScript(scale=>{try{localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:scale,lineHeight:1.65,ruler:false,mode:'normale'}))}catch{}},scale);
 await mockIA(context);
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 let target=page,frame=page;
 try{
  if(iframe){
   const src=new URL('/?cornice=coeff-test',base).href;
   await page.setContent(`<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><iframe title="Cornice di prova" src="${src}" style="width:100%;height:900px;border:0"></iframe></body></html>`);
   target=page.frameLocator('iframe');frame=await page.locator('iframe').elementHandle().then(h=>h.contentFrame());
  }else await page.goto(base,{waitUntil:'networkidle',timeout:60000});
  await openExercise(target,exactEquation);
  const initial=await session(frame,iframe),steps=initial.exercise.steps;
  assert(!steps.some(s=>/Coefficiente [abc]$/i.test(s.title)),'Non devono esserci box passivi sui coefficienti');
  const index=steps.findIndex(s=>/Calcolo il delta$/i.test(s.title));
  assert(index>0&&steps[index].expected==='148','Il caso fittizio non riproduce il delta della foto');
  for(let i=0;i<index;i++)await answer(target.locator(`[data-box="${i+1}"]`),steps[i].expected);
  const box=target.locator(`[data-box="${index+1}"]`);
  await box.locator('.clone-answer-actions').waitFor({timeout:45000});
  await checkBox(box,'12x^{2}+10x-1=0');
  const overflow=await frame.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert(overflow.scroll<=overflow.width+1,`Overflow orizzontale: ${JSON.stringify(overflow)}`);
  await box.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
  await page.waitForTimeout(250);
  await page.screenshot({path:`${output}/box-${width}${iframe?'-cornice':''}.png`});
  // A 320 px e con caratteri al 160% la formula può essere più larga del
  // box: verifico che sia realmente percorribile, non soltanto presente nel DOM.
  const operation=box.getByTestId('operazione-box');
  const scrollInfo=await operation.evaluate(el=>{
   const box=el.getBoundingClientRect(),math=el.querySelector('.katex-html')?.getBoundingClientRect();
   return {max:el.scrollWidth-el.clientWidth,left:el.scrollLeft,tab:el.tabIndex,overflow:getComputedStyle(el).overflowX,
    boxLeft:box.left,boxRight:box.right,mathLeft:math?.left,mathRight:math?.right};
  });
  assert(scrollInfo.mathLeft!=null&&scrollInfo.mathRight!=null,'Formula matematica non visibile nel box');
  if(width===320)console.log('Cornice mobile, misura formula:',JSON.stringify(scrollInfo));
  if(scrollInfo.max>1){
   assert.equal(scrollInfo.tab,0,'La formula lunga deve poter ricevere il focus');
   assert(/auto|scroll/.test(scrollInfo.overflow),'La formula lunga deve essere scorrevole');
   await operation.focus();await page.keyboard.press('ArrowRight');await page.waitForTimeout(250);
   assert((await operation.evaluate(el=>el.scrollLeft))>scrollInfo.left,'La formula non scorre verso destra con la tastiera');
   await operation.evaluate(el=>{el.scrollLeft=el.scrollWidth});
   const edge=await operation.evaluate(el=>({left:el.scrollLeft,max:el.scrollWidth-el.clientWidth,box:el.getBoundingClientRect().right,formula:el.querySelector('.katex-html').getBoundingClientRect().right}));
   assert(edge.left>=edge.max-1&&edge.formula<=edge.box+1,`La fine della formula non è raggiungibile: ${JSON.stringify(edge)}`);
   if(width===320)await page.screenshot({path:`${output}/box-320-cornice-fine-formula.png`});
   await page.keyboard.press('ArrowLeft');await page.waitForTimeout(250);
   assert((await operation.evaluate(el=>el.scrollLeft))<edge.left,'La formula non scorre verso sinistra con la tastiera');
   await operation.evaluate(el=>{el.scrollLeft=0});
   if(width<600){
    // Gesto touch simulato su Chromium mobile: la regione deve reagire
    // anche a una strisciata orizzontale, non solo alle frecce.
    const rect=await operation.boundingBox();assert(rect,'Regione della formula non raggiungibile al tocco');
    const client=await page.context().newCDPSession(page);
    const y=rect.y+rect.height/2,startX=rect.x+rect.width*.8,endX=rect.x+rect.width*.2;
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:startX,y,id:0}]});
    for(let i=1;i<=8;i++){
     await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:startX+(endX-startX)*i/8,y,id:0}]});
     await page.waitForTimeout(25);
    }
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.waitForTimeout(400);
    assert((await operation.evaluate(el=>el.scrollLeft))>0,'La formula non scorre con il tocco simulato');
    await client.detach();
    await operation.evaluate(el=>{el.scrollLeft=0});
   }
   if(iframe&&width===320){
    const contrast=target.getByRole('button',{name:'Cambia la modalità di lettura'});
    await contrast.click();
    // :focus-visible risponde alla modalità tastiera, non al semplice click.
    await page.keyboard.press('Tab');await operation.focus();
    const focus=await operation.evaluate(el=>({style:getComputedStyle(el).outlineStyle,color:getComputedStyle(el).outlineColor,visible:el.matches(':focus-visible')}));
    assert(focus.visible,'La regione deve avere il focus da tastiera');
    assert.notEqual(focus.style,'none','Il focus deve essere visibile in alto contrasto');
    assert.equal(focus.color,'rgb(255, 223, 128)','Il focus deve restare visibile in alto contrasto');
    await contrast.click();
   }
  }else{
   assert(scrollInfo.mathLeft>=scrollInfo.boxLeft-2&&scrollInfo.mathRight<=scrollInfo.boxRight+2,
    `Formula tagliata senza possibilità di scorrimento: ${JSON.stringify(scrollInfo)}`);
  }

  if(legacy){
   assert(!iframe,'La prova di ripristino usa un contesto diretto isolato');
   // Simuliamo una sessione precedente v2 con i vecchi box passivi dei coefficienti:
   // al ricaricamento i calcoli preparatori già confermati devono essere migrati e conservati.
   const beforeAnswersCount=index;
   await frame.evaluate(({key,index})=>{
    const state=JSON.parse(sessionStorage.getItem(key));
    state.exercise.numericPathVersion=2;
    state.exercise.steps.splice(index,0,
     {title:'Equazione ottenuta · Coefficiente a',prompt:'Porto tutto a sinistra e individuo il coefficiente del termine di secondo grado.',kind:'number',expected:'12',operationLatex:'12x^{2}+10x-1=0',solvedLeftLatex:'a',progressLatex:'a=12'},
     {title:'Equazione ottenuta · Coefficiente b',prompt:'Individuo il coefficiente del termine di primo grado.',kind:'number',expected:'10',operationLatex:'12x^{2}+10x-1=0',solvedLeftLatex:'b',progressLatex:'b=10'},
     {title:'Equazione ottenuta · Coefficiente c',prompt:'Individuo il termine noto.',kind:'number',expected:'-1',operationLatex:'12x^{2}+10x-1=0',solvedLeftLatex:'c',progressLatex:'c=-1'},
    );
    sessionStorage.setItem(key,JSON.stringify(state));
   },{key:sessionKey,index});
   await page.reload({waitUntil:'networkidle',timeout:60000});
   await page.locator(`[data-box="${index+1}"] .clone-answer-actions`).waitFor({timeout:60000});
   const restored=await session(page,false);
   assert.equal(restored.answers.length,beforeAnswersCount,'I calcoli preparatori precedenti vanno mantenuti nella migrazione');
   assert(!restored.exercise.steps.some(s=>/Coefficiente [abc]$/i.test(s.title)),'I vecchi box passivi vengono rimossi nella migrazione v3');
   await checkBox(page.locator(`[data-box="${index+1}"]`),'12x^{2}+10x-1=0');
   await page.locator(`[data-box="${index+1}"]`).evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
   await page.screenshot({path:`${output}/sessione-precedente-390.png`});
  }
  if(pdf){
   for(let i=index;i<steps.length;i++)await answer(page.locator(`[data-box="${i+1}"]`),steps[i].expected);
   await page.locator('.clone-final').waitFor({timeout:30000});
   const delta=steps.findIndex(s=>/Calcolo il delta$/i.test(s.title));
   assert(delta>=0&&await page.locator(`[data-box="${delta+1}"] .clone-step-formula`).count()===1,'Il promemoria del delta deve restare');
   const visible=await page.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
   assert.equal(visible.length,steps.length);
   assert(visible[0].includes('\\ne')&&visible[1].includes('\\ne'),'Le condizioni di esistenza devono restare nelle prime pillole');
   await page.getByRole('button',{name:'CONTINUA',exact:true}).click();
   const path=`${output}/equazione-foto.pdf`;
   await capturePrintedPdf(page,path,page,visible);checkPdfMargins(path);
   const text=cp.execFileSync('pdftotext',['-layout',path,'-'],{encoding:'utf8'});
   assert(!/EQUAZIONE DI LAVORO|PORTO TUTTO A SINISTRA|\bVERIFICA\b/i.test(text));
   assert.match(text,/RISULTATO FINALE/i);
  }
  assert.deepEqual(errors,[]);
  console.log(`PASS foto ${width}px ${iframe?'cornice':'diretta'} font ${scale*100}%${legacy?', sessione precedente conservata':''}${pdf?', PDF identico alle pillole e condizioni mantenute':''}; IA simulata.`);
 }finally{await context.close();}
}
async function runAlreadyNormal(browser){
 const context=await browser.newContext({viewport:{width:390,height:900},isMobile:true,hasTouch:true});await mockIA(context);
 const page=await context.newPage();
 try{
  await page.goto(base,{waitUntil:'networkidle',timeout:60000});await openExercise(page,'x^2-5*x+6=0');
  const state=await session(page,false);assert.match(state.exercise.steps[0].title,/Calcolo il delta$/);
  await checkBox(page.locator('[data-box="1"]'),'x^{2}-5x+6=0');
  await answer(page.locator('[data-box="1"]'),'1');
  await assertEsito(page.locator('[data-box="1"]'), 1, 'box');
  console.log('PASS forma già normale: coefficienti in guida senza box passivi e delta risolto al primo tentativo.');
 }finally{await context.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  await runAlreadyNormal(browser);
  await runPhoto(browser,{width:390,pdf:true,legacy:true});
  await runPhoto(browser,{width:1440});
  await runPhoto(browser,{width:320,iframe:true,scale:1.6});
 }finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

