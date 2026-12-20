/* Percorso sintetico completo dentro la cornice, senza toccare dati reali. */
const {chromium} = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const {mockIA} = require('./mock-ia.cjs');
const {capturePrintedPdf} = require('./cattura-pdf-test.cjs');
const framePage=process.env.TEST_CORNICE_URL||'http://localhost:8877/due-cornici-equazioni-clone.html';

(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try {for(const width of [1440,390]) {
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390});
  await mockIA(context);
  const page=await context.newPage();
  try {
   await page.goto(framePage,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>[...document.querySelectorAll('.lf-stato-testo')].length===2 && [...document.querySelectorAll('.lf-stato-testo')].every(e=>e.textContent.includes('App online')),null,{timeout:45000});
   const frames=page.frames().filter(f=>f.url().startsWith('http://localhost:3000/'));
   assert.equal(frames.length,2);
   const a=frames[0],b=frames[1];
   await a.getByLabel('Cognome',{exact:true}).fill('Rossi');
   await a.getByLabel('Nome',{exact:true}).fill('Prova');
   await a.getByLabel('Classe',{exact:true}).fill('3A');
   await a.getByRole('button',{name:'ENTRA',exact:true}).click();
   await a.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
   await a.getByLabel('Notazione da tastiera').fill('2*x+3=7');
   await a.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
   await a.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:30000});
   const stored=await a.evaluate(()=>{const key=`widget-equazioni-calcoli-v2:cornice`;return JSON.parse(sessionStorage.getItem(key));});
   assert(stored.exercise?.steps?.length>0);
   for(let i=0;i<stored.exercise.steps.length;i++){
     const step=stored.exercise.steps[i], box=a.locator(`[data-box="${i+1}"]`);
     await box.waitFor({timeout:20000});
     if(step.kind==='choice'){
       await box.getByRole('button',{name:step.expected,exact:true}).click();
       await box.getByRole('button',{name:'VERIFICA',exact:true}).click();
     } else {
       await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
       const input=box.getByRole('textbox',{name:'Digita il valore da tastiera'});
       await input.fill(step.expected); await input.press('Enter');
     }
     await box.locator('.clone-correct-answer').waitFor({timeout:15000});
   }
   await a.getByRole('button',{name:'CONTINUA',exact:true}).click();
   await a.getByRole('heading',{name:'HAI TERMINATO!'}).waitFor({timeout:20000});
   const pdf=await capturePrintedPdf(page,`/home/user/widget-equazioni-check/cornice-pdf-${width}.pdf`,a);
   assert(pdf.header.includes('Rossi Prova') && pdf.header.includes('Classe 3A'));
   assert.equal(await b.getByLabel('Cognome',{exact:true}).inputValue(),'','La stampa altera la seconda cornice');
   await a.getByRole('heading',{name:'HAI TERMINATO!'}).waitFor();
   console.log(`PASS PDF da cornice a ${width}px: stampa nella nuova scheda, font locali, ${stored.exercise.steps.length} box e cornice indipendente.`);
  } finally {await context.close();}
 }} finally {await browser.close();}
})().catch(error=>{console.error(error.stack||error);process.exitCode=1});

