/* IA reale, pochi esempi sintetici. Nessun nome inviato e nessun reset DB. */
const {chromium}=require('/usr/lib/node_modules/playwright'),assert=require('node:assert/strict');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const samples=[
 {name:'quadratica parametrica',input:'a*x^2+b*x+c=0',family:/parametrica/i},
 {name:'lineare tre incognite',input:'x+y+z=3; x-y=1; z=0',family:/lineare.*3 incognite/i},
 {name:'coniche con parametri',input:'a*y^2+x^2=1; b*y^2+x*y=2',family:/quadratico.*parametri/i},
 {name:'triangolare',input:'x^3+x+1=0; y=x',family:/triangolare/i},
 {name:'prodotto parametrico',input:'(a*x+b)*(x-c)*(x-1)=0',family:/parametrica fattorizzata/i},
];
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']}),context=await browser.newContext({viewport:{width:1200,height:900}});
 try{
  const page=await context.newPage();let sessions=0;page.on('response',r=>{if(r.url().endsWith('/api/auth/sign-in/anonymous'))sessions++;});
  const selected=process.env.TEST_FILTER?samples.filter(s=>s.name===process.env.TEST_FILTER):samples;
  assert(selected.length,'Filtro non valido');
  for(const sample of selected){
   await page.goto(base,{waitUntil:'networkidle',timeout:45000});
   await page.getByLabel('Cognome',{exact:true}).fill('Esempio');await page.getByLabel('Nome',{exact:true}).fill('Test');
   await page.getByRole('button',{name:'ENTRA',exact:true}).click();
   await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
   await page.getByLabel('Notazione da tastiera').fill(sample.input);
   const responsePromise=page.waitForResponse(r=>r.url().endsWith('/api/ai/prepara'),{timeout:90000});
   await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
   const response=await responsePromise,json=await response.json();
   assert(response.ok(),`${sample.name}: HTTP ${response.status()} ${json.error||''}`);
   assert(Array.isArray(json.tags)&&json.tags.length>0,'Mancano etichette IA');
   const sent=response.request().postDataJSON();assert(!JSON.stringify(sent).includes('Esempio')&&!JSON.stringify(sent).includes('Test'),'Nome inviato per errore');
   await page.getByRole('heading',{name:sample.input.includes(';')?'IL SISTEMA DA RISOLVERE':"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:15000});
   const exercise=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')).exercise);
   assert.match(exercise.family,sample.family);await page.locator('[data-box="1"]').waitFor();
   console.log(`PASS IA reale ${sample.name}: ${exercise.steps.length} box e ${json.tags.length} etichette; nessun nome inviato.`);
   await page.evaluate(()=>sessionStorage.removeItem('widget-equazioni-calcoli-v2'));
  }
  assert.equal(sessions,1,'I casi devono riusare un’unica sessione tecnica');
 }finally{await context.close();await browser.close();}
})().catch(error=>{console.error(error.stack||error);process.exitCode=1});

