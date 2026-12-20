/* Ripristino di una sessione precedente con quattro vecchi box, simulata
 * nel browser isolato. Non usa né modifica sessioni reali o database. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const { assertEsito } = require('./esito-box.cjs');
const {mockIA}=require('./mock-ia.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const key='widget-equazioni-calcoli-v2';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:900,height:900}});await mockIA(context);
 const page=await context.newPage();
 try{
  await page.goto(base,{waitUntil:'networkidle',timeout:60000});
  await page.locator('.equation-widget[data-ready="true"]').waitFor({timeout:60000});
  await page.getByLabel('Cognome',{exact:true}).fill('Fittizio');await page.getByLabel('Nome',{exact:true}).fill('Test');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await page.getByLabel('Notazione da tastiera').fill('(2x+4)*(5x-2)=0');
  await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  await page.locator('[data-box="1"] .clone-answer-actions').waitFor({timeout:60000});
  const before=await page.evaluate(k=>{
   const state=JSON.parse(sessionStorage.getItem(k));
   const raw=[
    ['10x^2','\\left(2x\\right)\\cdot\\left(5x\\right)','((10x^{2})+((2x)\\cdot(-2))+((4)\\cdot(5x))+((4)\\cdot(-2)))=0'],
    ['-4x','\\left(2x\\right)\\cdot\\left(-2\\right)','((10x^{2})+(-4x)+((4)\\cdot(5x))+((4)\\cdot(-2)))=0'],
    ['20x','\\left(4\\right)\\cdot\\left(5x\\right)','((10x^{2})+(-4x)+(20x)+((4)\\cdot(-2)))=0'],
    ['-8','\\left(4\\right)\\cdot\\left(-2\\right)','((10x^{2})+(-4x)+(20x)+(-8))=0'],
   ];
   const old=raw.map(([expected,operation,snapshot],i)=>({title:`Preparazione · prodotto tra polinomi · termine ${i+1} di 4`,prompt:'Moltiplico i due monomi indicati.',kind:'monomial',expected,operationLatex:operation,solvedLeftLatex:operation,progressLatex:expected,equationProgressLatex:snapshot,noSegment:true}));
   state.exercise.steps=[...old,...state.exercise.steps.slice(2)];
   state.exercise.numericPathVersion=2;state.exercise.progressPillVersion=3;
   state.answers=[{value:'10x^2',attempts:1,revealed:false}];state.page=2;
   sessionStorage.setItem(k,JSON.stringify(state));
   return {count:state.exercise.steps.length,first:state.exercise.steps[0],answer:state.answers[0]};
  },key);
  await page.reload({waitUntil:'networkidle',timeout:60000});
  await page.locator('[data-box="2"] .clone-answer-actions').waitFor({timeout:60000});
  await assertEsito(page.locator('[data-box="1"]'), 1, 'box');
  const after=await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),key);
  assert.equal(after.exercise.steps.length,before.count);
  assert.deepEqual(after.exercise.steps[0],before.first);
  assert.deepEqual(after.answers[0],before.answer);
  assert.equal(after.exercise.steps[1].expected,'-4x');
  console.log('PASS sessione numerica precedente: quattro vecchi box e risposta già confermata conservati; nuova suddivisione solo per nuovi esercizi.');
 }finally{await context.close();await browser.close();}
})().catch(error=>{console.error(error.stack||error);process.exitCode=1});

