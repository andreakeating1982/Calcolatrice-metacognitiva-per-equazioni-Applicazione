/* Tre esempi sintetici: preparazione con il servizio IA effettivo, non simulato.
 * Una sola sessione tecnica, nessun nome dello studente inviato al servizio. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const samples=[
 {name:'sistema reale',input:'x^2+y^2=5; x^2-y^2=3',family:/sistema.*reali/i},
 {name:'sistema complesso',input:'x^2=-1; y^2=-4',domain:'complex',family:/sistema.*complessi/i},
 {name:'coefficienti complessi',input:'x^2+i*x=0; y=0',domain:'complex',family:/coefficienti complessi/i},
 {name:'due quadratiche complesse',input:'x^2+i*y^2=1; x^2+y^2=0',domain:'complex',family:/coefficienti complessi/i},
 {name:'radice negativa 99',input:'(x)^(-1/99)=2',family:/indice intero/i},
];
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:1200,height:900}});
 try{
  const page=await ctx.newPage();let signins=0;
  page.on('response',r=>{if(r.url().endsWith('/api/auth/sign-in/anonymous'))signins++;});
  const selected=process.env.TEST_FILTER?samples.filter(s=>s.name.includes(process.env.TEST_FILTER)):samples;
  assert(selected.length,'Nessun esempio corrisponde al filtro');
  for(const sample of selected){
   await page.goto(base,{waitUntil:'networkidle',timeout:45000});
   await page.getByLabel('Cognome',{exact:true}).fill('Esempio');await page.getByLabel('Nome',{exact:true}).fill('Test');
   await page.getByRole('button',{name:'ENTRA',exact:true}).click();
   await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
   await page.getByLabel('Notazione da tastiera').fill(sample.input);
   if(sample.domain==='complex')await page.getByTestId('select-insieme-soluzioni').selectOption('complex');
   const responsePromise=page.waitForResponse(r=>r.url().endsWith('/api/ai/prepara'),{timeout:75000});
   await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
   let response;
   try{response=await responsePromise;}catch(error){console.error('Diagnosi UI:',await page.locator('.clone-input-error,.clone-build-status').allTextContents());throw error;}
   const result=await response.json();
   assert(response.ok(),`${sample.name}: HTTP ${response.status()} ${result.error||''}`);
   assert(Array.isArray(result.tags)&&result.tags.length>0,'Etichette IA mancanti');
   const sent=response.request().postDataJSON();
   assert(!JSON.stringify(sent).includes('Esempio')&&!JSON.stringify(sent).includes('Test'),'Nomi sintetici non devono essere inviati');
   await page.getByRole('heading',{name:sample.input.includes(';')?'IL SISTEMA DA RISOLVERE':"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:20000});
   const state=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')));
   assert.match(state.exercise.family,sample.family);
   assert.equal(result.tags.length,state.exercise.steps.length,'Numero di etichette diverso dai box');
   console.log(`PASS IA reale ${sample.name}: ${state.exercise.steps.length} box, ${result.tags.length} etichette; nessun nome inviato.`);
   await page.evaluate(()=>sessionStorage.removeItem('widget-equazioni-calcoli-v2'));
  }
  assert.equal(signins,1,'Usare una sola sessione tecnica di prova.');
 }finally{await ctx.close();await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});

