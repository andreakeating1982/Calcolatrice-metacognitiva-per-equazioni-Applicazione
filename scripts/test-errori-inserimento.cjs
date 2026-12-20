/* Gli errori e le risposte IA tardive non devono riguardare una nuova notazione. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const {mockIA}=require('./mock-ia.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await mockIA(context);
 let requests=0;
 await context.route('**/api/ai/prepara',async route=>{
  requests++;
  const body=route.request().postDataJSON();
  if(requests===1){await wait(1800);return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'ERRORE DELLA VECCHIA RICHIESTA'})});}
  if(requests===2) await wait(1800);
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({tags:body.steps.map(()=> 'calcolo')})});
 });
 const page=await context.newPage();
 try{
  await page.goto(base,{waitUntil:'networkidle'});
  await page.getByLabel('Cognome',{exact:true}).fill('Rossi');await page.getByLabel('Nome',{exact:true}).fill('Test');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  const notation=page.getByLabel('Notazione da tastiera');
  const build=page.getByRole('button',{name:/^CONFERMA ESERCIZIO/});
  await notation.fill('sin(x)=x');await build.click();
  assert(await page.getByRole('alert').isVisible());
  await notation.fill('2*x+3=7');
  assert.equal(await page.getByRole('alert').count(),0,'Errore precedente non rimosso alla modifica');
  await build.click();
  await page.locator('.clone-build-status').waitFor({state:'visible'});
  await notation.fill('x+1=4');
  await page.locator('.clone-build-status').waitFor({state:'hidden',timeout:10000});
  assert.equal(await page.getByRole('alert').count(),0,'La risposta IA tardiva non deve riaprire un errore vecchio');
  assert.equal(await notation.inputValue(),'x+1=4','La nuova notazione non deve essere cancellata');
  assert.equal(await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).count(),0);
  // Una risposta IA positiva tardiva non deve aprire un esercizio dopo INDIETRO.
  await build.click();await page.locator('.clone-build-status').waitFor({state:'visible'});
  await page.getByRole('button',{name:'INDIETRO',exact:true}).click();
  await page.getByRole('heading',{name:/CALCOLATRICE METACOGNITIVA/}).waitFor();
  await page.waitForTimeout(2300);
  assert.equal(await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).count(),0,'Risposta tardiva dopo INDIETRO');
  console.log('PASS errore rimosso al cambio, risposte tardive ignorate e INDIETRO rispettato.');
 }finally{await context.close();await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

