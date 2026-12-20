/* Stampa reale del PDF di un esercizio con prodotto tra polinomi (monomio × polinomio nel primo box), dalla UI mobile.
 * Dati sintetici, IA simulata, nessuna scrittura nel database condiviso.
 * Dopo il primo box verificato in UI, completa i restanti con sessionStorage
 * sintetico: questo prova la stampa senza fingere la digitazione umana. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const {mockIA}=require('./mock-ia.cjs');
const {capturePrintedPdf}=require('./cattura-pdf-test.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/pdf-monomi-18nov';fs.mkdirSync(out,{recursive:true});
const key='widget-equazioni-calcoli-v2';
/* Regola dell'app (equationPdf.ts, preparePrintLayout): il numero di pagina compare SOLO quando il quaderno occupa più pagine.
 * Un quaderno di una pagina non deve avere numeri; con più pagine il numero deve stare al centro del margine e separato dalle formule. */
function checkPageNumbers(output,pages){
 const bbox=cp.execFileSync('pdftotext',['-bbox',output,'-'],{encoding:'utf8'});
 const sheets=[...bbox.matchAll(/<page width="([\d.]+)" height="([\d.]+)">([\s\S]*?)<\/page>/g)];
 assert.equal(sheets.length,pages);
 for(const [i,sheet] of sheets.entries()){
  const width=Number(sheet[1]),height=Number(sheet[2]);
  const words=[...sheet[3].matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)]
   .map(v=>({x:(+v[1]+ +v[3])/2,y:+v[2],bottom:+v[4],text:v[5].replace(/&#\d+;/g,'').trim()}))
   .filter(v=>v.text&&v.text!=='\u200b');
  const footers=words.filter(w=>w.text===String(i+1)&&Math.abs(w.x-width/2)<12&&w.y>height-65).sort((a,b)=>b.y-a.y);
  if(pages===1){assert.equal(footers.length,0,'Un quaderno di una sola pagina non deve avere il numero di pagina');continue;}
  assert(footers.length,`Numero pagina ${i+1} non individuato nel margine`);
  const footer=footers[0],remaining=words.filter(w=>w!==footer);
  const bottom=Math.max(...remaining.map(w=>w.bottom));
  assert(footer.y-bottom>=7,`Pagina ${i+1}: numero e formula troppo vicini (${(footer.y-bottom).toFixed(2)} pt)`);
 }
}
const scenarios=[
 {name:'prodotto',equation:'(3*x+1)*(2*x-2)=3',firstAnswer:'6x^2-6x',firstKind:'polynomial',pillIncludes:'6x^{2}-6x',pages:1},
 {name:'lungo',equation:'|x^6-5*x^4+4*x^2|=|x^6-13*x^4+36*x^2|',pages:2},
];
async function run(browser,sc){
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await mockIA(ctx);const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 try{
  await page.goto(base,{waitUntil:'networkidle',timeout:45_000});
  await page.getByLabel('Cognome',{exact:true}).fill('Fittizio');
  await page.getByLabel('Nome',{exact:true}).fill('Test');
  await page.getByRole('button',{name:'ENTRA',exact:true}).click();
  await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  await page.getByLabel('Notazione da tastiera').fill(sc.equation);
  await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:45_000});
  const built=await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)).exercise,key);
  const answer=sc.firstAnswer||built.steps[0].expected;
  const box=page.locator('[data-box="1"]');
  await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
  const input=box.getByLabel('Digita il valore da tastiera');await input.fill(answer);await input.press('Enter');
  await box.locator('.clone-pill-after').waitFor();
  const firstPill=await box.locator('.clone-pill-after annotation').textContent();
  if(sc.pillIncludes)assert(firstPill.includes(sc.pillIncludes)&&!firstPill.includes('6\\cdot x'),'La pillola deve mostrare il polinomio aggiornato senza puntino');
  await page.waitForFunction(k=>{try{return JSON.parse(sessionStorage.getItem(k)).answers.length===1}catch{return false}},key);
  const summary=await page.evaluate(k=>{
   const state=JSON.parse(sessionStorage.getItem(k)),first=state.answers[0];
   state.answers=state.exercise.steps.map((s,i)=>i===0?first:{value:s.expected,attempts:1,revealed:false});
   sessionStorage.setItem(k,JSON.stringify(state));
   return {steps:state.exercise.steps.length,firstKind:state.exercise.steps[0].kind};
  },key);
  if(sc.firstKind)assert.equal(summary.firstKind,sc.firstKind);assert(summary.steps>1);
  await page.reload({waitUntil:'networkidle',timeout:45_000});
  await page.locator('.clone-final').waitFor({timeout:45_000});
  const pills=await page.locator('.clone-pill-after annotation[encoding="application/x-tex"]').allTextContents();
  assert.equal(pills.length,summary.steps,'Le risposte della sessione sintetica non sono state ripristinate');
  assert.equal(pills[0],firstPill,'La prima pillola è cambiata al ripristino');
  assert.equal(await page.locator('.clone-pill-after .katex-error').count(),0);
  await page.getByRole('button',{name:'CONTINUA',exact:true}).click();
  await page.getByRole('heading',{name:'HAI TERMINATO!'}).waitFor();
  const output=`${out}/esercizio-${sc.name}-mobile.pdf`;
  await capturePrintedPdf(page,output,page,pills);
  const text=cp.execFileSync('pdftotext',['-layout',output,'-'],{encoding:'utf8'});
  assert(!/VERIFICA/.test(text),'Nessuna verifica finale nel quaderno (regola BES)');assert.match(text,/RISULTATO FINALE/);assert(!/BOX 1|RISPOSTA:/i.test(text));
  const info=cp.execFileSync('pdfinfo',[output],{encoding:'utf8'});
  const pages=Number((info.match(/Pages:\s+(\d+)/)||[])[1]);assert.equal(pages,sc.pages,`Pagine del quaderno: ${pages}, attese ${sc.pages}\n${info}`);
  checkPageNumbers(output,pages);
  assert.deepEqual(errors,[]);
  console.log(`PASS 390px ${sc.name}: PDF realmente stampato, ${summary.steps} pillole identiche e centrate, ${pages} ${pages===1?'pagina senza numero':'pagine con numeri separati dalle formule'}, nessuna verifica e risultato finale; sessione e IA simulate.`);
 }finally{await ctx.close();}
}
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{for(const sc of scenarios)await run(browser,sc);}finally{await browser.close();}
})().catch(error=>{console.error(error.stack||error);process.exitCode=1});
