/* UI reale dei nuovi prodotti in un box, con dati fittizi, IA simulata
 * e senza accesso al database. Il PDF viene stampato da Chromium. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const {mockIA}=require('./mock-ia.cjs');
const {capturePrintedPdf}=require('./cattura-pdf-test.cjs');
const {checkPdfMargins}=require('./check-pdf-margins.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/prodotti-polinomi-ui-18nov';fs.mkdirSync(out,{recursive:true});
const key='widget-equazioni-calcoli-v2';
async function draw(page,canvas){
 await canvas.scrollIntoViewIfNeeded();const rect=await canvas.boundingBox();assert(rect);
 // Tratti di prova: l’IA restituisce una trascrizione simulata, perciò non
 // è un test di accuratezza della grafia su dispositivo fisico.
 for(const points of [[[35,30],[45,65]],[[58,35],[72,60]],[[72,35],[58,60]]]){
  await page.mouse.move(rect.x+points[0][0],rect.y+points[0][1]);await page.mouse.down();
  for(const [x,y] of points.slice(1))await page.mouse.move(rect.x+x,rect.y+y,{steps:4});
  await page.mouse.up();
 }
}
async function scenario(browser,{width,iframe=false,ink=false,pdf=false,scale=1}){
 const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<600,isMobile:width<600});
 if(scale!==1)await context.addInitScript(scale=>{try{localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:scale,lineHeight:1.65,ruler:false,mode:'normale'}))}catch{}},scale);
 await mockIA(context);let requests=0,seenPreparation=false;
 await context.route('**/api/ai/prepara',route=>{
  const body=route.request().postDataJSON();
  if(body.steps.some(step=>step.kind==='polynomial'))seenPreparation=true;
  assert(!JSON.stringify(body).includes('Fittizio'),'Nessun dato identificativo alla preparazione');
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({tags:body.steps.map(()=> 'calcolo')})});
 });
 await context.route('**/api/ai/transcribe',route=>{
  const body=route.request().postDataJSON();requests++;
  assert.deepEqual(Object.keys(body).sort(),['bias','image','kind']);
  assert.equal(body.kind,'ink');assert.equal(body.bias,'polinomio');assert.match(body.image,/^data:image\/png;base64,/);
  assert(!JSON.stringify(body).includes('Fittizio')&&!JSON.stringify(body).includes('10x'),'Non inviare dati o risposta attesa');
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({text:'10x^2-15x'})});
 });
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 let target=page,frame=page,sessionKey=key;
 try{
  if(iframe){
   sessionKey+=`:cornice`;
   const url=new URL('/?cornice=prodotti-test',base).href;
   await page.setContent(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="Cornice di prova" src="${url}" style="width:100%;height:900px;border:0"></iframe></body></html>`);
   target=page.frameLocator('iframe');frame=await page.locator('iframe').elementHandle().then(h=>h.contentFrame());
  }else await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  await target.locator('.equation-widget[data-ready="true"]').waitFor({timeout:45000});
  assert.equal(await target.getByText('PRIVACY E IA',{exact:true}).count(),1,'Informativa iniziale assente');
  await target.getByLabel('Cognome',{exact:true}).fill('Fittizio');await target.getByLabel('Nome',{exact:true}).fill('Test');
  await target.getByRole('button',{name:'ENTRA',exact:true}).click();
  assert.equal(await target.getByText('La scrittura può essere inviata all’IA. Controlla sempre la trascrizione.',{exact:true}).count(),0,'Scritta ancora visibile in seconda pagina');
  assert.equal(await target.locator('#informativa-lavagna').count(),0);
  await target.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await target.getByLabel('Notazione da tastiera').fill('(2X-3)*5X=0');
  await target.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  const box=target.locator('[data-box="1"]');await box.getByTestId('risposta-box-1').waitFor({timeout:45000});
  assert(seenPreparation,'Preparazione simulata non ha ricevuto il box polinomiale');
  assert.match(await box.innerText(),/ogni termine del polinomio/i);
  assert.match(await box.innerText(),/sommo gli esponenti delle lettere/i);
  assert.match(await box.innerText(),/scrivo il polinomio risultante/i);
  const operation=await box.getByTestId('operazione-box').locator('annotation').textContent();
  assert(operation.toLowerCase().includes('2x-3')&&operation.toLowerCase().includes('5x')&&!/\d\\(?:cdot|times)\s*x/i.test(operation),operation);
  assert(!operation.includes('10x')&&!operation.includes('15x'),'Risultato anticipato');
  assert.equal(await box.locator('.clone-pill-after').count(),0);
  assert.equal(await target.locator('[data-box="2"]').count(),0);
  assert.equal(await box.locator('.clone-solution').count(),0);
  if(ink){await draw(page,box.locator('.clone-answer-canvas canvas'));await box.getByRole('button',{name:'RICONOSCI',exact:true}).click();}
  else {
   await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
   const input=box.getByLabel('Digita il valore da tastiera');
   await input.fill('10x^2+15x');await input.press('Enter');
   await box.getByText(/Non torna ancora: riprova con calma/i).waitFor();
   assert.equal(await box.locator('.clone-pill-after').count(),0);assert.equal(await target.locator('[data-box="2"]').count(),0);
   await input.fill('10x^2-15x');await input.press('Enter');
  }
  const pill=box.locator('.clone-pill-after');await pill.waitFor({timeout:30000});
  const first=await pill.locator('annotation[encoding="application/x-tex"]').textContent();
  assert.equal(first,'10x^{2}-15x=0','Il risultato deve stare nell’intera equazione');
  assert.equal(requests,ink?1:0);
  await pill.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.waitForTimeout(700);await page.screenshot({path:`${out}/${width}${iframe?'-iframe':''}${ink?'-ink':''}-pillola.png`});
  const dims=await frame.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert(dims.scroll<=dims.width+1,`Overflow documento ${JSON.stringify(dims)}`);
  // Verifica anche le card annidate, perché un contenitore con overflow-x
  // nascosto potrebbe mascherare testi che superano il bordo del viewport.
  const second=target.locator('[data-box="2"]');await second.waitFor();
  const bounds=await second.evaluate(el=>{
   const r=el.getBoundingClientRect(),p=el.querySelector('.clone-step-prompt'),range=el.ownerDocument.createRange();
   range.selectNodeContents(p);const text=[...range.getClientRects()].map(t=>({left:t.left,right:t.right}));
   const parent=p.getBoundingClientRect();return {left:r.left,right:r.right,width:el.ownerDocument.defaultView.innerWidth,
    text,textBox:{left:parent.left,right:parent.right}};
  });
  assert(bounds.left>=-1&&bounds.right<=bounds.width+1,`Box 2 tagliato: ${JSON.stringify(bounds)}`);
  assert(bounds.text.every(t=>t.left>=bounds.textBox.left-1&&t.right<=bounds.textBox.right+1&&t.left>=-1&&t.right<=bounds.width+1),`Testo del box 2 tagliato: ${JSON.stringify(bounds)}`);
  if(iframe){await second.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await page.waitForTimeout(300);await page.screenshot({path:`${out}/320-iframe-box2.png`});}
  await frame.waitForFunction(({key})=>{try{return JSON.parse(sessionStorage.getItem(key)).answers.length===1}catch{return false}},{key:sessionKey},{timeout:15000});
  if(!iframe){
   await page.reload({waitUntil:'networkidle',timeout:45000});
   await target.locator('[data-box="2"]').waitFor({timeout:45000});
   assert.equal(await target.locator('[data-box="1"] .clone-pill-after annotation').textContent(),first,'Pillola persa al rientro');
  }
  if(pdf){
   const summary=await frame.evaluate(key=>{
    const state=JSON.parse(sessionStorage.getItem(key)),first=state.answers[0];
    state.answers=state.exercise.steps.map((s,i)=>i?{value:s.expected,attempts:1,revealed:false}:first);
    sessionStorage.setItem(key,JSON.stringify(state));return {count:state.exercise.steps.length,kind:state.exercise.steps[0].kind};
   },sessionKey);
   assert.equal(summary.kind,'polynomial');
   await page.reload({waitUntil:'networkidle',timeout:45000});await page.locator('.clone-final').waitFor({timeout:45000});
   const pills=await page.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
   assert.equal(pills.length,summary.count);assert.equal(pills[0],first);
   await page.getByRole('button',{name:'CONTINUA',exact:true}).click();
   const output=`${out}/esercizio-prodotto-polinomiale.pdf`;
   await capturePrintedPdf(page,output,page,pills);
   checkPdfMargins(output);
   const text=cp.execFileSync('pdftotext',['-layout',output,'-'],{encoding:'utf8'});
   assert(!/\bVERIFICA\b/i.test(text),'Nessuna verifica finale nel PDF (regola BES)');assert.match(text,/RISULTATO FINALE/);assert(!/BOX 1|RISPOSTA:/i.test(text));
   console.log(`PASS PDF polinomiale stampato: ${pills.length} pillole visibili identiche, ordinate, centrate; completamento sintetico e IA simulata.`);
  }
  assert.deepEqual(errors,[]);
  console.log(`PASS ${width}px ${iframe?'iframe':'diretto'} ${Math.round(scale*100)}%, ${ink?'grafia con IA simulata':'digitazione errata/corretta'}: un solo box, progressione intera, nessun puntino nel monomio${iframe?'':', rientro'} e nessuna risposta anticipata.`);
 }finally{await context.close();}
}
async function twoProducts(browser){
 const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,isMobile:true});await mockIA(context);
 const page=await context.newPage();
 try{
  await page.goto(base,{waitUntil:'networkidle'});await page.locator('.equation-widget[data-ready="true"]').waitFor();
  await page.getByLabel('Cognome',{exact:true}).fill('Fittizio');await page.getByLabel('Nome',{exact:true}).fill('Test');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await page.getByLabel('Notazione da tastiera').fill('2x*(x+3)+4*(x-2)=7');await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  for(const [i,result] of [[1,'2x^2+6x'],[2,'4x-8']]){
   const box=page.locator(`[data-box="${i}"]`);await box.getByTestId(`risposta-box-${i}`).waitFor({timeout:45000});
   await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();const input=box.getByLabel('Digita il valore da tastiera');await input.fill(result);await input.press('Enter');
   const pill=box.locator('.clone-pill-after');await pill.waitFor();const text=await pill.locator('annotation').textContent();
   assert(text.includes('2x^{2}+6x')&&text.endsWith('=7'));
   if(i===1)assert(text.includes('(x-2)')&&!text.includes('4x-8'),'Il secondo prodotto è stato anticipato');
   else assert(text.includes('4x-8'),'Il secondo prodotto deve comparire dopo la conferma');
   await box.locator('.clone-pill-after').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await page.waitForTimeout(400);
   await page.screenshot({path:`${out}/due-prodotti-box-${i}.png`});
  }
  console.log('PASS due prodotti nello stesso esercizio: ogni risultato è inserito nell’equazione intera, senza anticipare il successivo; IA simulata.');
 }finally{await context.close();}
}
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 await scenario(browser,{width:390,pdf:true});await scenario(browser,{width:1440});await scenario(browser,{width:320,iframe:true,scale:1.6});await scenario(browser,{width:390,ink:true});await twoProducts(browser);
}finally{await browser.close();}})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

