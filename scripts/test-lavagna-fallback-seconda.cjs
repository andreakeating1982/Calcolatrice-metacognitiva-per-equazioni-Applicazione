/* Fallback ONNX della seconda pagina con tratti sintetici e IA offline.
 * Il modello locale è reale; nessun dato reale e nessuna sessione DB. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const {mockIA}=require('./mock-ia.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 await mockIA(ctx);let calls=0;await ctx.route('**/api/ai/transcribe',route=>{
  const body=route.request().postDataJSON();calls++;assert.equal(body.bias,'equazione');
  return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'offline di prova'})});
 });
 const page=await ctx.newPage(),assets=[],errors=[];page.on('request',r=>{if(r.url().includes('.onnx'))assets.push(r.url())});page.on('pageerror',e=>errors.push(String(e)));
 try{
  await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  await page.getByLabel('Cognome',{exact:true}).fill('Fittizio');await page.getByLabel('Nome',{exact:true}).fill('Test');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  const canvas=page.locator('.clone-piece-canvas canvas');await canvas.scrollIntoViewIfNeeded();const r=await canvas.boundingBox();assert(r);
  for(const s of [[[36,38],[46,50],[58,64]],[[57,38],[47,51],[35,65]]]){
   await page.mouse.move(r.x+s[0][0],r.y+s[0][1]);await page.mouse.down();for(const [x,y] of s.slice(1))await page.mouse.move(r.x+x,r.y+y,{steps:3});await page.mouse.up();
  }
  await page.getByRole('button',{name:'AGGIUNGI PEZZO'}).click();
  await page.waitForFunction(()=>!!document.querySelector('.clone-piece-row,.clone-input-error'),null,{timeout:100_000});
  assert.equal(calls,1);assert(assets.some(v=>v.includes('encoder_int8.onnx'))&&assets.some(v=>v.includes('decoder_int8.onnx')),'Il fallback ONNX non è stato inizializzato');
  if(await page.locator('.clone-piece-row').count()){
   const text=await page.locator('.clone-piece-display .math-content').getAttribute('aria-label');assert(text);
   assert.match(await page.locator('.clone-input-error').innerText(),/riconoscimento locale.*controlla/i,'Il fallback deve avvisare di controllare la trascrizione');
   await page.getByRole('button',{name:'Correggi con la tastiera il pezzo 1'}).click();
   assert.equal(await page.getByLabel('Correggi con la tastiera il pezzo 1').inputValue(),text,'La lettura locale deve essere modificabile');
   console.log(`PASS fallback ONNX reale della seconda pagina: campione sintetico trascritto ${JSON.stringify(text)} e correggibile; IA simulata offline.`);
  }else{
   assert(await page.getByRole('button',{name:'CANCELLA',exact:true}).isEnabled(),'La lettura incerta deve conservare i tratti');
   console.log('PASS fallback ONNX reale della seconda pagina: lettura incerta segnalata e tratti conservati; IA simulata offline.');
  }
  assert.deepEqual(errors,[]);
 }finally{await ctx.close();await browser.close();}
})().catch(error=>{console.error(error.stack||error);process.exitCode=1});

