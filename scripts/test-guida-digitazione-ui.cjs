/* Download del PDF di digitazione dai due punti dell'app, desktop/mobile,
 * anche in iframe. Dati fittizi; il percorso didattico non usa IA reale. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const {mockIA}=require('./mock-ia.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/revisione-guida';fs.mkdirSync(out,{recursive:true});
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{for(const width of [390,1440])for(const embedded of [false,true]){
  const ctx=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500,acceptDownloads:true});
  await mockIA(ctx);const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  try{
   if(embedded){
    await ctx.route('**/__test-frame__',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="it"><title>Collaudo iframe</title><iframe title="App di prova" src="${base}?cornice=prova-guida" style="width:100%;height:850px;border:0" allow="microphone"></iframe></html>`}));
    await page.goto(new URL('__test-frame__',base).href,{waitUntil:'domcontentloaded'});
   }else await page.goto(base,{waitUntil:'networkidle'});
   const view=embedded?page.frameLocator('iframe'):page;
   await view.getByLabel('Cognome',{exact:true}).fill('Test');await view.getByLabel('Nome',{exact:true}).fill('Esempio');
   await view.getByRole('button',{name:'ENTRA',exact:true}).click();
   await view.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
   const field=view.getByLabel('Notazione da tastiera');
   assert.equal(await field.getAttribute('aria-describedby'),'guida-notazione-pannello');
   assert.equal(await view.locator('#esempi-sistemi-radici').count(),0,'Le istruzioni della foto non devono ricomparire');
   const panelText=await view.locator('#pannello-audio').innerText();
   for(const text of ['Per un sistema, separa','Per un prodotto:','Per una radice nei REALI:'])assert(!panelText.includes(text),`Testo superfluo ancora visibile: ${text}`);
   await field.pressSequentially('x+2*y=0;x-y=-1',{delay:1});
   assert((await field.inputValue()).includes(';'));
   assert((await view.locator('.clone-math-preview .katex-mathml annotation').textContent()).includes('\\begin{cases}'));
   async function check(link,label){
     const [download]=await Promise.all([page.waitForEvent('download',{timeout:15000}),link.click()]);
     const target=`${out}/${width}-${embedded?'iframe':'diretto'}-${label}.pdf`;await download.saveAs(target);
     assert.equal(hash(target),hash('/home/user/widget-metacognitivo-equazioni/public/guida-notazioni-matematiche.pdf'),`${label}: PDF diverso`);
   }
   await check(view.locator('.math-box .clone-keyboard-guide'),'pannello');
   await view.getByRole('button',{name:/AGGIUNGI COME PEZZO/}).click();
   await view.getByRole('button',{name:'Correggi con la tastiera il pezzo 1'}).click();
   assert((await view.getByLabel('Correggi con la tastiera il pezzo 1').inputValue()).includes(';'));
   await check(view.locator('.clone-piece-row-editing .clone-keyboard-guide'),'correzione');
   assert.deepEqual(errors,[]);
   console.log(`PASS ${width}px ${embedded?'iframe':'diretto'}: punto e virgola e download esatto della guida dal pannello e dalla correzione.`);
  }finally{await ctx.close();}
 }}finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

