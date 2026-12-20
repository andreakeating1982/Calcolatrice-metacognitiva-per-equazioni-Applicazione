/* Lavagna della seconda pagina: UI reale, tratti sintetici, IA simulata o
 * provider vision reale con sessione tecnica simulata. Nessun dato alunno,
 * esercizio o risposta attesa nella richiesta di trascrizione. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {mockIA}=require('./mock-ia.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const real=process.env.REAL_VISION==='1';
const output='/home/user/widget-equazioni-check/lavagna-18nov';fs.mkdirSync(output,{recursive:true});
// Tratti disegnati nel canvas: (3x+2)/(3x-1)=0, non un'immagine artificiale.
const strokes=[
 [[24,18],[39,18],[43,23],[42,28],[36,33],[27,33],[36,33],[42,38],[43,44],[39,49],[24,49]],
 [[50,27],[64,46]],[[64,27],[50,46]],
 [[72,37],[90,37]],[[81,28],[81,46]],
 [[98,25],[102,19],[111,18],[117,22],[116,28],[111,34],[98,48],[117,48]],
 [[18,61],[124,61]],
 [[24,76],[39,76],[43,81],[42,86],[36,91],[27,91],[36,91],[42,96],[43,102],[39,107],[24,107]],
 [[50,85],[64,104]],[[64,85],[50,104]],[[73,95],[91,95]],
 [[104,82],[111,76],[111,107]],[[104,107],[117,107]],
 [[148,57],[166,57]],[[148,69],[166,69]],
 [[184,48],[178,50],[174,57],[174,70],[177,77],[184,80],[191,77],[194,70],[194,57],[190,50],[184,48]],
];
async function draw(page,canvas,shapes=strokes){
 await canvas.scrollIntoViewIfNeeded();const r=await canvas.boundingBox();assert(r&&r.width>210&&r.height>112,JSON.stringify(r));
 for(const s of shapes){
  await page.mouse.move(r.x+s[0][0],r.y+s[0][1]);await page.mouse.down();
  for(const [x,y] of s.slice(1))await page.mouse.move(r.x+x,r.y+y,{steps:2});
  await page.mouse.up();
 }
}
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:390,height:900},isMobile:true,hasTouch:true});
 await mockIA(ctx);const requests=[],errors=[];let calls=0,prompt='',actualReply='';
 let key='';
 if(real){
  const env=require('dotenv').parse(fs.readFileSync(path.join(__dirname,'../.env')));
  key=process.env.EASY_PEASY_API_KEY||env.EASY_PEASY_API_KEY;
  assert(key,'Servizio IA non configurato per la prova reale');
 }
 await ctx.route('**/api/ai/transcribe',async route=>{
  const body=route.request().postDataJSON();requests.push(body);calls++;
  assert.deepEqual(Object.keys(body).sort(),['bias','image','kind']);
  assert.equal(body.kind,'ink');assert.equal(body.bias,'equazione');assert.match(body.image,/^data:image\/png;base64,/);
  if(calls===1)fs.writeFileSync(path.join(output,real?'inchiostro-reale.png':'inchiostro-simulato.png'),Buffer.from(body.image.split(',')[1],'base64'));
  if(!real){
   // Lascia visibile il tempo di attesa per verificare che i tratti non
   // possano essere cancellati o alterati mentre la lettura è in corso.
   if(calls===1)await new Promise(resolve=>setTimeout(resolve,650));
   const text=calls===1?'?':calls===2?String.raw`\frac{3x+2}{3x-1}=0`:'x²=4';
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({text})});
  }
  assert(prompt.includes('NON risolvere')&&prompt.includes('NON calcolare')&&prompt.includes('denominatore'));
  const response=await fetch('https://easy-peasy.ai/api/chat/completions',{
   method:'POST',headers:{'Content-Type':'application/json','x-api-key':key},
   body:JSON.stringify({model:'gemini-3-flash',temperature:0,max_tokens:3000,reasoning_effort:'none',
    messages:[{role:'user',content:[{type:'text',text:prompt},{type:'image_url',image_url:{url:body.image}}]}]}),
   signal:AbortSignal.timeout(65_000),
  });
  if(!response.ok)throw Error(`Provider vision non disponibile: HTTP ${response.status}`);
  const data=await response.json();
  actualReply=String(data.choices?.[0]?.message?.content||'').replace(/^```(?:json|text)?\s*/i,'').replace(/\s*```$/i,'').trim().replace(/^["'«]+|["'»]+$/g,'').replace(/\s/g,'').slice(0,1600);
  assert(actualReply,'Risposta vision vuota');
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({text:actualReply})});
 });
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));
 try{
  await page.goto(base,{waitUntil:'networkidle',timeout:45_000});
  prompt=await page.evaluate(async()=>{const m=await import('/src/lib/handwritingPrompt.ts');return m.handwritingPrompt('equazione');});
  await page.getByLabel('Cognome',{exact:true}).fill('Fittizio');await page.getByLabel('Nome',{exact:true}).fill('Test');
  assert.equal(await page.getByText('PRIVACY E IA',{exact:true}).count(),1,'L’informativa generale deve restare nella prima pagina');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  const canvas=page.locator('.clone-piece-canvas canvas'),add=page.getByRole('button',{name:'AGGIUNGI PEZZO'});
  assert.equal(await page.locator('#informativa-lavagna').count(),0,'La scritta richiesta deve essere assente dalla seconda pagina');
  assert.equal(await page.getByText('La scrittura può essere inviata all’IA. Controlla sempre la trascrizione.',{exact:true}).count(),0);
  await draw(page,canvas);
  await canvas.screenshot({path:path.join(output,real?'lavagna-reale.png':'lavagna-simulata.png')});
  await add.click();
  if(!real){
   await page.getByRole('button',{name:'RICONOSCIMENTO…'}).waitFor();
   assert(await page.getByRole('button',{name:'CANCELLA',exact:true}).isDisabled(),'Cancellazione dei tratti durante la richiesta non deve aggiungere un risultato obsoleto');
   assert(await page.getByRole('button',{name:'GOMMA',exact:true}).isDisabled(),'La gomma deve restare disattivata durante il riconoscimento');
   await page.getByText('Non riesco a leggere con sicurezza il pezzo. Riprova oppure usa la tastiera.').waitFor({timeout:30_000});
   assert.equal(await page.locator('.clone-piece-row').count(),0,'Non inventare una trascrizione incerta');
   assert(await page.getByRole('button',{name:'CANCELLA',exact:true}).isEnabled(),'I tratti devono restare disponibili');
   await add.click();
  }
  await page.locator('.clone-piece-row').waitFor({timeout:40_000});
  const piece=page.locator('.clone-piece-display .math-content');
  const result=await piece.getAttribute('aria-label');
  assert(result&&result.includes('='),'L’uguale e il secondo membro devono restare visibili');
  const fractionLatex=await page.evaluate(async text=>{const {equationToLatex}=await import('/src/lib/equationNotationLatex.ts');return equationToLatex(text)},result);
  assert.equal(fractionLatex,String.raw`\frac{3x+2}{3x-1}=0`,`La frazione non coincide con la grafia; IA ha trascritto ${result} -> ${fractionLatex}`);
  assert.equal(await page.locator('.clone-piece-row').count(),1);
  assert.equal(await page.locator('.clone-piece-display .katex-error').count(),0);
  if(!real){
   // Una risposta simulata con apice Unicode deve diventare una vera
   // potenza KaTeX, come quella digitata con ^ nella guida dell'app.
   await draw(page,canvas,[[[35,30],[50,50]],[[50,30],[35,50]]]);
   await add.click();await page.waitForFunction(()=>document.querySelectorAll('.clone-piece-row').length===2);
   const exponent=await page.locator('.clone-piece-row').nth(1).locator('annotation[encoding="application/x-tex"]').first().textContent();
   assert.equal(exponent,'x^{2}=4','L’apice della lavagna non segue la notazione comune');
   await page.getByRole('button',{name:'Elimina il pezzo 2'}).click();
  }
  await page.getByRole('button',{name:'Correggi con la tastiera il pezzo 1'}).click();
  const edit=page.getByLabel('Correggi con la tastiera il pezzo 1');assert.equal(await edit.inputValue(),result);
  await edit.fill('(3X+2)/(3X-1)=0');await page.getByRole('button',{name:'OK',exact:true}).click();
  assert.match(await piece.getAttribute('aria-label'),/3[Xx]\+2/);
  await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:45_000});
  const exercise=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')).exercise);
  assert(exercise.original.includes('=0'),'Secondo membro perso');assert(exercise.steps.length>0);
  assert.equal(requests.length,real?1:3);assert.deepEqual(errors,[]);
  console.log(`PASS 390px, lavagna della seconda pagina: frazione, uguale, revisione e avvio, ${real?'provider vision reale con sessione simulata':'IA simulata con tentativo incerto'}, nessun dato identificativo trasmesso.`);
  if(real)console.log('Trascrizione reale del campione sintetico:',actualReply);
 }catch(error){
  await page.screenshot({path:path.join(output,'errore-ui.png')}).catch(()=>{});
  console.error('Stato pagina:',(await page.locator('body').innerText().catch(()=>'' )).slice(0,3000));
  if(errors.length)console.error('Errori JS:',errors.join('\n'));
  throw error;
 }finally{await ctx.close();await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});

