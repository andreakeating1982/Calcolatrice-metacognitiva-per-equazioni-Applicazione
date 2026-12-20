/* UI e PDF delle somme frazionarie. Dati fittizi, IA simulata, Chromium:
 * non certifica grafia, voce, dispositivi fisici o screen reader reali. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const {mockIA}=require('./mock-ia.cjs');
const {capturePrintedPdf}=require('./cattura-pdf-test.cjs');
const {checkPdfMargins}=require('./check-pdf-margins.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/somme-frazioni-ui';fs.mkdirSync(out,{recursive:true});
const key='widget-equazioni-calcoli-v2';

async function start(target,equation){
 await target.locator('.equation-widget[data-ready="true"]').waitFor({timeout:60000});
 await target.getByLabel('Cognome',{exact:true}).fill('Fittizio');
 await target.getByLabel('Nome',{exact:true}).fill('Test');
 await target.getByRole('button',{name:'ENTRA',exact:true}).click();
 await target.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
 await target.getByLabel('Notazione da tastiera').fill(equation);
 await target.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
 await target.locator('[data-box="1"] .clone-answer-actions').waitFor({timeout:60000});
}
async function enter(box,value,open=true){
 if(open)await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
 const field=box.getByLabel('Digita il valore da tastiera');await field.fill(value);await field.press('Enter');
}
async function run(browser,{width,answer,scale=1,iframe=false,reveal=false,wrong=false}){
 const context=await browser.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});
 if(scale!==1)await context.addInitScript(s=>{try{localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:s,lineHeight:1.65,ruler:false,mode:'normale'}))}catch{}},scale);
 await mockIA(context);const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 let target=page,frame=page;
 try{
  if(iframe){
   const url=new URL('/?cornice=frazioni-test',base).href;
   await page.setContent(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="Cornice di prova" src="${url}" style="width:100%;height:900px;border:0"></iframe></body></html>`);
   target=page.frameLocator('iframe');frame=await page.locator('iframe').elementHandle().then(h=>h.contentFrame());
  }else await page.goto(base,{waitUntil:'networkidle',timeout:60000});
  await start(target,'x+2/4+3/2=0');
  const sessionKey=iframe?`${key}:cornice`:key;
  let state=await frame.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),sessionKey);
  assert.equal(state.exercise.steps.length,1,'La somma richiede esattamente un box');
  assert.equal(state.exercise.steps[0].fractionSum,true);
  const box=target.locator('[data-box="1"]');
  const op=await box.locator('[data-testid="operazione-box"] annotation[encoding="application/x-tex"]').textContent();
  assert(op.includes('1\\cdot 2')&&op.includes('2\\cdot 3')&&op.includes('{4}'),`m.c.m. e fattori mancanti: ${op}`);
  assert.match(await box.locator('.clone-step-prompt').innerText(),/m\.c\.m\./i);
  assert.equal(await box.locator('.clone-pill-after').count(),0,'Pillola visibile prima della conferma');
  assert.equal(await box.locator('.clone-solution').count(),0,'Soluzione visibile prima della richiesta');
  const actions=await box.locator('.clone-answer-actions button').evaluateAll(items=>items.map(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height}}));
  assert.equal(actions.length,5);
  // La richiesta di pulsanti tutti della stessa larghezza riguarda il
  // cellulare; su desktop l'interfaccia originale usa larghezze diverse.
  if(width<600)assert(Math.max(...actions.map(a=>a.width))-Math.min(...actions.map(a=>a.width))<=1,'Larghezze dei cinque pulsanti diverse su cellulare');
  await box.locator('[data-testid="operazione-box"]').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.screenshot({path:`${out}/box-prima-${width}${iframe?'-cornice':''}.png`});
  const operation=box.locator('[data-testid="operazione-box"]');
  const geometry=await operation.evaluate(el=>{const box=el.getBoundingClientRect(),math=el.querySelector('.katex-html')?.getBoundingClientRect();return {client:el.clientWidth,scroll:el.scrollWidth,left:box.left,right:box.right,mathLeft:math?.left,mathRight:math?.right}});
  assert(geometry.mathLeft!=null&&geometry.mathRight!=null);
  if(geometry.scroll>geometry.client+1){
   await operation.focus();await page.keyboard.press('ArrowRight');await page.waitForTimeout(200);
   assert((await operation.evaluate(el=>el.scrollLeft))>0,'La formula non scorre con le frecce');
   await page.keyboard.press('End');await page.waitForTimeout(100);
   const end=await operation.evaluate(el=>({left:el.scrollLeft,max:el.scrollWidth-el.clientWidth,right:el.getBoundingClientRect().right,math:el.querySelector('.katex-html').getBoundingClientRect().right}));
   assert(end.left>=end.max-1&&end.math<=end.right+1,'Fine della formula non leggibile da tastiera');
   await page.screenshot({path:`${out}/box-fine-formula-${width}${iframe?'-cornice':''}.png`});await operation.press('Home');
   if(width<600){
    const rect=await operation.boundingBox();assert(rect,'Regione non raggiungibile al tocco');
    const client=await page.context().newCDPSession(page),y=rect.y+rect.height/2,startX=rect.x+rect.width*.8,endX=rect.x+rect.width*.2;
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:startX,y,id:0}]});
    for(let i=1;i<=8;i++){
     await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:startX+(endX-startX)*i/8,y,id:0}]});await page.waitForTimeout(25);
    }
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(400);
    assert((await operation.evaluate(el=>el.scrollLeft))>0,'La formula non scorre con il tocco simulato');
    await client.detach();await operation.evaluate(el=>{el.scrollLeft=0});
   }
  }else assert(geometry.mathLeft>=geometry.left-2&&geometry.mathRight<=geometry.right+2,'Formula tagliata');
  if(reveal){
   await box.getByRole('button',{name:'MOSTRA SOLUZIONE',exact:true}).click();
   await box.getByTestId('soluzione-calcolatrice').waitFor();
   await box.getByRole('button',{name:'NASCONDI SOLUZIONE',exact:true}).click();
   assert.equal(await box.locator('.clone-solution').count(),0,'La soluzione non è reversibile');
  }
  if(wrong){
   await enter(box,'(1*2+2*3)/4');
   await box.getByText(/ESEGUI LE MOLTIPLICAZIONI AL NUMERATORE/).waitFor({timeout:15000});
   assert.equal(await box.locator('.clone-pill-after').count(),0);
   await enter(box,'(2+5)/4',false);
   await box.getByText(/Non torna ancora: riprova con calma/i).waitFor({timeout:15000});
   assert.equal(await box.locator('.clone-pill-after').count(),0);
   await enter(box,answer,false);
  }else await enter(box,answer);
  await box.locator('.clone-pill-after').waitFor({timeout:15000});
  const pill=await box.locator('.clone-pill-after annotation[encoding="application/x-tex"]').textContent();
  if(answer==='(2+6)/4')assert(pill.includes('2+6')&&pill.includes('{4}'),`Il numeratore è stato risolto in anticipo: ${pill}`);
  if(answer==='8/4')assert(pill.includes('8')&&pill.includes('4'),`La frazione non ridotta non è conservata: ${pill}`);
  if(answer==='2')assert.match(pill,/x\+2=0/);
  state=await frame.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),sessionKey);
  assert.equal(state.answers.length,1);if(wrong)assert.equal(state.answers[0].attempts,2,'Il calcolo incompleto non è un tentativo sbagliato');
  await box.locator('.clone-pill-after').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.screenshot({path:`${out}/pillola-${width}${iframe?'-cornice':''}.png`});
  const dims=await frame.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert(dims.scroll<=dims.width+1,`Pagina tagliata: ${JSON.stringify(dims)}`);
  await target.locator('.clone-final').waitFor({timeout:15000});
  const visible=await target.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
  await target.getByRole('button',{name:'CONTINUA',exact:true}).click();
  const file=`${out}/frazioni-${width}${iframe?'-cornice':''}.pdf`;
  await capturePrintedPdf(page,file,frame,visible);checkPdfMargins(file);
  const text=cp.execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8'});
  assert.match(text,/RISULTATO FINALE/);assert(!/\bVERIFICA\b/i.test(text));
  assert.deepEqual(errors,[]);
  console.log(`PASS ${width}px ${Math.round(scale*100)}% ${iframe?'cornice':'diretto'}: un box, risposta ${answer}, pillola e PDF identici, pulsanti ${actions[0].width}x${actions[0].height}; IA simulata.`);
 }finally{await context.close();}
}
async function subtraction(browser,equation,index){
 const context=await browser.newContext({viewport:{width:390,height:900},isMobile:true,hasTouch:true});await mockIA(context);
 const page=await context.newPage();
 try {
  await page.goto(base,{waitUntil:'networkidle',timeout:60000});await start(page,equation);
  const state=await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),key);
  assert.equal(state.exercise.steps.length,1,'La differenza deve richiedere un solo box');
  const box=page.locator('[data-box="1"]');
  const op=await box.locator('[data-testid="operazione-box"] annotation[encoding="application/x-tex"]').textContent();
  assert(op.includes('1\\cdot 2')&&op.includes('-\\left(2\\cdot 3'),`Segno della sottrazione errato: ${op}`);
  await enter(box,'(2-6)/4');await box.locator('.clone-pill-after').waitFor({timeout:15000});
  const pill=await box.locator('.clone-pill-after annotation[encoding="application/x-tex"]').textContent();
  assert(pill.includes('2-6')&&pill.includes('{4}')&&pill.includes('=0'),`Progressione non fedele: ${pill}`);
  await box.locator('.clone-pill-after').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.screenshot({path:`${out}/sottrazione-${index}-390.png`});
  const visible=await page.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
  await page.getByRole('button',{name:'CONTINUA',exact:true}).click();
  const pdf=`${out}/sottrazione-${index}.pdf`;await capturePrintedPdf(page,pdf,page,visible);checkPdfMargins(pdf);
  console.log(`PASS sottrazione ${equation}: un box, (2-6)/4 accettato, segni e PDF conservati; IA simulata.`);
 }finally{await context.close();}
}
async function resumeMonomial(browser){
 const context=await browser.newContext({viewport:{width:390,height:900},isMobile:true,hasTouch:true});await mockIA(context);
 const page=await context.newPage();
 try{
  await page.goto(base,{waitUntil:'networkidle',timeout:60000});await start(page,'x/2+x/3=1');
  let before=await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),key);
  assert.equal(before.exercise.steps.filter(s=>s.fractionSum).length,1);
  await enter(page.locator('[data-box="1"]'),'(3+2)/6*x');
  await page.locator('[data-box="1"] .clone-pill-after').waitFor({timeout:15000});
  const firstPill=await page.locator('[data-box="1"] .clone-pill-after annotation[encoding="application/x-tex"]').textContent();
  assert(firstPill.includes('3+2')&&firstPill.includes('x'));
  assert(!firstPill.includes('\\cdot x'),'Nel monomio non scrivere il puntino tra coefficiente e lettera');
  before=await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),key);
  await page.reload({waitUntil:'networkidle',timeout:60000});
  await page.locator('[data-box="2"] .clone-answer-actions').waitFor({timeout:60000});
  const after=await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),key);
  assert.deepEqual(after.answers,before.answers,'La risposta precedente non è stata conservata');
  assert.equal(await page.locator('[data-box="1"] .clone-pill-after annotation[encoding="application/x-tex"]').textContent(),firstPill);
  for(let i=1;i<after.exercise.steps.length;i++){
   const card=page.locator(`[data-box="${i+1}"]`);await card.locator('.clone-answer-actions').waitFor({timeout:30000});
   await enter(card,after.exercise.steps[i].expected);await card.locator('.clone-pill-after').waitFor({timeout:15000});
  }
  const pills=await page.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
  await page.getByRole('button',{name:'CONTINUA',exact:true}).click();
  const pdf=`${out}/frazioni-monomio-rientro.pdf`;await capturePrintedPdf(page,pdf,page,pills);checkPdfMargins(pdf);
  console.log('PASS monomio: (3+2)/6*x accettato, risposta e pillola conservate dopo ricarica, PDF identico; IA simulata.');
 }finally{await context.close();}
}
async function legacySession(browser){
 const context=await browser.newContext({viewport:{width:900,height:900}});await mockIA(context);const page=await context.newPage();
 try{
  await page.goto(base,{waitUntil:'networkidle',timeout:60000});await start(page,'x+2/4+3/2=0');
  const before=await page.evaluate(k=>{
   const state=JSON.parse(sessionStorage.getItem(k));
   state.exercise.steps=[
    {title:'Preparazione · divisione di monomi',prompt:'Divido i coefficienti.',kind:'monomial',expected:'(1/2)',operationLatex:'\\frac{2}{4}',solvedLeftLatex:'\\frac{2}{4}',progressLatex:'\\frac{1}{2}',equationProgressLatex:'x+\\frac{1}{2}+\\frac{3}{2}=0'},
    {title:'Preparazione · raccolgo termine noto',prompt:'Raccolgo i termini.',kind:'number',expected:'4',operationLatex:'1+3',solvedLeftLatex:'1+3',progressLatex:'\\frac{4}{2}',equationProgressLatex:'x+\\frac{4}{2}=0'},
    {title:'Preparazione · riduco termine noto',prompt:'Semplifico.',kind:'number',expected:'2',operationLatex:'\\frac{4}{2}',solvedLeftLatex:'\\frac{4}{2}',progressLatex:'2',equationProgressLatex:'x+2=0',requireReduced:true},
   ];
   state.exercise.numericPathVersion=2;state.exercise.progressPillVersion=3;state.answers=[{value:'1/2',attempts:1,revealed:false}];state.page=2;
   sessionStorage.setItem(k,JSON.stringify(state));return {steps:state.exercise.steps,answers:state.answers};
  },key);
  await page.reload({waitUntil:'networkidle',timeout:60000});await page.locator('[data-box="2"] .clone-answer-actions').waitFor({timeout:60000});
  const after=await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),key);
  assert.deepEqual(after.exercise.steps,before.steps);assert.deepEqual(after.answers,before.answers);
  console.log('PASS vecchia sessione numerica: tre box e risposta conservati; nuova divisione soltanto nei nuovi esercizi.');
 }finally{await context.close();}
}
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 await run(browser,{width:390,answer:'(2+6)/4',wrong:true});
 await run(browser,{width:1440,answer:'8/4',reveal:true});
 await run(browser,{width:320,answer:'2',scale:1.6,iframe:true});
 await subtraction(browser,'x+2/4-3/2=0',1);await subtraction(browser,'x+2/4=3/2',2);
 await resumeMonomial(browser);await legacySession(browser);
}finally{await browser.close();}})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

