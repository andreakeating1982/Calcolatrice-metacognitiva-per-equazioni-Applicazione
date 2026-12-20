/* Richiesta 15/11: verifiche desktop/mobile con dati fittizi e IA simulata. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const {mockIA}=require('./mock-ia.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const out='/home/user/widget-equazioni-check/revisione-leggibilita';fs.mkdirSync(out,{recursive:true});
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{for(const width of [320,390,1440]){
  const context=await browser.newContext({viewport:{width,height:width<500?844:900},isMobile:width<500,hasTouch:width<500,acceptDownloads:true});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  try{
   await mockIA(context);await page.goto(base,{waitUntil:'networkidle',timeout:45000});
   if(width===320){for(let i=0;i<6;i++)await page.getByRole('button',{name:'Aumenta la dimensione del testo'}).click();}
   const reference=await page.locator('.clone-privacy summary').evaluate(e=>({size:getComputedStyle(e).fontSize,color:getComputedStyle(e).color,weight:getComputedStyle(e).fontWeight,line:getComputedStyle(e).lineHeight,decoration:getComputedStyle(e).textDecorationLine}));
   await page.getByLabel('Cognome',{exact:true}).fill('Esempio');await page.getByLabel('Nome',{exact:true}).fill('Test');
   await page.getByRole('button',{name:'ENTRA',exact:true}).click();
   const scope=page.getByRole('link',{name:'Scarica il PDF: tipologie supportate e limiti'});
   await scope.scrollIntoViewIfNeeded();
   const appearance=await scope.evaluate(e=>{const s=getComputedStyle(e),text=getComputedStyle(e.lastElementChild),r=e.getBoundingClientRect();return {size:s.fontSize,color:s.color,weight:s.fontWeight,line:s.lineHeight,decoration:text.textDecorationLine,border:s.borderTopWidth,background:s.backgroundColor,height:r.height,width:r.width,marker:e.firstElementChild.textContent,overflow:e.scrollWidth>e.clientWidth+1}});
   assert.equal(appearance.size,reference.size,`${width} dimensione link`);
   assert.equal(appearance.color,reference.color,`${width} colore link`);
   assert.equal(appearance.weight,reference.weight,`${width} peso link`);
   assert(appearance.decoration.includes('underline')&&reference.decoration.includes('underline'));
   assert.equal(appearance.border,'0px');assert.equal(appearance.background,'rgba(0, 0, 0, 0)');
   assert(appearance.height>=44&&!appearance.overflow&&appearance.marker==='▸',JSON.stringify(appearance));
   const rows=await scope.evaluate(link=>{
    const node=link.lastElementChild.firstChild, range=document.createRange(), lines=[];
    for(let i=0;i<node.length;i++){if(node.textContent[i]===' ')continue;range.setStart(node,i);range.setEnd(node,i+1);const r=range.getBoundingClientRect();let row=lines.find(x=>Math.abs(x.top-r.top)<1);if(!row){row={top:r.top,bottom:r.bottom};lines.push(row);}else row.bottom=Math.max(row.bottom,r.bottom);}
    return lines.sort((a,b)=>a.top-b.top);
   });
   for(let i=1;i<rows.length;i++)assert(rows[i].top>=rows[i-1].bottom-1,`${width}: righe del link sovrapposte ${JSON.stringify(rows)}`);
   assert.equal(await page.locator('details.clone-scope').count(),0);
   await page.screenshot({path:`${out}/link-${width}.png`});
   const downloadPromise=page.waitForEvent('download');await scope.click();const download=await downloadPromise;
   const target=`${out}/tipologie-${width}.pdf`;await download.saveAs(target);
   assert.equal(hash(target),hash('/home/user/widget-metacognitivo-equazioni/public/tipologie-supportate-e-limiti.pdf'),'Download diverso dal PDF originale');
   await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
   await page.getByLabel('Notazione da tastiera').fill('x+2y=0;x-y=-1');
   await page.getByRole('button',{name:"CONFERMA ESERCIZIO"}).click();
   await page.getByRole('heading',{name:'IL SISTEMA DA RISOLVERE'}).waitFor({timeout:40000});
   const steps=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')).exercise.steps);
   // 18/12/2026: il sistema si risolve per SOSTITUZIONE e senza frazioni annidate: il vecchio passaggio 2y−2/3=0 non esiste più.
   // Formula di riferimento = il primo box che contiene una frazione nell'operazione; i box che la precedono vengono risolti e controllati uno per uno.
   const targetIndex=steps.findIndex(step=>/\\frac/.test(String(step.operationLatex)));
   assert(targetIndex>=1,'Nel percorso del sistema manca un box con una frazione preceduto da almeno un box risolto');
   for(let i=0;i<targetIndex;i++){
    const step=steps[i],box=page.locator(`[data-box="${i+1}"]`);await box.waitFor({timeout:30000});
    if(step.kind==='choice'){
      await box.getByRole('button',{name:step.expected,exact:true}).click();
      await box.getByRole('button',{name:'VERIFICA',exact:true}).click();
    }else{
      await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click();
      await box.getByLabel('Digita il valore da tastiera').fill(step.expected);
      await box.getByRole('button',{name:'OK',exact:true}).click();
    }
    await box.locator('.clone-correct-answer').waitFor({timeout:20000});
    const size=await box.evaluate(box=>{
      const prompt=box.querySelector('.clone-step-prompt'),green=box.querySelector('.clone-correct-line'),result=box.querySelector('.clone-answer-result');
      const s=e=>getComputedStyle(e).fontSize;
      const math=green.querySelector('.katex-html'),pill=box.querySelector('.clone-pill-after');
      return {black:s(prompt),green:s(green),result:result?s(result):null,width:green.clientWidth,scroll:green.scrollWidth,mathTop:math?.getBoundingClientRect().top??null,mathBottom:math?.getBoundingClientRect().bottom??null,pillTop:pill.getBoundingClientRect().top,pillBottom:pill.getBoundingClientRect().bottom};
    });
    assert.equal(size.green,size.black,`${width} box ${i+1}: testo verde e nero ${JSON.stringify(size)}`);
    assert.equal(size.result,null,`${width} box ${i+1}: dopo la risposta corretta non deve comparire nessuna scritta sui tentativi`);
    assert(size.scroll<=size.width+1,`${width} box ${i+1}: testo verde esce dai margini ${JSON.stringify(size)}`);
    // 18/12/2026: la pillola sta SOPRA la riga verde (non sotto): il controllo vale per qualunque ordine, le due aree non si devono sovrapporre.
    assert(size.mathBottom===null||size.mathBottom<=size.pillTop+1||size.pillBottom<=size.mathTop+1,`${width} box ${i+1}: la formula verde si sovrappone alla pillola ${JSON.stringify(size)}`);
    if(i===0){await box.locator('.clone-step-prompt').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/box1-prompt-${width}.png`});await box.locator('.clone-correct-line').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/box1-${width}.png`});}
   }
   const targetBox=page.locator(`[data-box="${targetIndex+1}"]`);await targetBox.waitFor({timeout:30000});
   assert.equal(await targetBox.locator('[data-testid="operazione-box"] .math-content').getAttribute('aria-label'),String(steps[targetIndex].operationLatex));
   await targetBox.locator('[data-testid="operazione-box"]').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/box-formula-${width}.png`});
   await page.getByRole('button',{name:'Cambia la modalità di lettura'}).click();
   const contrast=await page.evaluate(()=>({on:document.documentElement.classList.contains('lf-hc'),prompt:getComputedStyle(document.querySelector('[data-box="1"] .clone-step-prompt')).fontSize,green:getComputedStyle(document.querySelector('[data-box="1"] .clone-correct-line')).fontSize}));
   assert(contrast.on&&contrast.prompt===contrast.green,'Dimensione in alto contrasto');
   assert.deepEqual(errors,[]);
   console.log(`PASS ${width}px${width===320?' font 160%':''}: link stile privacy e download, testo nero/verde uguale, formula di riferimento, contrasto; IA simulata.`);
  }finally{await context.close();}
 }}finally{await browser.close();}
})().catch(error=>{console.error(error.stack||error);process.exitCode=1});

