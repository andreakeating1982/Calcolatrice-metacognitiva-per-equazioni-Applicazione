/* Prova sintetica con provider reale e DB isolato; nessun nome nell'IA. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.TEST_URL;
if(!base||!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(base))throw Error('Usare soltanto un server locale isolato.');
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 try{const page=await ctx.newPage(),responses=[],errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('response',r=>{if(new URL(r.url()).pathname==='/api/ai/prepara')responses.push(r);});
  await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  await page.locator('.equation-widget[data-ready="true"]').waitFor({timeout:30000});
  await page.getByLabel('Cognome',{exact:true}).fill('CognomeFittizio');
  await page.getByLabel('Nome',{exact:true}).fill('NomeFittizio');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await page.getByLabel('Notazione da tastiera').fill('(x^2-1)/2=(5*x-5)/4');
  await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  try{await page.locator('[data-box="1"]').waitFor({timeout:120000});}
  catch(err){console.error('Preparazione non riuscita:',await page.locator('.clone-input-error,.clone-build-status').allTextContents());throw err;}
  const state=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v1')));
  assert(state.exercise.steps.length>=25);
  assert(state.exercise.steps.every(s=>s.kind!=='choice'&&!s.options?.length));
  assert.equal(await page.locator('.clone-choice').count(),0);
  assert(responses.length>=2,'Il percorso lungo non è stato diviso in lotti');
  for(const response of responses){
   assert.equal(response.status(),200,'Risposta non riuscita dal servizio IA');
   const body=response.request().postDataJSON(),answer=await response.json();
   assert(body.steps.length<=24&&answer.tags.length===body.steps.length);
   assert(body.steps.every(s=>!('expected' in s)&&!('options' in s)&&s.kind!=='choice'));
   assert(!JSON.stringify(body).includes('CognomeFittizio')&&!JSON.stringify(body).includes('NomeFittizio'));
  }
  assert.equal(responses.reduce((n,r)=>n+r.request().postDataJSON().steps.length,0),state.exercise.steps.length);
  assert.deepEqual(errors,[]);
  console.log(`PASS provider IA reale e PostgreSQL locale isolato: ${state.exercise.steps.length} calcoli in ${responses.length} lotti, senza scelte, dati studente o risposte attese nelle richieste.`);
 }finally{await ctx.close();await browser.close();}
})().catch(error=>{console.error(error.stack||error);process.exitCode=1});

