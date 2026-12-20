/* Caricamento lento: i campi sono subito editabili e il ripristino non
 * deve cancellare dati fittizi digitati prima dell'avvio di React. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{for(const scenario of ['nuova','sessione-salvata','storage-bloccato']){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try{
   if(scenario==='sessione-salvata')await context.addInitScript(()=>sessionStorage.setItem('widget-equazioni-calcoli-v2',JSON.stringify({page:1,student:{nome:'Vecchio',cognome:'Vecchio',classe:'1A',data:'02/01/2026'},notation:'x=1',domain:'real'})));
   if(scenario==='storage-bloccato')await context.addInitScript(()=>{Storage.prototype.getItem=function(){throw new Error('Storage bloccato per prova')};Storage.prototype.setItem=function(){throw new Error('Storage bloccato per prova')};});
   await context.route('**/@id/virtual:tanstack-start-dev-client-entry',async route=>{await new Promise(resolve=>setTimeout(resolve,3000));await route.continue();});
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(base,{waitUntil:'commit'});
   const app=page.locator('.equation-widget');await app.waitFor({timeout:10000});
   assert.equal(await app.getAttribute('data-ready'),'false');
   for(const label of ['Cognome','Nome','Data','Classe'])assert(await page.getByLabel(label,{exact:true}).isEnabled(),`${scenario}: ${label} non modificabile`);
   assert(await page.getByText(/Preparazione della sessione in corso/).isVisible());
   await page.getByLabel('Cognome',{exact:true}).fill('Rossi');
   await page.getByLabel('Nome',{exact:true}).fill('Test');
   await page.getByLabel('Classe',{exact:true}).fill('3A');
   assert.equal(await page.getByLabel('Cognome',{exact:true}).inputValue(),'Rossi');
   assert(await page.getByRole('button',{name:'ENTRA',exact:true}).isDisabled(),'Non iniziare prima del ripristino');
   await page.locator('.equation-widget[data-ready=true]').waitFor({timeout:30000});
   assert.equal(await page.getByLabel('Cognome',{exact:true}).inputValue(),'Rossi',`${scenario}: cognome perso`);
   assert.equal(await page.getByLabel('Nome',{exact:true}).inputValue(),'Test',`${scenario}: nome perso`);
   assert.equal(await page.getByLabel('Classe',{exact:true}).inputValue(),'3A',`${scenario}: classe persa`);
   if(scenario==='sessione-salvata')assert.equal(await page.getByLabel('Data',{exact:true}).inputValue(),'02/01/2026','I dati salvati non modificati si conservano');
   assert.equal(await page.getByText(/Preparazione della sessione in corso/).count(),0);
   await page.getByRole('button',{name:'ENTRA',exact:true}).click();
   await page.getByRole('heading',{name:"SCRIVI QUI L'EQUAZIONE"}).waitFor({timeout:30000});
   if(scenario!=='storage-bloccato')assert.equal((await page.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')))).student.cognome,'Rossi');
   assert.deepEqual(errors,[]);
   console.log(`PASS ${scenario}: campi subito editabili e dati conservati dopo caricamento lento.`);
  }finally{await context.close();}
 }}finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

