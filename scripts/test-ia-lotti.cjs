/* Test UI: un percorso lungo viene revisionato dall'IA a lotti ordinati.
 * Servizi IA e sessione sono simulati; nessun dato personale viene inviato. */
const {chromium} = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const {mockIA} = require('./mock-ia.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
// Sei radici razionali con la regola di Ruffini: 39 box, quindi due lotti da 24 e 15 (oltre i 15 box consigliati: l'app lo segnala).
const equation='x^6-21*x^5+175*x^4-735*x^3+1624*x^2-1764*x+720=0';
const classify=s=>/coefficiente|termini/i.test(s.title)?'coefficiente':s.formula?'formula':/verifica/i.test(s.title)?'verifica':'calcolo';
const coach=(s,tag)=>tag==='coefficiente'&&/coefficiente|termini/i.test(s.title)?'Controllo anche il segno.':tag==='formula'&&s.formula?'Uso la formula come promemoria.':tag==='verifica'&&/verifica/i.test(s.title)?'Controllo con calma.':'';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 await mockIA(ctx);const batches=[];
 await ctx.route('**/api/ai/prepara',async route=>{
  const input=route.request().postDataJSON();
  assert.equal(input.equation.replaceAll('·','*'),equation);
  assert(input.steps.length>0&&input.steps.length<=24);
  assert(input.steps.every(s=>!Object.hasOwn(s,'expected')&&!Object.hasOwn(s,'options')),'Risposte attese inviate alla IA');
  assert(!JSON.stringify(input).includes('Esempio')&&!JSON.stringify(input).includes('Prova'),'Nominativo inviato alla IA');
  const count=batches.length;batches.push(input.steps);
  // Completamento volutamente fuori ordine: Promise.all deve conservare l'ordine dei box.
  await new Promise(resolve=>setTimeout(resolve,(2-count)*120));
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({tags:input.steps.map(classify)})});
 });
 const page=await ctx.newPage();
 try {
  await page.goto(base,{waitUntil:'networkidle',timeout:45000});
  await page.getByLabel('Cognome',{exact:true}).fill('Esempio');
  await page.getByLabel('Nome',{exact:true}).fill('Prova');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await page.getByLabel('Notazione da tastiera').fill(equation);
  await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:40000});
  const built=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')).exercise);
  assert(built.steps.length>24&&built.steps.length<=48,`Percorso non adatto a due lotti: ${built.steps.length}`);
  assert(await page.getByTestId('avviso-oltre-15-box').isVisible(),'Oltre i 15 box l\u2019utente va avvisato all\u2019inizio');
  assert.equal(batches.length,Math.ceil(built.steps.length/24));
  assert.equal(batches.reduce((n,b)=>n+b.length,0),built.steps.length);
  for(const step of built.steps)assert.equal(step.coach,coach(step,classify(step)),`Suggerimento fuori ordine nel box ${step.title}`);
  console.log(`PASS: ${built.steps.length} box, ${batches.length} lotti IA simulati, limite 24, ordine preservato e nessuna risposta o nome inviato.`);
 } finally {await ctx.close();await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

