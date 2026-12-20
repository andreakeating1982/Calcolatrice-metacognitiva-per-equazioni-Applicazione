/* Prova con servizio vision REALE e un 2 sintetico, nessun nome trasmesso.
 * L'autenticazione applicativa è simulata per non scrivere nel DB condiviso;
 * il modello riceve lo stesso prompt e la stessa immagine della route reale. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {mockIA}=require('./mock-ia.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const points=[[32,52],[36,42],[47,37],[59,39],[66,46],[65,55],[58,63],[48,72],[35,83],[66,83]];
(async()=>{
 const env=require('dotenv').parse(fs.readFileSync(path.join(__dirname,'../.env')));
 const key=process.env.EASY_PEASY_API_KEY||env.EASY_PEASY_API_KEY;
 assert(key,'Chiave del servizio IA non presente nella configurazione server');
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:390,height:900},isMobile:true,hasTouch:true});
 await mockIA(context);
 let prompt='',reply='',requests=0;
 await context.route('**/api/ai/transcribe',async route=>{
  const body=route.request().postDataJSON(); requests++;
  assert.deepEqual(Object.keys(body).sort(),['bias','image','kind']);
  assert.equal(body.kind,'ink');assert.equal(body.bias,'cifra');assert.match(body.image,/^data:image\/png;base64,/);
  assert(prompt.includes('NON risolvere') && prompt.includes('NON calcolare'));
  const result=await fetch('https://easy-peasy.ai/api/chat/completions',{
    method:'POST',headers:{'Content-Type':'application/json','x-api-key':key},
    body:JSON.stringify({model:'gemini-3-flash',temperature:0,max_tokens:3000,reasoning_effort:'none',
      messages:[{role:'user',content:[{type:'text',text:prompt},{type:'image_url',image_url:{url:body.image}}]}]}),
    signal:AbortSignal.timeout(60000),
  });
  if(!result.ok)throw Error(`Servizio IA non disponibile: HTTP ${result.status}`);
  const data=await result.json();
  reply=String(data.choices?.[0]?.message?.content||'').replace(/^```(?:json|text)?\s*/i,'').replace(/\s*```$/i,'').trim().replace(/^["'«]+|["'»]+$/g,'').replace(/\s/g,'').slice(0,1600);
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({text:reply})});
 });
 const page=await context.newPage();
 try{
  await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  prompt=await page.evaluate(async()=>{const m=await import('/src/lib/handwritingPrompt.ts');return m.handwritingPrompt('cifra');});
  await page.getByLabel('Cognome',{exact:true}).fill('Prova');await page.getByLabel('Nome',{exact:true}).fill('Sintetica');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await page.getByLabel('Notazione da tastiera').fill('2*x+3=7');
  await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:45000});
  const box=page.locator('[data-box="1"]'), canvas=box.locator('.clone-answer-canvas canvas');
  await canvas.scrollIntoViewIfNeeded();const r=await canvas.boundingBox();assert(r);
  await page.mouse.move(r.x+points[0][0],r.y+points[0][1]);await page.mouse.down();
  for(const [x,y] of points.slice(1))await page.mouse.move(r.x+x,r.y+y,{steps:5});
  await page.mouse.up();await box.getByRole('button',{name:'RICONOSCI',exact:true}).click();
  await box.locator('.clone-correct-answer').waitFor({timeout:85000});
  assert.equal(requests,1);assert.equal(reply,'2');
  console.log('PASS IA vision reale: il 2 sintetico è trascritto e verificato nel primo box; nessun nome, esercizio o risposta attesa nella richiesta. Sessione applicativa simulata.');
 }finally{await context.close();await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

