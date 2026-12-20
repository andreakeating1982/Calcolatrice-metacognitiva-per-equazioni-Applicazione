/* Test UI/PDF dei prodotti raggruppati con soli dati fittizi e IA simulata.
 * Chromium emula telefono e desktop: non misura grafia, voce o telefoni reali. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const { assertEsito } = require('./esito-box.cjs');
const {mockIA}=require('./mock-ia.cjs');
const {capturePrintedPdf}=require('./cattura-pdf-test.cjs');
const {checkPdfMargins}=require('./check-pdf-margins.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/prodotti-max-box-ui';fs.mkdirSync(out,{recursive:true});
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
async function enter(box,value,alreadyOpen=false){
 if(!alreadyOpen)await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
 const field=box.getByLabel('Digita il valore da tastiera');
 await field.fill(value);await field.press('Enter');
}
async function scenario(browser,{width,equation,groups,scale=1,iframe=false,print=false}){
 const context=await browser.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});
 if(scale!==1)await context.addInitScript(s=>{try{localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:s,lineHeight:1.65,ruler:false,mode:'normale'}))}catch{}},scale);
 await mockIA(context);
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 let target=page,frame=page;
 try{
  if(iframe){
   const url=new URL('/?cornice=prodotti-max-test',base).href;
   await page.setContent(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="Cornice di prova" src="${url}" style="width:100%;height:900px;border:0"></iframe></body></html>`);
   target=page.frameLocator('iframe');frame=await page.locator('iframe').elementHandle().then(handle=>handle.contentFrame());
  } else await page.goto(base,{waitUntil:'networkidle',timeout:60000});
  await start(target,equation);
  const sessionKey=iframe?`${key}:cornice`:key;
  const state=await frame.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),sessionKey);
  const steps=state.exercise.steps;
  const productSteps=steps.filter(s=>/prodotto tra polinomi · termine/i.test(s.title));
  assert.equal(productSteps.length,groups,`${equation}: il numero dei box non coincide`);
  assert(steps.slice(0,groups).every(s=>s.kind==='polynomial'));
  const first=target.locator('[data-box="1"]');
  assert.equal(await first.locator('.clone-solution').count(),0,'Una risposta è visibile senza richiesta');
  assert.equal(await first.locator('.clone-pill-after').count(),0,'Pillola anticipata');
  await enter(first,'0');
  await first.getByText(/Non torna ancora: riprova con calma/i).waitFor({timeout:15000});
  assert.equal(await first.locator('.clone-pill-after').count(),0,'Una risposta errata ha aperto la pillola');
  await enter(first,steps[0].expected,true);
  await first.locator('.clone-pill-after').waitFor({timeout:15000});
  await assertEsito(first, 2, 'box');
  const firstPill=await first.locator('.clone-pill-after annotation[encoding="application/x-tex"]').textContent();
  if(groups===3){
   assert(firstPill.includes('10x^{3}')&&firstPill.includes('20x^{2}'));
   assert(!firstPill.includes('24x^{2}')&&!firstPill.includes('6x-4'),'Un risultato successivo è stato anticipato');
  }else assert(firstPill.includes('10x^{2}-4x')&&!firstPill.includes('16x-8'));
  const pill=first.locator('.clone-pill-after');
  const measured=await pill.evaluate(el=>{const r=el.getBoundingClientRect(),p=el.closest('.clone-step-card').getBoundingClientRect();return {left:r.left,right:r.right,cardLeft:p.left,cardRight:p.right,client:el.clientWidth,scroll:el.scrollWidth,overflow:getComputedStyle(el).overflowX}});
  assert(measured.left>=measured.cardLeft-1&&measured.right<=measured.cardRight+1,`La pillola esce dal box: ${JSON.stringify(measured)}`);
  if(measured.scroll>measured.client+1){
   assert(/auto|scroll/.test(measured.overflow),'Formula lunga senza scorrimento');
   await pill.focus();await pill.press('End');
   const end=await pill.evaluate(el=>({left:el.scrollLeft,max:el.scrollWidth-el.clientWidth}));
   assert(end.left>=end.max-1,`La fine della formula non è raggiungibile da tastiera: ${JSON.stringify(end)}`);
   await page.screenshot({path:`${out}/pillola-fine-${width}${iframe?'-iframe':''}-${groups}.png`});
   await pill.press('Home');
  }
  await pill.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.screenshot({path:`${out}/primo-box-${width}${iframe?'-iframe':''}-${groups}.png`});
  const countToAnswer=print?steps.length:groups;
  for(let i=1;i<countToAnswer;i++){
   const box=target.locator(`[data-box="${i+1}"]`);
   await box.locator('.clone-answer-actions').waitFor({timeout:30000});
   if(i<groups){
    assert.equal(await box.locator('.clone-solution').count(),0,'Risposta visibile in anticipo');
    const op=await box.locator('[data-testid="operazione-box"] annotation[encoding="application/x-tex"]').textContent();
    assert(op.includes(i===1&&groups===3?'20x^{2}':i===2&&groups===3?'24x^{2}':'10x^{2}-4x'),'Il gruppo non riparte dal risultato confermato');
   }
   await enter(box,steps[i].expected);
   await box.locator('.clone-pill-after').waitFor({timeout:15000});
   if(i===groups-1){
    const math=await box.locator('.clone-pill-after annotation[encoding="application/x-tex"]').textContent();
    assert(math.includes(groups===3?'10x^{3}+24x^{2}+6x-4':'10x^{2}+16x-8'),'Prodotto finale non corretto');
    await box.locator('.clone-pill-after').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await page.screenshot({path:`${out}/ultimo-box-${width}${iframe?'-iframe':''}-${groups}.png`});
   }
  }
  const overflow=await frame.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert(overflow.scroll<=overflow.width+1,`${width}: scorrimento orizzontale della pagina ${JSON.stringify(overflow)}`);
  if(print){
   await target.locator('.clone-final').waitFor({timeout:30000});
   const visible=await target.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
   assert.equal(visible.length,steps.length);
   await target.getByRole('button',{name:'CONTINUA',exact:true}).click();
   const file=`${out}/prodotto-${groups}-box.pdf`;
   await capturePrintedPdf(page,file,target,visible);checkPdfMargins(file);
   const text=cp.execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8'});
   assert.match(text,/RISULTATO FINALE/);assert(!/\bVERIFICA\b/i.test(text));
  }
  assert.deepEqual(errors,[]);
  console.log(`PASS ${width}px ${scale*100}% ${iframe?'iframe':'diretto'}: ${groups} box, progressione corretta, errore gestito${print?', PDF stampato identico':''}; dati fittizi, IA simulata.`);
 }finally{await context.close();}
}
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 await scenario(browser,{width:390,equation:'(2x+4)*(5x^2+2x-1)=0',groups:3,print:true});
 await scenario(browser,{width:1440,equation:'(2x+4)*(5x-2)=0',groups:2,print:true});
 await scenario(browser,{width:320,equation:'(2x+4)*(5x-2)=0',groups:2,scale:1.6,iframe:true});
}finally{await browser.close();}})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

