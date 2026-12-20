/* Percorsi reali nel browser, con IA simulata e soli dati sintetici.
 *
 * Ampliamento dei campi numerici: l'equazione di secondo grado nei numeri complessi e la composizione di funzioni reali sono
 * guidate per intero con soli calcoli numerici (nessuna scelta multipla, nessuna verifica finale); le equazioni con lettere
 * da discutere (parametri, due incognite in una sola equazione) sono rifiutate con una spiegazione chiara e senza alcun box. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {mockIA}=require('./mock-ia.cjs');
const {capturePrintedPdf}=require('./cattura-pdf-test.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/ampliamento';fs.mkdirSync(out,{recursive:true});
const examples=[
 {name:'complessi',input:'x^2+2*x+5=0',domain:'complex',family:/compless/i},
 {name:'composizione',input:'sqrt(abs(x-1))=2',family:/composizione/i},
];
const PARAMETRI=/parametri letterali servono passaggi simbolici/i;
const rejected=[
 {name:'parametri',input:'a*x+b=0',message:PARAMETRI},
 {name:'due-incognite',input:'x+y=3',message:PARAMETRI},
];
const WRONG=/non torna ancora|non riesco/i;

async function enter(page,sample,width){
 await page.goto(base,{waitUntil:'networkidle',timeout:45000});
 await page.getByLabel('Cognome',{exact:true}).fill('Rossi');
 await page.getByLabel('Nome',{exact:true}).fill('Test');
 await page.getByLabel('Classe',{exact:true}).fill('3A');
 await page.getByRole('button',{name:'ENTRA',exact:true}).click();
 await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
 const field=page.getByLabel('Notazione da tastiera');await field.fill(sample.input);
 if(sample.domain==='complex'){
  await page.getByTestId('select-insieme-soluzioni').selectOption('complex');
  assert((await page.getByTestId('select-insieme-soluzioni').inputValue())==='complex');
  await page.locator('[data-testid="sezione-insieme-soluzioni"]').scrollIntoViewIfNeeded();
  await page.screenshot({path:`${out}/selettore-${width}.png`});
 }else assert((await page.getByTestId('select-insieme-soluzioni').inputValue())==='real');
}

(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const selected=process.env.TEST_FILTER?examples.filter(sample=>sample.name===process.env.TEST_FILTER):examples;
 const selectedRejected=process.env.TEST_FILTER?rejected.filter(sample=>sample.name===process.env.TEST_FILTER):rejected;
 const widths=process.env.TEST_WIDTHS?process.env.TEST_WIDTHS.split(',').map(Number):[1440,390];
 assert(selected.length||selectedRejected.length,'Nessun esempio corrisponde al filtro');
 try{for(const width of widths){
  for(const sample of selected){
   const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
   await mockIA(context);const page=await context.newPage(),errors=[];
   page.on('pageerror',error=>errors.push(String(error)));
   try{
    await enter(page,sample,width);
    await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
    await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:40000});
    const state=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')));
    const exercise=state.exercise;assert.match(exercise.family,sample.family);
    assert.equal(await page.locator('.clone-solution').count(),0,'Non anticipare una soluzione');
    let wrongComplexTested=false;
    for(let i=0;i<exercise.steps.length;i++){
     const step=exercise.steps[i],box=page.locator(`[data-box="${i+1}"]`);await box.waitFor({timeout:30000});
     assert.notEqual(step.kind,'choice',`${sample.name} box ${i+1}: nessuna scelta multipla, ogni box è un calcolo`);
     assert.equal(await box.getByRole('button',{name:'VERIFICA',exact:true}).count(),0,`${sample.name} box ${i+1}: nessuna verifica`);
     assert.equal(await box.locator('.katex-error').count(),0,`${sample.name} box ${i+1}`);
     assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(),0,'Pillola anticipata');
     await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click({timeout:25000});
     const input=box.getByRole('textbox',{name:'Digita il valore da tastiera'});
     if(step.kind==='complex'&&!wrongComplexTested){
      assert(await box.getByText('Per l’unità immaginaria usa la lettera i. Esempio: 1+2*i.').count(),'Manca la guida per la lettera i');
      await input.fill('0');await input.press('Enter');
      assert(await box.getByRole('status').filter({hasText:WRONG}).isVisible(),'Una risposta complessa errata non dà indicazioni');
      assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(),0,'La pillola non compare dopo una risposta errata');
      await input.fill(step.expected);
      assert.equal(await box.getByRole('status').filter({hasText:WRONG}).count(),0,'La correzione deve cancellare subito l’indicazione');
      wrongComplexTested=true;
     }else await input.fill(step.expected);
     await input.press('Enter');
     try{await box.locator('.clone-correct-answer').waitFor({timeout:25000});}
     catch(e){console.error('DIAGNOSI',sample.name,width,i+1,JSON.stringify(step),await box.innerText());throw e;}
     assert.equal(await box.locator('[data-testid="pillola-equazione-calcolo"]').count(),1,`${sample.name} box ${i+1}: una sola pillola`);
     assert.equal(await box.locator('.katex-error').count(),0,`${sample.name} box ${i+1} dopo la risposta`);
    }
    if(sample.domain==='complex')assert(wrongComplexTested,'Manca il test della risposta complessa');
    await page.locator('.clone-final').scrollIntoViewIfNeeded();
    await page.screenshot({path:`${out}/${sample.name}-${width}.png`});
    assert.equal(await page.locator('.clone-final .katex-error').count(),0,'Risultato finale non leggibile');
    await page.getByRole('button',{name:'CONTINUA',exact:true}).click();
    await page.getByRole('heading',{name:'HAI TERMINATO!'}).waitFor();
    await capturePrintedPdf(page,`${out}/${sample.name}-${width}.pdf`);
    const overflow=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
    assert(overflow.s<=overflow.w+1,`Overflow ${JSON.stringify(overflow)}`);assert.deepEqual(errors,[]);
    console.log(`PASS UI ${width}px ${sample.name}: ${exercise.steps.length} box numerici, risultato e PDF; IA simulata.`);
   }finally{await context.close();}
  }
  for(const sample of selectedRejected){
   const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
   await mockIA(context);const page=await context.newPage(),errors=[];
   page.on('pageerror',error=>errors.push(String(error)));
   try{
    await enter(page,sample,width);
    await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
    const alert=page.getByRole('alert');await alert.waitFor({timeout:30000});
    const text=await alert.innerText();
    assert.match(text,sample.message,`${sample.name}: spiegazione non chiara (${text})`);
    assert.equal(await page.locator('[data-box]').count(),0,`${sample.name}: nessun box deve comparire`);
    assert.equal(await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).count(),0,`${sample.name}: nessun esercizio costruito`);
    const overflow=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
    assert(overflow.s<=overflow.w+1,`Overflow ${JSON.stringify(overflow)}`);assert.deepEqual(errors,[]);
    console.log(`PASS UI ${width}px ${sample.name}: rifiutato con spiegazione chiara, nessun box.`);
   }finally{await context.close();}
  }
 }}finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});
