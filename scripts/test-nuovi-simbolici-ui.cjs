/* Forme simboliche e non guidabili + sistema lineare a 3 incognite; dati fittizi e IA simulata.
 *
 * L'app guida SOLO con calcoli numerici successivi (nessuna scelta multipla, nessuna verifica finale). Per questo:
 *  1) i parametri letterali, i sistemi con infinite soluzioni o non guidabili sono rifiutati con una spiegazione chiara per lo studente
 *     (nessun box, nessuna soluzione inventata, nessun gergo tecnico, nessuna frazione di pagina scorrevole);
 *  2) il sistema lineare a 3 incognite si completa per intero nell'interfaccia: box numerici, risultato finale scorribile da
 *     tastiera, PDF con RISULTATO FINALE e senza alcuna verifica. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const {mockIA}=require('./mock-ia.cjs');
const {capturePrintedPdf}=require('./cattura-pdf-test.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/parametriche-sistemi';fs.mkdirSync(out,{recursive:true});

const PARAMETRI=/parametri letterali servono passaggi simbolici/i;
const SISTEMA=/tutti i passaggi con soli calcoli numerici/i;
const INFINITE=/infinite soluzioni/i;
const rejected=[
 {name:'parametrica-quadratica',input:'a*x^2+b*x+c=0',message:PARAMETRI},
 {name:'parametrica-complessa',input:'a*x^2+b*x+c=0',domain:'complex',message:PARAMETRI},
 {name:'parametrica-biquadratica',input:'a*x^4+b*x^2+c=0',message:PARAMETRI},
 {name:'parametrica-fratta',input:'(x^2-1)/(x-a)=0',message:PARAMETRI},
 {name:'parametrica-prodotto',input:'(a*x+b)*(x-c)*(x-1)=0',message:PARAMETRI},
 {name:'parametrica-prodotto-complesso',input:'(a*x^2+b)*(x-c)*(x+1)=0',domain:'complex',message:PARAMETRI},
 {name:'parametrica-prodotto-fratta',input:'((a*x+b)*(x-c)*(x-1))/(x-c)=0',message:PARAMETRI},
 {name:'lineare-parametri',input:'a*x+b*y=1; x-y=2',message:PARAMETRI},
 {name:'coniche-parametri',input:'a*y^2+x^2=1; b*y^2+x*y=2',message:PARAMETRI},
 // 17/12/2026: «1/(x-1)+y=2; y=x» NON è più rifiutato (si risolve per sostituzione: vedi test-nuovi-percorsi-ui e test-sistemi-delegati);
 // resta rifiutata la forma fratta con infinite soluzioni, che con soli calcoli numerici non si può guidare.
 {name:'sistema-fratto-infinite',input:'1/(x+1)+1/(y-2)=0; x+y=1',message:INFINITE},
 {name:'triangolare',input:'x^3+x+1=0; y=x',message:SISTEMA},
];
const built={name:'lineare-tre-incognite',input:'x+y+z=3; x-y=1; z=0',family:/lineare.*3 incognite/i};

/** Scorrimento da tastiera di un risultato lungo: nessun pulsante, il bordo finale non resta tagliato. */
async function keyboardScroll(math,label){
 const sizes=await math.evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth}));
 if(sizes.scroll<=sizes.client+1)return false;
 assert.equal(await math.getAttribute('tabindex'),'0',`${label}: risultato lungo non raggiungibile da tastiera`);
 assert.equal(await math.getAttribute('role'),'region',`${label}: manca il ruolo region`);
 await math.focus();await math.press('ArrowRight');
 assert((await math.evaluate(el=>el.scrollLeft))>0,`${label}: la freccia destra non scorre`);
 await math.press('End');
 const edge=await math.evaluate(el=>({left:el.scrollLeft,maximum:el.scrollWidth-el.clientWidth,visibleRight:el.getBoundingClientRect().right,contentRight:el.querySelector('.math-content').getBoundingClientRect().right}));
 assert(edge.left>=edge.maximum-1,`${label}: End non raggiunge la fine ${JSON.stringify(edge)}`);
 assert(edge.contentRight<=edge.visibleRight+1,`${label}: bordo finale tagliato ${JSON.stringify(edge)}`);
 await math.press('Home');
 assert.equal(await math.evaluate(el=>el.scrollLeft),0,`${label}: Home non torna all'inizio`);
 return true;
}

async function enter(page,sample){
 await page.goto(base,{waitUntil:'networkidle',timeout:45000});
 await page.getByLabel('Cognome',{exact:true}).fill('Esempio');await page.getByLabel('Nome',{exact:true}).fill('Test');
 await page.getByRole('button',{name:'ENTRA',exact:true}).click();
 await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
 const field=page.getByLabel('Notazione da tastiera');await field.fill(sample.input);
 assert.equal(await page.locator('.clone-math-preview .katex-error').count(),0,`${sample.name}: anteprima errata`);
 if(sample.input.includes(';'))assert((await page.locator('.clone-math-preview annotation').first().textContent()).includes('\\begin{cases}'),`${sample.name}: il sistema deve avere la graffa`);
 if(sample.domain==='complex')await page.getByTestId('select-insieme-soluzioni').selectOption('complex');
}

(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const widths=process.env.TEST_WIDTHS?process.env.TEST_WIDTHS.split(',').map(Number):[1440,390];
 const selectedRejected=process.env.TEST_FILTER?rejected.filter(s=>s.name===process.env.TEST_FILTER):rejected;
 const runBuilt=!process.env.TEST_FILTER||process.env.TEST_FILTER===built.name;
 assert(selectedRejected.length||runBuilt,'Filtro non valido');
 try{
  for(const width of widths){
   // 1) forme rifiutate con spiegazione
   for(const sample of selectedRejected){
    const ctx=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
    await mockIA(ctx);const page=await ctx.newPage(),errors=[];page.on('pageerror',err=>errors.push(String(err)));
    try{
     await enter(page,sample);
     await page.screenshot({path:`${out}/input-${sample.name}-${width}.png`});
     await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
     const alert=page.getByRole('alert');await alert.waitFor({timeout:30000});
     const text=await alert.innerText();
     assert.match(text,sample.message,`${sample.name}: spiegazione del rifiuto non chiara (${text})`);
     assert.doesNotMatch(text,/verifich|scelt[ae] multipl|undefined|\[object/i,`${sample.name}: gergo tecnico nel messaggio (${text})`);
     assert.equal(await page.locator('[data-box]').count(),0,`${sample.name}: nessun box deve comparire`);
     assert.equal(await page.getByRole('heading',{name:/(L'EQUAZIONE|IL SISTEMA) DA RISOLVERE/}).count(),0,`${sample.name}: nessun esercizio costruito`);
     assert.equal(await page.getByText('IL MOTORE PREPARA I PASSAGGI…').count(),0,`${sample.name}: il messaggio di attesa deve scomparire`);
     const overflow=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
     assert(overflow.scroll<=overflow.width+1,`${sample.name}: overflow ${JSON.stringify(overflow)}`);assert.deepEqual(errors,[]);
     await page.screenshot({path:`${out}/rifiuto-${sample.name}-${width}.png`});
     console.log(`PASS ${width}px ${sample.name}: rifiutato con spiegazione chiara, nessun box.`);
    }finally{await ctx.close();}
   }
   // 2) sistema lineare a 3 incognite completo
   if(!runBuilt)continue;
   const sample=built;
   const ctx=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
   await mockIA(ctx);const page=await ctx.newPage(),errors=[];page.on('pageerror',err=>errors.push(String(err)));
   try{
    await enter(page,sample);
    await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
    await page.getByRole('heading',{name:'IL SISTEMA DA RISOLVERE'}).waitFor({timeout:45000});
    assert((await page.locator('.clone-original-equation .math-content').getAttribute('aria-label')).includes('Terza equazione:'),'Manca la terza equazione per lo screen reader');
    const exercise=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')).exercise);
    assert.match(exercise.family,sample.family);assert(exercise.solutionRows?.length>=3,'Mancano le righe del risultato');
    assert.equal(await page.locator('[data-box]').count(),1,'Solo il primo box all\'inizio');assert.equal(await page.locator('.clone-final').count(),0,'Il risultato non va anticipato');
    for(let i=0;i<exercise.steps.length;i++){
     const step=exercise.steps[i],box=page.locator(`[data-box="${i+1}"]`);await box.waitFor({timeout:30000});
     assert.notEqual(step.kind,'choice',`box ${i+1}: nessuna scelta multipla, ogni box è un calcolo`);
     assert.equal(await box.getByRole('button',{name:'VERIFICA',exact:true}).count(),0,`box ${i+1}: nessuna verifica`);
     assert.equal(await box.locator('.katex-error').count(),0,`box ${i+1}: LaTeX errato`);
     assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(),0,'Non anticipare il risultato');
     await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click({timeout:25000});
     const value=box.getByRole('textbox',{name:'Digita il valore da tastiera'});await value.fill(step.expected);await value.press('Enter');
     try{await box.locator('.clone-correct-answer').waitFor({timeout:25000});}
     catch(error){console.error('DIAGNOSI',sample.name,width,i+1,JSON.stringify(step),await box.innerText());throw error;}
     assert.equal(await box.locator('[data-testid="pillola-equazione-calcolo"]').count(),1,`box ${i+1}: una sola pillola`);
     assert.equal(await box.locator('.katex-error').count(),0);
    }
    const lines=page.locator('.clone-final-line'),count=await lines.count();assert.equal(count,exercise.solutionRows.length);
    let scrolled=0;
    for(let i=0;i<count;i++)if(await keyboardScroll(lines.nth(i).getByTestId('risultato-scorribile'),`${sample.name} riga ${i+1}`))scrolled++;
    await lines.first().scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/finale-${sample.name}-${width}.png`});
    assert.equal(await page.locator('.clone-final .katex-error').count(),0);
    await page.getByRole('button',{name:'CONTINUA',exact:true}).click();
    await page.getByRole('heading',{name:'HAI TERMINATO!'}).waitFor();
    const pdf=`${out}/${sample.name}-${width}.pdf`;await capturePrintedPdf(page,pdf);
    const text=cp.execFileSync('pdftotext',['-layout',pdf,'-'],{encoding:'utf8'});
    assert.match(text,/RISULTATO FINALE/);assert.doesNotMatch(text,/VERIFICA/i,'Nessuna verifica finale nel PDF');
    const info=cp.execFileSync('pdfinfo',[pdf],{encoding:'utf8'}),pages=+(info.match(/Pages:\s+(\d+)/)||[])[1];assert(pages>=1&&pages<10,info);
    const overflow=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert(overflow.scroll<=overflow.width+1,JSON.stringify(overflow));assert.deepEqual(errors,[]);
    console.log(`PASS ${width}px ${sample.name}: ${exercise.steps.length} box numerici, ${count} righe finali (${scrolled} da scorrere), PDF ${pages} pagine senza verifica; IA simulata.`);
   }finally{await ctx.close();}
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error.stack||error);process.exitCode=1});
