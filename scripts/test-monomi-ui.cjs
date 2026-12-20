/* Prova UI del primo box del prodotto tra polinomi «(3x+1)(2x-2)=3» (monomio × polinomio): risposte, privacy, scorrimento e rientro.
 * Dati sintetici; IA simulata, nessuna scrittura nel database condiviso. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const { assertEsito } = require('./esito-box.cjs');
const {mockIA}=require('./mock-ia.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/monomi-ui-18nov';fs.mkdirSync(out,{recursive:true});
const real=process.env.REAL_VISION==='1';
let apiKey='';if(real){const env=require('dotenv').parse(fs.readFileSync(path.join(__dirname,'../.env')));apiKey=process.env.EASY_PEASY_API_KEY||env.EASY_PEASY_API_KEY;assert(apiKey,'Servizio IA non configurato');}
async function draw(page,canvas){
 await canvas.scrollIntoViewIfNeeded();const r=await canvas.boundingBox();assert(r);
 for(const s of [
  [[48,26],[38,32],[32,46],[32,62],[37,70],[47,72],[54,67],[55,58],[49,52],[39,52],[33,58]],
  [[64,50],[78,68]],[[78,50],[64,68]],[[85,39],[90,34],[97,34],[100,38],[98,43],[86,49],[100,49]],
 ]) {await page.mouse.move(r.x+s[0][0],r.y+s[0][1]);await page.mouse.down();for(const [x,y] of s.slice(1))await page.mouse.move(r.x+x,r.y+y,{steps:3});await page.mouse.up();}
}
async function run(browser,{width,iframe=false,ink=false}){
 const ctx=await browser.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});
 await mockIA(ctx);const requests=[],errors=[];let prompt='',realReply='';
 await ctx.route('**/api/ai/transcribe',async route=>{
  const body=route.request().postDataJSON();requests.push(body);
  assert.deepEqual(Object.keys(body).sort(),['bias','image','kind']);
  assert.equal(body.bias,'polinomio');assert.equal(body.kind,'ink');assert.match(body.image,/^data:image\/png;base64,/);
  if(!real)return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({text:'6*x^2-6*x'})});
  fs.writeFileSync(`${out}/inchiostro-monomio-reale.png`,Buffer.from(body.image.split(',')[1],'base64'));
  assert(prompt.includes('NON risolvere')&&prompt.includes('Polinomio'));
  const response=await fetch('https://easy-peasy.ai/api/chat/completions',{
   method:'POST',headers:{'Content-Type':'application/json','x-api-key':apiKey},
   body:JSON.stringify({model:'gemini-3-flash',temperature:0,max_tokens:3000,reasoning_effort:'none',messages:[{role:'user',content:[{type:'text',text:prompt},{type:'image_url',image_url:{url:body.image}}]}]}),
   signal:AbortSignal.timeout(60_000),
  });
  if(!response.ok)throw Error(`Servizio vision non disponibile: HTTP ${response.status}`);
  const payload=await response.json();
  realReply=String(payload.choices?.[0]?.message?.content||'').replace(/^```(?:json|text)?\s*/i,'').replace(/\s*```$/i,'').trim().replace(/^["'«]+|["'»]+$/g,'').replace(/\s/g,'').slice(0,1600);
  assert(realReply,'Risposta vision vuota');
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({text:realReply})});
 });
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));let frame=page,target=page,key='widget-equazioni-calcoli-v2';
 try{
  if(iframe){
   const url=new URL('/?cornice=monomi-test',base).href;
   await page.setContent(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="Cornice di prova" src="${url}" style="width:100%;height:900px;border:0"></iframe></body></html>`);
   target=page.frameLocator('iframe');frame=await page.locator('iframe').elementHandle().then(h=>h.contentFrame());key+=':cornice';
  }else await page.goto(base,{waitUntil:'networkidle',timeout:45_000});
  await target.locator('.equation-widget[data-ready="true"]').waitFor({timeout:45_000});
  if(real)prompt=await frame.evaluate(async()=>{const m=await import('/src/lib/handwritingPrompt.ts');return m.handwritingPrompt('polinomio');});
  await target.getByLabel('Cognome',{exact:true}).fill('Fittizio');await target.getByLabel('Nome',{exact:true}).fill('Prova');
  await target.getByRole('button',{name:'ENTRA',exact:true}).click();
  await target.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await target.getByLabel('Notazione da tastiera').fill('(3*x+1)*(2*x-2)=3');
  await target.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  await target.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:45_000});
  const box=target.locator('[data-box="1"]'),next=target.locator('[data-box="2"]');
  await box.getByTestId('risposta-box-1').waitFor();
  assert.match(await box.locator('..').locator('h3').innerText(),/prodotto tra polinomi.*termine 1 di 2/i);
  assert.match(await box.innerText(),/moltiplico il monomio indicato per ogni termine del polinomio/i);
  const operation=await box.getByTestId('operazione-box').locator('.math-content').getAttribute('aria-label');
  assert.match(operation,/3.*x.*2.*x/);assert(!operation.includes('6')&&!operation.includes('x^{2}'),'Il risultato appare prima della risposta');
  assert.equal(await box.locator('.clone-pill-after').count(),0);assert.equal(await next.count(),0);
  assert.equal(await box.locator('.clone-solution').count(),0);
  if(ink){
   await draw(page,box.locator('.clone-answer-canvas canvas'));await box.getByRole('button',{name:'RICONOSCI',exact:true}).click();
   await box.locator('.clone-correct-answer').waitFor({timeout:30_000});assert.equal(requests.length,1);
  }else{
   await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
   const input=box.getByLabel('Digita il valore da tastiera');
   await input.fill('6');await input.press('Enter');await box.getByText(/Non torna ancora: riprova con calma/i).waitFor();
   assert.equal(await box.locator('.clone-pill-after').count(),0);assert.equal(await next.count(),0);
   await input.fill('6x^2-6x');await input.press('Enter');await box.locator('.clone-correct-answer').waitFor();
   await assertEsito(box, 2, 'box');
  }
  const pill=box.locator('.clone-pill-after');
  const progress=await pill.locator('.math-content').getAttribute('aria-label');
  assert(progress.includes('6x^{2}-6x')&&progress.includes('=3')&&!progress.includes('6\\cdot x'),'Il risultato della pillola deve essere completo e senza puntino nel monomio');
  assert.equal(await box.getByText('SCORRI LA FORMULA PER LEGGERE TUTTO').count(),0);
  assert.equal(await box.getByRole('button',{name:/Scorri la formula/}).count(),0);
  const dims=await pill.evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth}));
  if(dims.scroll>dims.client){await pill.focus();await pill.press('End');assert((await pill.evaluate(el=>el.scrollLeft))>0,'La formula non scorre con tastiera');}
  await pill.scrollIntoViewIfNeeded();await page.waitForTimeout(300);
  await page.screenshot({path:`${out}/${width}${iframe?'-iframe':''}${ink?'-ink':''}.png`});
  await next.waitFor();
  // Il bordo inferiore di uno screenshot è il limite della schermata, non
  // necessariamente un ritaglio: scorrere al secondo box e misurare canvas,
  // card e documento per accertare che siano effettivamente raggiungibili.
  const nextCanvas=next.locator('.clone-answer-canvas canvas');
  // Lascia concludere lo scroll automatico del passaggio precedente, poi
  // porta la lavagna al centro del proprio pannello scorrevole, come fa uno
  // studente che scorre l'esercizio con il dito.
  await page.waitForTimeout(700);
  await nextCanvas.evaluate(canvas=>canvas.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
  await page.waitForTimeout(150);
  const geometry=await nextCanvas.evaluate(canvas=>{
   const card=canvas.closest('[data-box="2"]'),cr=canvas.getBoundingClientRect(),br=card.getBoundingClientRect();
   const d=canvas.ownerDocument,w=d.defaultView;
   const points=[[.1,.1],[.9,.1],[.5,.5],[.1,.9],[.9,.9]];
   return {canvas:{left:cr.left,right:cr.right,top:cr.top,bottom:cr.bottom},
    card:{left:br.left,right:br.right},width:w.innerWidth,height:w.innerHeight,
    scrollWidth:d.documentElement.scrollWidth,clientWidth:d.documentElement.clientWidth,
    reachable:points.every(([x,y])=>d.elementFromPoint(cr.left+cr.width*x,cr.top+cr.height*y)===canvas)};
  });
  assert(geometry.card.left>=-1&&geometry.card.right<=geometry.width+1,`Box 2 fuori dalla schermata: ${JSON.stringify(geometry)}`);
  assert(geometry.canvas.left>=-1&&geometry.canvas.right<=geometry.width+1&&geometry.canvas.top>=-1&&geometry.canvas.bottom<=geometry.height+1&&geometry.reachable,`Lavagna non completamente visibile o non raggiungibile dopo lo scroll: ${JSON.stringify(geometry)}`);
  assert(geometry.scrollWidth<=geometry.clientWidth+1,`Overflow laterale del documento: ${JSON.stringify(geometry)}`);
  await page.screenshot({path:`${out}/${width}${iframe?'-iframe':''}${ink?'-ink':''}-box2.png`});
  if(!iframe){
   await frame.waitForFunction(key=>{try{return JSON.parse(sessionStorage.getItem(key)).answers.length===1}catch{return false}},key,{timeout:15_000});
   await page.reload({waitUntil:'networkidle'});
   await target.locator('[data-box="2"]').waitFor({timeout:40_000});
   assert.equal(await target.locator('[data-box="1"] .clone-pill-after').count(),1,'Risposta non conservata');
   const state=await frame.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key);
   assert.equal(state.exercise.steps[0].kind,'polynomial');assert.equal(state.answers.length,1);
  }
  assert.deepEqual(errors,[]);console.log(`PASS ${width}px ${iframe?'iframe':'diretto'}, ${ink?(real?'provider vision reale con sessione simulata':'riconoscimento IA simulato'):'digitazione corretta/errata'}: primo termine del prodotto tra polinomi in un box, pillola e ripristino senza anticipazioni.`);
  if(real)console.log('Trascrizione vision del campione sintetico:',realReply);
 }finally{await ctx.close();}
}
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 if(real)await run(browser,{width:390,ink:true});
 else {await run(browser,{width:390});await run(browser,{width:1440});await run(browser,{width:320,iframe:true});await run(browser,{width:390,ink:true});}
}finally{await browser.close()}})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

