/* Percorsi completi reali nell'UI: servizio IA simulato, dati sintetici.
 *
 * Sistemi e radici di indice intero: i casi che il percorso con soli calcoli numerici sa guidare vengono completati per intero
 * (box numerici, risultato finale scorribile da tastiera, PDF); i sistemi complessi o con coefficienti non reali, che non si
 * possono ancora guidare con soli calcoli numerici, sono rifiutati con una spiegazione chiara e senza alcun box. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {mockIA}=require('./mock-ia.cjs');
const {capturePrintedPdf}=require('./cattura-pdf-test.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/sistemi-radici';fs.mkdirSync(out,{recursive:true});
const samples=[
 {name:'sistema-reale',input:'x^2+y^2=5; x^2-y^2=3',family:/Sistema.*reali/i,answerCount:4},
 {name:'sistema-simbolico',input:'x*y=0; x=0',family:/Sistema.*reali/i,answerCount:0},
 {name:'radice-99',input:'(x)^(1/99)=2',family:/indice intero/i,answerCount:1},
 {name:'radice-negativa-99',input:'(x)^(-1/99)=2',family:/indice intero/i,answerCount:1},
];
const SISTEMA=/tutti i passaggi con soli calcoli numerici/i;
const rejected=[
 {name:'sistema-complesso',input:'x^2=-1; y^2=-4',domain:'complex',message:SISTEMA},
 {name:'coefficienti-complessi',input:'x^2+i*x=0; y=0',domain:'complex',message:SISTEMA},
 {name:'coefficienti-simbolici',input:'x^2+i*x+i=0; y=0',domain:'complex',message:SISTEMA},
 {name:'due-quadratiche-complesse',input:'x^2+i*y^2=1; x^2+y^2=0',domain:'complex',message:SISTEMA},
];

/** Scorrimento da tastiera di un risultato lungo: nessun pulsante, il bordo finale non resta tagliato. */
async function keyboardScroll(math,label,page){
 const size=await math.evaluate(el=>({visible:el.clientWidth,total:el.scrollWidth}));
 if(size.total<=size.visible+1)return false;
 assert.equal(await math.getAttribute('tabindex'),'0',`${label}: risultato lungo non raggiungibile da tastiera`);
 assert.equal(await math.getAttribute('role'),'region',`${label}: manca il ruolo region`);
 assert.equal(await page.getByText('SCORRI LA FORMULA PER LEGGERE TUTTO',{exact:true}).count(),0,`${label}: l'avviso visibile deve essere assente`);
 assert.equal(await page.getByRole('button',{name:/Scorri la formula/}).count(),0,`${label}: nessun pulsante aggiuntivo`);
 await math.focus();await page.keyboard.press('ArrowRight');await page.waitForTimeout(100);
 assert((await math.evaluate(el=>el.scrollLeft))>0,`${label}: lo scorrimento da tastiera non funziona`);
 await math.press('End');
 const edge=await math.evaluate(el=>({left:el.scrollLeft,maximum:el.scrollWidth-el.clientWidth,visibleRight:el.getBoundingClientRect().right,contentRight:el.querySelector('.math-content').getBoundingClientRect().right}));
 assert(edge.left>=edge.maximum-1,`${label}: la parte finale non è raggiungibile ${JSON.stringify(edge)}`);
 assert(edge.contentRight<=edge.visibleRight+1,`${label}: il bordo destro rimane tagliato ${JSON.stringify(edge)}`);
 await math.press('Home');
 assert.equal(await math.evaluate(el=>el.scrollLeft),0,`${label}: Home non torna all'inizio`);
 return true;
}

async function enter(page,sample,width){
 await page.goto(base,{waitUntil:'networkidle',timeout:45000});
 await page.getByLabel('Cognome',{exact:true}).fill('Esempio');
 await page.getByLabel('Nome',{exact:true}).fill('Test');
 await page.getByLabel('Classe',{exact:true}).fill('3A');
 await page.getByRole('button',{name:'ENTRA',exact:true}).click();
 await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
 const field=page.getByLabel('Notazione da tastiera');
 assert.equal(await field.getAttribute('aria-describedby'),'guida-notazione-pannello');
 assert.equal(await page.locator('#guida-notazione-pannello').getAttribute('href'),'/guida-notazioni-matematiche.pdf');
 assert.equal(await page.locator('#esempi-sistemi-radici').count(),0);
 // Per la radice −99 verifico anche la conversione mentre si digita, non solo tramite incolla/fill.
 if(sample.name==='radice-negativa-99')await field.pressSequentially(sample.input,{delay:0});
 else await field.fill(sample.input);
 assert.equal(await page.locator('.clone-math-preview .katex-error').count(),0,'Formula iniziale errata');
 if(sample.input.includes(';'))assert((await page.locator('.clone-math-preview .katex-mathml annotation').textContent()).includes('\\begin{cases}'),'Il sistema non è mostrato con la graffa');
 await page.locator('#guida-notazione-pannello').scrollIntoViewIfNeeded();
 await page.screenshot({path:`${out}/input-${sample.name}-${width}.png`});
 if(sample.domain==='complex')await page.getByTestId('select-insieme-soluzioni').selectOption('complex');
}

(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const widths=process.env.TEST_WIDTHS?process.env.TEST_WIDTHS.split(',').map(Number):[1440,390];
 const selected=process.env.TEST_FILTER?samples.filter(s=>s.name===process.env.TEST_FILTER):samples;
 const selectedRejected=process.env.TEST_FILTER?rejected.filter(s=>s.name===process.env.TEST_FILTER):rejected;
 assert(selected.length||selectedRejected.length,'Filtro test non valido.');
 try{for(const width of widths){
  // 1) sistemi e radici guidati per intero
  for(const sample of selected){
   const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
   await mockIA(context);const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   try{
    await enter(page,sample,width);
    await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
    const title=sample.input.includes(';')?'IL SISTEMA DA RISOLVERE':"L'EQUAZIONE DA RISOLVERE";
    await page.getByRole('heading',{name:title}).waitFor({timeout:40000});
    const state=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')));
    const exercise=state.exercise;assert.match(exercise.family,sample.family);
    assert.equal(exercise.answers.length,sample.answerCount,JSON.stringify(exercise.answers));
    assert.equal(await page.locator('[data-box]').count(),1,'Mostrare soltanto il primo box all’inizio.');
    assert.equal(await page.locator('.clone-final').count(),0,'Il risultato non va anticipato.');
    assert.equal(await page.locator('.clone-solution').count(),0,'La soluzione non va anticipata.');
    for(let i=0;i<exercise.steps.length;i++){
     const step=exercise.steps[i],box=page.locator(`[data-box="${i+1}"]`);await box.waitFor({timeout:30000});
     assert.notEqual(step.kind,'choice',`${sample.name} box ${i+1}: nessuna scelta multipla, ogni box è un calcolo`);
     assert.equal(await box.getByRole('button',{name:'VERIFICA',exact:true}).count(),0,`${sample.name} box ${i+1}: nessuna verifica`);
     assert.equal(await box.locator('.katex-error').count(),0,`formula ${sample.name} box ${i+1}`);
     assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(),0,'Pillola anticipata');
     if(i===0&&sample.name==='sistema-reale'){
      // la soluzione è volontaria e reversibile
      await box.getByRole('button',{name:'MOSTRA SOLUZIONE'}).click();
      assert(await box.locator('.clone-solution').isVisible());await box.getByRole('button',{name:'NASCONDI SOLUZIONE'}).click();
      assert.equal(await box.locator('.clone-solution').count(),0,'La soluzione deve poter essere nascosta.');
     }
     await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click({timeout:25000});
     const input=box.getByRole('textbox',{name:'Digita il valore da tastiera'});await input.fill(step.expected);await input.press('Enter');
     try{await box.locator('.clone-correct-answer').waitFor({timeout:25000});}
     catch(e){console.error('DIAGNOSI',sample.name,width,i+1,JSON.stringify(step),await box.innerText());throw e;}
     assert.equal(await box.locator('[data-testid="pillola-equazione-calcolo"]').count(),1,`${sample.name} box ${i+1}: una sola pillola`);
     assert.equal(await box.locator('.katex-error').count(),0,`formula ${sample.name} box ${i+1}`);
    }
    await page.locator('.clone-final').scrollIntoViewIfNeeded();
    const formulas=page.getByTestId('risultato-scorribile');let scrolled=0;
    for(let k=0;k<await formulas.count();k++)if(await keyboardScroll(formulas.nth(k),`${sample.name} risultato ${k+1}`,page))scrolled++;
    await page.screenshot({path:`${out}/finale-${sample.name}-${width}.png`});
    assert.equal(await page.locator('.clone-final .katex-error').count(),0,'Risultato finale non leggibile');
    await page.getByRole('button',{name:'CONTINUA',exact:true}).click();
    await page.getByRole('heading',{name:'HAI TERMINATO!'}).waitFor();
    await capturePrintedPdf(page,`${out}/${sample.name}-${width}.pdf`);
    const overflow=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
    assert(overflow.s<=overflow.w+1,`Overflow ${JSON.stringify(overflow)}`);assert.deepEqual(errors,[]);
    console.log(`PASS UI ${width}px ${sample.name}: ${exercise.steps.length} box, ${sample.answerCount} coppie/valori, ${scrolled} risultati da scorrere, PDF; IA simulata.`);
   }finally{await context.close();}
  }
  // 2) sistemi che il percorso con soli calcoli numerici non sa ancora guidare: rifiuto con spiegazione, nessun box
  for(const sample of selectedRejected){
   const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
   await mockIA(context);const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   try{
    await enter(page,sample,width);
    await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
    const alert=page.getByRole('alert');await alert.waitFor({timeout:30000});
    const text=await alert.innerText();
    assert.match(text,sample.message,`${sample.name}: spiegazione non chiara (${text})`);
    assert.doesNotMatch(text,/verifich|scelt[ae] multipl/i,`${sample.name}: gergo tecnico nel messaggio (${text})`);
    assert.equal(await page.locator('[data-box]').count(),0,`${sample.name}: nessun box deve comparire`);
    assert.equal(await page.getByRole('heading',{name:'IL SISTEMA DA RISOLVERE'}).count(),0,`${sample.name}: nessun sistema costruito`);
    const overflow=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
    assert(overflow.s<=overflow.w+1,`Overflow ${JSON.stringify(overflow)}`);assert.deepEqual(errors,[]);
    console.log(`PASS UI ${width}px ${sample.name}: rifiutato con spiegazione chiara, nessun box.`);
   }finally{await context.close();}
  }
 }}finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});
