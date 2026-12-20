/* Prova sintetica della nuova preparazione con provider IA effettivo.
 * Eseguire SOLO con TEST_URL di un server di test isolato; non usa mock.
 * Nome e risposte attese non devono essere inviati al servizio. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.TEST_URL;
if(!base||!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(base))throw Error('Impostare TEST_URL su un server locale di prova isolato.');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 try{
  const page=await context.newPage(),calls=[],errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('response',r=>{if(new URL(r.url()).pathname==='/api/ai/prepara')calls.push(r);});
  await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  await page.locator('.equation-widget[data-ready="true"]').waitFor({timeout:30000});
  await page.getByLabel('Cognome',{exact:true}).fill('CognomeFittizio');
  await page.getByLabel('Nome',{exact:true}).fill('NomeFittizio');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await page.getByLabel('Notazione da tastiera').fill('(x^2-1)/2=(5*x-5)/4');
  await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  try{await page.locator('[data-box="1"]').waitFor({timeout:90000});}
  catch(error){console.error('Preparazione non completata:',await page.locator('.clone-input-error,.clone-build-status').allTextContents());throw error;}
  const state=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')));
  const steps=state.exercise.steps, mcm=steps.findIndex(s=>/minimo comune multiplo/i.test(s.title)), normal=steps.findIndex(s=>/scrivo la forma normale/i.test(s.title));
  assert(mcm>=0&&normal>mcm&&steps[mcm].expected==='4');
  assert(calls.length>0);
  for(const response of calls){
   assert.equal(response.status(),200,'Il provider IA non ha preparato il lotto');
   const payload=response.request().postDataJSON(),result=await response.json();
   assert(payload.steps.length<=24&&result.tags.length===payload.steps.length);
   assert(payload.steps.every(s=>!('expected' in s)&&!('options' in s)));
   assert(!JSON.stringify(payload).includes('CognomeFittizio')&&!JSON.stringify(payload).includes('NomeFittizio'));
  }
  assert.equal(calls.reduce((total,r)=>total+r.request().postDataJSON().steps.length,0),steps.length);
  assert.deepEqual(errors,[]);
  console.log(`PASS IA effettiva e DB isolato: percorso dell'equazione con ${steps.length} box, m.c.m. prima della forma normale, ${calls.length} lotti senza nomi o risposte attese.`);
 }finally{await context.close();await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

