/* Verifica limitata e sintetica del servizio IA vero; nessun dato studente reale.
 * Il test crea una sola sessione tecnica come una normale visita all'app e
 * non cancella o modifica nessun dato dal database. Non simula voce reale. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const examples=[
 {name:'parametri',input:'a*x+b=0',family:/parametri|lettere/i},
 {name:'complessi',input:'x^2+2*x+5=0',domain:'complex',family:/compless/i},
 {name:'composizione',input:'sqrt(log2(x))=2',family:/composizione/i},
];
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:1200,height:900}});
 try{
  const page=await ctx.newPage();let signins=0;
  page.on('response',r=>{if(r.url().endsWith('/api/auth/sign-in/anonymous'))signins++;});
  for(const example of examples){
   await page.goto(base,{waitUntil:'networkidle',timeout:45000});
   await page.getByLabel('Cognome',{exact:true}).fill('Esempio');
   await page.getByLabel('Nome',{exact:true}).fill('Test');
   await page.getByRole('button',{name:'ENTRA',exact:true}).click();
   await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
   await page.getByLabel('Notazione da tastiera').fill(example.input);
   if(example.domain==='complex')await page.getByTestId('select-insieme-soluzioni').selectOption('complex');
   const responsePromise=page.waitForResponse(r=>r.url().endsWith('/api/ai/prepara'),{timeout:75000});
   await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
   const response=await responsePromise;
   const result=await response.json();
   assert(response.ok(),`IA reale ${example.name}: HTTP ${response.status()}, ${result.error||'nessun messaggio'}`);
   assert(Array.isArray(result.tags)&&result.tags.length>0,'Il servizio IA deve restituire etichette');
   const sent=response.request().postDataJSON();
   assert(!JSON.stringify(sent).includes('Esempio')&&!JSON.stringify(sent).includes('Test'),'Non inviare il nome fittizio all’IA');
   await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:15000});
   const state=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-percorso-v2')));
   assert.match(state.exercise.family,example.family);
   await page.locator('[data-box="1"]').waitFor();
   console.log(`PASS IA reale ${example.name}: costruzione e ${state.exercise.steps.length} box, ${result.tags.length} etichette.`);
   // Cancello solo lo stato sintetico della scheda di test, non dati nel DB.
   await page.evaluate(()=>sessionStorage.removeItem('widget-equazioni-percorso-v2'));
  }
  assert.equal(signins,1,'I tre esempi devono riusare la sola sessione tecnica di prova');
  console.log('PASS: una sessione tecnica, nessun nome inviato e nessuna simulazione del servizio IA.');
 }finally{await ctx.close();await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});

