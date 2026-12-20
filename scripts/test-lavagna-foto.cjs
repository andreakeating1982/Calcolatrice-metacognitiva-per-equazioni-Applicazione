/* Riconoscimento ONNX reale e ritaglio foto con dati sintetici.
 * L'IA è simulata per default. Con REAL_VISION=1 si interroga il modello
 * reale direttamente senza creare o modificare sessioni nel DB condiviso. */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {mockIA} = require('./mock-ia.cjs');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
async function draw(page, canvas, shapes) {
  const r=await canvas.boundingBox(); assert(r,'Canvas non visibile');
  for(const shape of shapes) {
    await page.mouse.move(r.x+shape[0][0],r.y+shape[0][1]); await page.mouse.down();
    for(const [x,y] of shape.slice(1)) await page.mouse.move(r.x+x,r.y+y,{steps:3});
    await page.mouse.up();
  }
}
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 await mockIA(ctx);
 let visionReply='';
 if(process.env.REAL_VISION==='1') {
  const config=require('dotenv').parse(fs.readFileSync(path.join(__dirname,'../.env')));
  const key=process.env.EASY_PEASY_API_KEY||config.EASY_PEASY_API_KEY;
  assert(key,'Chiave IA non disponibile nella configurazione locale');
  const source=fs.readFileSync(path.join(__dirname,'../src/lib/equationAI.server.ts'),'utf8');
  const rules=source.match(/const transcriptionRules = `([\s\S]*?)`;/)?.[1];
  assert(rules,'Regole di trascrizione non trovate');
  await ctx.route('**/api/ai/transcribe',async route=>{
   const {image}=route.request().postDataJSON();
   assert(/^data:image\/jpeg;base64,/.test(image),'Il ritaglio non è stato convertito in JPEG');
   const result=await fetch('https://easy-peasy.ai/api/chat/completions',{
    method:'POST',headers:{'Content-Type':'application/json','x-api-key':key},
    body:JSON.stringify({model:'gemini-3-flash',temperature:0,max_tokens:3000,reasoning_effort:'none',messages:[{role:'user',content:[{type:'text',text:`${rules}\nGuarda attentamente la barra di ogni frazione e della radice, tutti gli apici e l'intera riga. Un frammento può non contenere =; riportalo com'è, senza completarlo. Le parentesi quadre e graffe rimangono quelle viste.`},{type:'image_url',image_url:{url:image}}]}]}),signal:AbortSignal.timeout(75000),
   });
   if(!result.ok)throw Error(`Servizio visivo non disponibile: HTTP ${result.status}`);
   const json=await result.json();
   visionReply=String(json.choices?.[0]?.message?.content||'').replace(/^```(?:json|text)?\s*/i,'').replace(/\s*```$/i,'').trim().replace(/\s/g,'');
   assert(visionReply,'Risposta visiva vuota');
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({text:visionReply})});
  });
 }
 const page=await ctx.newPage(); const errors=[];
 page.on('console',m=>{if(m.type()==='error') errors.push(m.text())});
 try {
  await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  await page.getByLabel('Cognome',{exact:true}).fill('Rossi'); await page.getByLabel('Nome',{exact:true}).fill('Test');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  const canvas=page.locator('.clone-piece-canvas canvas'); await canvas.waitFor();
  await draw(page,canvas,[[[36,38],[46,50],[58,64]],[[57,38],[47,51],[35,65]]]);
  await page.getByRole('button',{name:'AGGIUNGI PEZZO'}).click({timeout:10000});
  const result=await Promise.race([
   page.locator('.clone-piece-row').waitFor({timeout:60000}).then(()=> 'piece'),
   page.locator('.clone-input-error').waitFor({timeout:60000}).then(()=> 'error'),
  ]);
  if(result==='error') throw new Error('Riconoscimento: '+await page.locator('.clone-input-error').innerText());
  const piece=await page.locator('.clone-piece-row .clone-piece-display .math-content').getAttribute('aria-label');
  assert(piece && piece.length>0,'Il riconoscimento non ha prodotto alcun simbolo');
  console.log('PASS Riconoscimento ONNX reale: risultato disponibile e correggibile:',piece);
  await page.getByRole('button',{name:'Elimina il pezzo 1'}).click();
  await page.locator('input[accept="image/png,image/jpeg,image/webp"]').setInputFiles('/home/user/sorgente-widget-espressioni/client/src/lib/bench/fixtures/foto-parentesi-frazione.jpg');
  const dialog=page.getByRole('dialog'); await dialog.waitFor({timeout:10000});
  await page.getByRole('img',{name:'Foto da ritagliare'}).waitFor({state:'visible',timeout:15000});
  assert(await page.getByRole('img',{name:'Foto da ritagliare'}).isVisible());
  await page.waitForTimeout(500); // lascia terminare l'animazione di apertura della modale
  const modalAppearance = await dialog.evaluate(e => ({opacity:getComputedStyle(e).opacity, background:getComputedStyle(e).backgroundColor, rect:e.getBoundingClientRect().toJSON()}));
  assert.equal(modalAppearance.opacity, '1', 'La finestra di ritaglio non è opaca');
  assert.equal(modalAppearance.background, 'rgb(248, 241, 228)', 'Sfondo del ritaglio diverso dal beige originale');
  await page.screenshot({path:'/home/user/widget-equazioni-check/clone-390-ritaglio.png'});
  const right=page.getByRole('slider',{name:/Ridimensiona dal bordo destro/i});
  if(await right.count()) { await right.focus(); await page.keyboard.press('ArrowLeft'); }
  await dialog.getByRole('button',{name:'Ritaglia',exact:true}).click();
  await dialog.waitFor({state:'hidden',timeout:15000});
  const photoResult=await Promise.race([
    page.locator('.clone-piece-row').waitFor({timeout:90000}).then(()=> 'piece'),
    page.locator('.clone-input-error').waitFor({timeout:90000}).then(()=> 'error'),
  ]);
  if(photoResult==='error') throw new Error('OCR: '+await page.locator('.clone-input-error').innerText());
  assert.equal(await page.locator('.clone-piece-row').count(),1);
  assert.equal(await page.getByText(/Foto trascritta come pezzo/i).count(),0,'La scritta della foto deve restare rimossa');
  assert.equal(await page.getByText(/Le foto e il dettato scelti sono inviati/i).count(),0,'La scritta iniziale indicata deve restare rimossa');
  const photoText=await page.locator('.clone-piece-row .clone-piece-display .math-content').getAttribute('aria-label');
  assert(photoText,'Trascrizione della foto assente');
  if(process.env.REAL_VISION==='1') {
   assert.equal(photoText,visionReply,'La trascrizione mostrata non corrisponde alla risposta IA');
   for(const marker of ['3','7','9','14','12','2','='])assert(photoText.includes(marker),`Manca ${marker}: ${photoText}`);
  }
  console.log(`PASS Foto ritagliata, trascritta e modificabile (${process.env.REAL_VISION==='1'?'modello IA reale, autenticazione simulata':'IA simulata'}): ${photoText}`);
  if(errors.some(e=>/recognition error|failed to fetch|worker.*failed/i.test(e))) console.log('Log:',errors.join('\n'));
 } finally {await ctx.close();await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

