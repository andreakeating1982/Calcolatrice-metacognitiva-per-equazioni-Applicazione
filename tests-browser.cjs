/* Percorso completo nell'app attuale, a desktop e a telefono (IA simulata, dati fittizi, nessuna scrittura nel database).
 *
 * Sostituisce il vecchio collaudo del primo prototipo («CREA IL PERCORSO», «VERIFICA», «0 / 5 completati»), che guidava
 * un'interfaccia non più esistente. Controlla, con l'app vera, le stesse intenzioni:
 *  - equazione lineare: totale dei box in terza pagina, risposta errata con indicazione, soluzione volontaria e reversibile;
 *  - equazione di secondo grado: formula del delta e formula risolutiva nei box, calcolo numerico dopo calcolo;
 *  - equazione biquadratica: percorso lungo fino a HAI TERMINATO! e PDF con RISULTATO FINALE e senza verifica;
 *  - forma non supportata: rifiuto con spiegazione chiara e nessun box. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const {mockIA}=require('./scripts/mock-ia.cjs');
const {capturePrintedPdf}=require('./scripts/cattura-pdf-test.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out=process.env.TEST_OUTPUT||'/home/user/widget-equazioni-check/percorso-completo';fs.mkdirSync(out,{recursive:true});
const WRONG=/non torna ancora/i;

async function enter(page,input){
 await page.goto(base,{waitUntil:'networkidle',timeout:45000});
 await page.getByLabel('Cognome',{exact:true}).fill('Prova');
 await page.getByLabel('Nome',{exact:true}).fill('Studente');
 await page.getByRole('button',{name:'ENTRA',exact:true}).click();
 await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
 await page.getByLabel('Notazione da tastiera').fill(input);
 await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
}
async function exercise(page){
 await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:45000});
 return page.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')).exercise);
}
async function type(box,value){
 const input=box.getByRole('textbox',{name:'Digita il valore da tastiera'});
 // dopo il primo tentativo il campo resta aperto: il pulsante serve solo la prima volta
 if(!(await input.isVisible()))await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click({timeout:25000});
 await input.fill(value);await input.press('Enter');
}
async function solveAll(page,ex,{wrongFirst=false}={}){
 for(let i=0;i<ex.steps.length;i++){
  const step=ex.steps[i],box=page.locator(`[data-box="${i+1}"]`);await box.waitFor({timeout:30000});
  assert.notEqual(step.kind,'choice',`box ${i+1}: nessuna scelta multipla, ogni box è un calcolo`);
  assert.equal(await box.getByRole('button',{name:'VERIFICA',exact:true}).count(),0,`box ${i+1}: nessuna verifica`);
  assert.equal(await box.locator('.katex-error').count(),0,`box ${i+1}: formula non leggibile`);
  assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(),0,`box ${i+1}: pillola anticipata`);
  if(i===0&&wrongFirst){
   // risposta errata: indicazione gentile, nessun avanzamento e nessuna pillola
   await type(box,'999');
   await box.getByRole('status').filter({hasText:WRONG}).waitFor({timeout:15000});
   assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(),0,'Pillola dopo una risposta errata');
   assert.equal(await page.locator(`[data-box="${i+2}"]`).count(),0,'Il box successivo non deve comparire dopo un errore');
   // la soluzione è volontaria e reversibile
   await box.getByRole('button',{name:'MOSTRA SOLUZIONE'}).click();
   assert(await box.getByRole('region',{name:'Soluzione e notazione da tastiera'}).isVisible(),'La soluzione non compare');
   await box.getByRole('button',{name:'NASCONDI SOLUZIONE'}).click();
   assert.equal(await box.getByRole('region',{name:'Soluzione e notazione da tastiera'}).count(),0,'La soluzione deve poter essere nascosta');
  }
  await type(box,step.expected);
  try{await box.locator('.clone-correct-answer').waitFor({timeout:25000});}
  catch(e){console.error('DIAGNOSI box',i+1,JSON.stringify(step),await box.innerText());throw e;}
  assert.equal(await box.locator('[data-testid="pillola-equazione-calcolo"]').count(),1,`box ${i+1}: una sola pillola`);
 }
}
async function finish(page,name,width,pdfName){
 await page.getByRole('button',{name:'CONTINUA',exact:true}).click();
 await page.getByRole('heading',{name:'HAI TERMINATO!'}).waitFor();
 if(!pdfName)return;
 const pdf=`${out}/${pdfName}-${width}.pdf`;await capturePrintedPdf(page,pdf);
 const text=cp.execFileSync('pdftotext',['-layout',pdf,'-'],{encoding:'utf8'});
 assert.match(text,/RISULTATO FINALE/,`${name}: manca il risultato finale nel PDF`);
 assert.doesNotMatch(text,/VERIFICA/i,`${name}: nessuna verifica finale nel PDF`);
}

(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const errors=[];
 try{for(const width of [1440,390]){
  const context=async()=>{const c=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});await mockIA(c);return c;};
  // 1) lineare: totale box, errore, soluzione reversibile
  {
   const c=await context(),page=await c.newPage();page.on('pageerror',e=>errors.push(`${width}: ${e}`));
   try{
    await enter(page,'2*x+1=5');const ex=await exercise(page);
    assert.equal(ex.steps.length,2,`lineare: ${ex.steps.length} box`);
    assert.match(await page.getByTestId('totale-box-ia').innerText(),new RegExp(`IN ${ex.steps.length} BOX IN TOTALE`,'i'),'Il totale dei box non è mostrato in terza pagina');
    await solveAll(page,ex,{wrongFirst:true});await finish(page,'lineare',width);
    await page.screenshot({path:`${out}/lineare-${width}.png`});
   }finally{await c.close();}
  }
  // 2) secondo grado: formula del delta e formula risolutiva
  {
   const c=await context(),page=await c.newPage();page.on('pageerror',e=>errors.push(`${width}: ${e}`));
   try{
    await enter(page,'x^2-5*x+6=0');const ex=await exercise(page);
    assert(ex.steps.some(s=>s.formula?.includes('\\Delta=b^2-4ac')),'manca la formula del delta');
    assert(ex.steps.some(s=>s.formula?.includes('\\frac{-b\\pm\\sqrt{\\Delta}}{2a}')),'manca la formula risolutiva');
    assert(ex.steps.length<=15,`secondo grado: ${ex.steps.length} box, oltre i 15 consigliati`);
    await solveAll(page,ex);await finish(page,'secondo-grado',width);
   }finally{await c.close();}
  }
  // 3) biquadratica: percorso lungo e PDF
  {
   const c=await context(),page=await c.newPage();page.on('pageerror',e=>errors.push(`${width}: ${e}`));
   try{
    await enter(page,'x^4-5*x^2+4=0');const ex=await exercise(page);
    assert(ex.steps.length>=5,`biquadratica: ${ex.steps.length} box`);
    await solveAll(page,ex);await finish(page,'biquadratica',width,'biquadratica');
    const overflow=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
    assert(overflow.s<=overflow.w+1,`Overflow ${JSON.stringify(overflow)}`);
   }finally{await c.close();}
  }
  // 4) forma non supportata: rifiuto esplicito, nessun box
  {
   const c=await context(),page=await c.newPage();page.on('pageerror',e=>errors.push(`${width}: ${e}`));
   try{
    await enter(page,'tan(x)=2');
    const alert=page.getByRole('alert');await alert.waitFor({timeout:30000});
    assert.match(await alert.innerText(),/soli calcoli numerici/i,'Spiegazione del rifiuto non chiara');
    assert.equal(await page.locator('[data-box]').count(),0,'Nessun box per una forma non supportata');
   }finally{await c.close();}
  }
  console.log(`PASS ${width}px: lineare (totale box, errore, soluzione reversibile), secondo grado (delta e formula risolutiva), biquadratica (PDF senza verifica) e forma non supportata rifiutata con spiegazione.`);
 }}finally{await browser.close();}
 if(errors.length){console.error(errors);process.exit(1)}
})().catch(e=>{console.error(e.stack||e);process.exit(1)});
