/* Regressione dell'equazione della foto: interfaccia reale, IA simulata,
 * dati fittizi e stampa PDF locale. Nessun database e nessun dato utente. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const cp=require('node:child_process');
const {mockIA}=require('./mock-ia.cjs');
const {capturePrintedPdf}=require('./cattura-pdf-test.cjs');
const {checkPdfMargins}=require('./check-pdf-margins.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/unita-denominatori-ui';
fs.mkdirSync(out,{recursive:true});
const equation='(2*x^2+3)/(3*x-1)+(2*x+1)/(3*x)=0';
const cleared=String.raw`(2x^{2}+3)\cdot 3x+(2x+1)\cdot (3x-1)=0`;
const operation=String.raw`(2x^{2}+3)\cdot 3x`;
const expectedPill=String.raw`\begin{gathered}\text{C.E.: }3x-1\ne0\quad\text{e}\quad 3x\ne0\\(6x^{3}+9x)+(2x+1)\cdot (3x-1)=0\end{gathered}`;

// Le formule restano leggibili senza rimpicciolire il testo: quando sono più
// larghe del dispositivo, la loro regione è raggiungibile e scorre da tastiera.
async function verifyHorizontalScroll(page,region,label,hasCustomKeys=false){
 const before=await region.evaluate(el=>({max:el.scrollWidth-el.clientWidth,left:el.scrollLeft,tab:el.tabIndex,overflow:getComputedStyle(el).overflowX}));
 if(before.max<=1)return;
 assert.equal(before.tab,0,`${label}: regione non raggiungibile da tastiera`);
 assert(/auto|scroll/.test(before.overflow),`${label}: scorrimento non disponibile`);
 await region.focus();
 await page.keyboard.press(hasCustomKeys?'End':'ArrowRight');
 await page.waitForTimeout(250);
 const right=await region.evaluate(el=>el.scrollLeft);
 assert(right>before.left,`${label}: la tastiera non scorre verso destra`);
 await region.evaluate(el=>{el.scrollLeft=el.scrollWidth});
 const end=await region.evaluate(el=>({left:el.scrollLeft,max:el.scrollWidth-el.clientWidth}));
 assert(Math.abs(end.left-end.max)<2,`${label}: fine della formula irraggiungibile`);
 await page.keyboard.press(hasCustomKeys?'Home':'ArrowLeft');
 await page.waitForTimeout(250);
 const back=await region.evaluate(el=>el.scrollLeft);
 assert(back<end.left,`${label}: la tastiera non torna verso sinistra`);
 await region.evaluate(el=>{el.scrollLeft=0});
}

async function scenario(browser,{width,iframe=false,scale=1,pdf=false}) {
 const context=await browser.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});
 await mockIA(context);
 if(scale!==1)await context.addInitScript(scale=>localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:scale,lineHeight:1.65,ruler:false,mode:'normale'})),scale);
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 let target=page,frame=page,key='widget-equazioni-calcoli-v2';
 try {
  if(iframe){
   key+=':cornice';
   const url=new URL('/?cornice=unita-test',base).href;
   await page.setContent(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="Cornice di prova" src="${url}" style="width:100%;height:900px;border:0"></iframe></body></html>`);
   target=page.frameLocator('iframe');frame=await page.locator('iframe').elementHandle().then(h=>h.contentFrame());
  }else await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  await target.locator('.equation-widget[data-ready="true"]').waitFor({timeout:45000});
  await target.getByLabel('Cognome',{exact:true}).fill('Fittizio');
  await target.getByLabel('Nome',{exact:true}).fill('Test');
  await target.getByRole('button',{name:'ENTRA',exact:true}).click();
  await target.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await target.getByLabel('Notazione da tastiera').fill(equation);
  await target.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  const box=target.locator('[data-box="1"]');
  await box.getByTestId('risposta-box-1').waitFor({timeout:45000});
  const state=await frame.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key);
  assert.equal(state.exercise.original.replace(/[⁄÷]/g,'/').replace(/[·×]/g,'*'),equation);
  assert.equal(state.exercise.steps.length,8);
  assert.equal(state.exercise.steps[0].kind,'polynomial');
  const guides=await box.locator('.clone-step-guidance annotation[encoding="application/x-tex"]').allTextContents();
  assert(guides.some(s=>s.includes('3x-1')&&s.includes('3x')&&s.includes('\\ne0')),'Condizioni di esistenza mancanti');
  assert(guides.includes(cleared),`Formula senza 1² non trovata: ${JSON.stringify(guides)}`);
  assert(!guides.some(s=>/1\^\{2\}/.test(s)),'Compare ancora il fattore 1² superfluo');
  await verifyHorizontalScroll(page,box.locator('.clone-step-guidance .clone-formula-scroll').last(),'Formula di trasformazione');
  const actualOperation=await box.getByTestId('operazione-box').locator('annotation').textContent();
  assert.equal(actualOperation,operation);
  assert(!actualOperation.includes('6x')&&!actualOperation.includes('9x'),'Risultato anticipato');
  assert.equal(await box.locator('.clone-pill-after').count(),0);
  assert.equal(await target.locator('[data-box="2"]').count(),0);
  await box.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
  await page.waitForTimeout(500);
  await page.screenshot({path:`${out}/box1-${width}${iframe?'-iframe':''}.png`});
  await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
  let input=box.getByLabel('Digita il valore da tastiera');
  await input.fill('6x^3+3x');await input.press('Enter');
  await box.getByText(/Non torna ancora: riprova con calma/i).waitFor();
  assert.equal(await box.locator('.clone-pill-after').count(),0);
  assert.equal(await target.locator('[data-box="2"]').count(),0);
  await input.fill('6x^3+9x');await input.press('Enter');
  const pill=box.locator('.clone-pill-after');await pill.waitFor({timeout:15000});
  assert.equal(await pill.locator('annotation').textContent(),expectedPill);
  // Pillola bianca unica: la regione che scorre (focalizzabile da tastiera) è la pillola esterna, che contiene anche la parte «dopo la conferma».
  await verifyHorizontalScroll(page,box.locator('.clone-context-pill').first(),'Pillola bianca unica',true);
  await target.locator('[data-box="2"]').waitFor({timeout:15000});
  assert.equal(await target.locator('[data-box="3"]').count(),0,'Box futuro anticipato');
  await pill.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.waitForTimeout(350);
  await page.screenshot({path:`${out}/pillola-${width}${iframe?'-iframe':''}.png`});
  const dimensions=await frame.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert(dimensions.scroll<=dimensions.width+1,`Overflow orizzontale: ${JSON.stringify(dimensions)}`);
  await frame.waitForFunction(key=>JSON.parse(sessionStorage.getItem(key))?.answers?.length===1,key,{timeout:15000});
  if(!iframe){
   await page.reload({waitUntil:'networkidle',timeout:45000});
   await target.locator('[data-box="2"]').waitFor({timeout:45000});
   assert.equal(await target.locator('[data-box="1"] .clone-pill-after annotation').textContent(),expectedPill,'Pillola persa al rientro');
  }
  if(pdf){
   const steps=state.exercise.steps;
   // Completo i box dal browser senza inserire risposte nella sessione.
   for(let i=1;i<steps.length;i++){
    const current=target.locator(`[data-box="${i+1}"]`);
    await current.getByTestId(`risposta-box-${i+1}`).waitFor({timeout:20000});
    await current.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
    input=current.getByLabel('Digita il valore da tastiera');
    await input.fill(steps[i].expected);await input.press('Enter');
    await current.locator('.clone-correct-answer').waitFor({timeout:20000});
   }
   await target.getByRole('heading',{name:'RISULTATO FINALE'}).waitFor({timeout:15000});
   const pills=await target.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
   assert.equal(pills.length,steps.length);
   assert(!pills.some(s=>/1\^\{2\}/.test(s)),'1² compare in una pillola');
   await target.getByRole('button',{name:'CONTINUA',exact:true}).click();
   await target.getByRole('heading',{name:'HAI TERMINATO!'}).waitFor({timeout:15000});
   const file=`${out}/equazione-senza-unita.pdf`;
   const result=await capturePrintedPdf(page,file,frame,pills);
   assert.equal(result.pillRows.length,steps.length);
   checkPdfMargins(file);
   const text=cp.execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8'});
   assert.match(text,/Fittizio Test/);assert.match(text,/RISULTATO FINALE/);
   cp.execFileSync('pdftoppm',['-f','1','-l','1','-scale-to','1600','-png','-singlefile',file,`${out}/pdf-prima-pagina`]);
   console.log(`PASS PDF reale: ${steps.length} box completati, ${result.pillRows.length} pillole identiche e centrate, margini controllati.`);
  }
  assert.deepEqual(errors,[]);
  console.log(`PASS ${width}px ${iframe?'iframe':'diretto'} ${Math.round(scale*100)}%: nessun 1² introdotto; C.E., prodotto in un box, errore, progressione${iframe?'':', rientro'} e nessuna soluzione anticipata. IA simulata.`);
 }finally{await context.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  await scenario(browser,{width:390,pdf:true});
  await scenario(browser,{width:1440});
  await scenario(browser,{width:320,iframe:true,scale:1.6});
 }finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

