/* Collaudo mirato della pillola blu con dati sintetici e IA simulata.
 * Non scrive nel database: tutte le sessioni rimangono nel browser di prova.
 * Eseguire con il dev server su localhost: TEST_URL=... node scripts/test-pillole-ui.cjs
 */
const { chromium } = require('/usr/lib/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { mockIA } = require('./mock-ia.cjs');
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const out = process.env.PILL_UI_OUTPUT || '/home/user/widget-equazioni-check/pillole-ui';
const key = 'widget-equazioni-calcoli-v2';
fs.mkdirSync(out,{recursive:true});
const waitAnswers = async (frame,sessionKey,count) => frame.waitForFunction(({sessionKey,count})=>{
 try { return JSON.parse(sessionStorage.getItem(sessionKey)).answers.length === count; } catch { return false; }
},{sessionKey,count},{timeout:20000});

async function scenario(browser,options) {
 // mustScroll: lo scenario deve contenere almeno una pillola più larga dello schermo, per provare lo scorrimento da tastiera.
 // Le equazioni con frazioni non servono più allo scopo: dopo la moltiplicazione per il denominatore comune le pillole sono corte.
 const {name,width,equation,numberOfBoxes,iframe=false,scale=1,mustScroll=false}=options;
 const context=await browser.newContext({viewport:{width,height:844},hasTouch:width<600,isMobile:width<600});
 await mockIA(context);
 await context.addInitScript(scale=>{localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:scale,lineHeight:1.65,ruler:false,mode:'normale'}));},scale);
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 try {
  let target=page,frame=page;
  let sessionKey=key;
  if(iframe) {
   sessionKey=`${key}:cornice`;
   const url=new URL('/?cornice=pillole-test',base).href;
   await page.setContent(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe title="Cornice di prova" src="${url}" style="width:100%;height:844px;border:0"></iframe></body></html>`);
   target=page.frameLocator('iframe');frame=await page.locator('iframe').elementHandle().then(h=>h.contentFrame());
  } else await page.goto(base,{waitUntil:'domcontentloaded'});
  await target.locator('.equation-widget[data-ready="true"]').waitFor({timeout:45000});
  await target.getByLabel('Cognome',{exact:true}).fill('Fittizio');
  await target.getByLabel('Nome',{exact:true}).fill('Prova');
  await target.getByRole('button',{name:'ENTRA',exact:true}).click();
  await target.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click({timeout:30000});
  await target.getByLabel('Notazione da tastiera').fill(equation);
  await target.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click({timeout:30000});
  await target.locator('[data-box="1"]').waitFor({timeout:45000});
  await waitAnswers(frame,sessionKey,0);
  const initial=await frame.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),sessionKey);
  const steps=initial.exercise.steps;
  assert(steps.length>=numberOfBoxes,`${name}: percorso troppo corto (${steps.length} box)`);
  let sawScrollable=false;
  let previous='';
  for(let i=0;i<numberOfBoxes;i++){
   const box=target.locator(`[data-box="${i+1}"]`),next=target.locator(`[data-box="${i+2}"]`);
   await box.locator(`[data-testid="risposta-box-${i+1}"]`).waitFor({timeout:30000});
   assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(),0,`${name} #${i+1}: pillola prima della risposta`);
   assert.equal(await next.count(),0,`${name} #${i+1}: box successivo anticipato`);
   await box.getByRole('button',{name:'✎ DIGITA IL VALORE'}).click({timeout:30000});
   const input=box.getByLabel('Digita il valore da tastiera');
   if(i===0&&name==='mobile-frazioni') {
    await input.fill('12345');await input.press('Enter');
    await box.getByRole('status').filter({hasText:/non torna ancora/i}).waitFor({timeout:15000});
    assert.equal(await box.locator('[data-testid="pillola-passaggio-da-copiare"]').count(),0,'Pillola dopo risposta errata');
   }
   await input.fill(steps[i].expected);await input.press('Enter');
   const pill=box.locator('[data-testid="pillola-passaggio-da-copiare"]');
   await pill.waitFor({timeout:20000});
   const latex=await pill.locator('.math-content').getAttribute('aria-label');
   assert(latex&&latex.includes('='),`${name} #${i+1}: manca l'equazione`);
   // UNA sola pillola bianca per box: è la regione scorrevole e accessibile; il passaggio da copiare sta dentro di essa
   const outer=box.locator('[data-testid="pillola-equazione-calcolo"]');
   assert.equal(await outer.count(),1,`${name} #${i+1}: deve esserci una sola pillola`);
   assert.equal(await outer.getAttribute('role'),'region');
   assert.equal(await outer.getAttribute('tabindex'),'0');
   assert.match(await outer.getAttribute('aria-label'),new RegExp(`box ${i+1}`, 'i'));
   assert.match(await outer.getAttribute('aria-label'),/passaggio da copiare/i,`${name} #${i+1}: l'etichetta deve dire che contiene il passaggio da copiare`);
   assert(await outer.locator('[data-testid="pillola-passaggio-da-copiare"]').count()===1,`${name} #${i+1}: il passaggio da copiare deve stare nella stessa pillola`);
   // Nessuna anticipazione: la pillola del box i non coincide con le righe dei box successivi.
   for(let j=i+1;j<steps.length;j++){
    const future=steps[j].equationProgressLatex||steps[j].progressLatex;
    if(future&&future!==(steps[i].equationProgressLatex||steps[i].progressLatex)) assert(!latex.endsWith(future),`${name} #${i+1}: la pillola anticipa il box ${j+1}`);
   }
   // 19/12/2026: in un sistema la pillola bianca riporta SEMPRE entrambe le equazioni (graffa con almeno 2 righe), anche se il conto riguarda una sola.
   if(equation.includes(';')){
    const blocks=[...latex.matchAll(/\\begin\{cases\}([\s\S]*?)\\end\{cases\}/g)].map(m=>m[1].replace(/\\begin\{(alignedat|aligned|array)\}(?:\{[^}]*\})?[\s\S]*?\\end\{\1\}/g,'N').split('\\\\').filter(r=>r.trim()).length);
    assert(blocks.length>=1&&blocks.every(n=>n>=2),`${name} #${i+1}: ogni graffa del sistema deve riportare entrambe le equazioni (righe per graffa: ${blocks.join(',')||'nessuna graffa'})`);
   }
   if(name==='mobile-frazioni'){
    // l'equazione resta completa dopo ogni risposta: il secondo membro non scompare e non è calcolato in anticipo
    if(i===0) assert(latex.includes('x^{2}')&&latex.includes('\\frac{5x-5}{4}')&&latex.includes('='),'Box 1: manca l’equazione completa');
    if(i===1) assert(latex.includes('(\\frac{5}{4})x')&&latex.includes('x^{2}'),'Box 2: la divisione del secondo membro non è nella riga');
    if(i===2) assert(latex.endsWith('=0'),'Box 3: la forma normale deve finire con =0');
    if(steps[i].title==='Calcolo il delta') assert(latex.startsWith('\\Delta=')&&!latex.includes('x^{2}'),'La forma normale si ripete sopra il delta');
    if(/^Calcolo x[₁₂]/.test(steps[i].title)) assert(latex.startsWith('x_{')&&!latex.includes('x^{2}'),'La forma normale si ripete sopra la formula risolutiva');
   }
   if(name==='mobile-radicale'&&i===0) assert(latex.includes('\\sqrt{x^{2}+x+(x+1)}=2'),'Il conto non è dentro il radicando');
   if(name==='mobile-radicale'&&i===1) assert(latex.includes('\\sqrt{x^{2}+2x+1}=2'),'Il radicando successivo non è aggiornato');
   if(i<=2||(name==='mobile-frazioni'&&['Calcolo il delta','Calcolo x₁'].includes(steps[i].title))){
    await pill.scrollIntoViewIfNeeded();
    await page.waitForTimeout(350); // termina lo scroll automatico verso il box successivo
    await pill.screenshot({path:`${out}/${name}-box-${i+1}-pillola.png`});
    if(i===0)await page.screenshot({path:`${out}/${name}-box-${i+1}-schermo.png`});
   }
   {
    // il contenitore scorrevole è la pillola esterna (overflow:auto, frecce della tastiera)
    const metrics=await outer.evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth,left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right}));
    assert(metrics.right<=width+1&&metrics.left>=-1,`${name} #${i+1}: la pillola esce dallo schermo`);
    assert.equal(await box.locator('.clone-pill-scroll-controls,.clone-scroll-buttons').count(),0,'Le frecce aggiuntive devono essere assenti');
    assert.equal(await box.getByText('SCORRI LA FORMULA PER LEGGERE TUTTO').count(),0,'L’avviso visibile deve essere assente');
    assert.equal(await box.getByRole('button',{name:/Scorri la formula/}).count(),0,'Nessun pulsante aggiuntivo nella pillola');
    if(metrics.scroll>metrics.client&&!sawScrollable){
     // formula lunga: scorre da tastiera, senza pulsanti, e torna all'inizio
     sawScrollable=true;
     await outer.focus();await outer.press('ArrowRight');
     assert(await outer.evaluate(el=>el.scrollLeft)>0,'La formula non scorre con la tastiera');
     await outer.press('End');
     assert(await outer.evaluate(el=>el.scrollWidth-el.clientWidth-el.scrollLeft)<=2,'La tastiera non raggiunge la fine della formula');
     await outer.press('Home');
     assert.equal(await outer.evaluate(el=>el.scrollLeft),0,'Home non torna all’inizio');
    }
   }
   previous=latex;
   if(name==='mobile-frazioni'&&i===1){
    await waitAnswers(frame,sessionKey,2);
    const pillBefore=await target.locator('[data-box="2"] .clone-pill-after .math-content').getAttribute('aria-label');
    const oldAnswers=await frame.evaluate(key=>{
     const saved=JSON.parse(sessionStorage.getItem(key));
     delete saved.exercise.progressPillVersion;
     saved.exercise.steps.forEach(s=>{delete s.equationProgressLatex;delete s.equationCalculationTemplateLatex;delete s.calculationProgressLatex;delete s.pillDetailLatex;});
     sessionStorage.setItem(key,JSON.stringify(saved));return saved.answers;
    },sessionKey);
    await page.reload({waitUntil:'domcontentloaded'});
    await target.locator('[data-box="3"]').waitFor({timeout:40000});
    await waitAnswers(frame,sessionKey,2);
    const restored=await frame.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),sessionKey);
    assert.deepEqual(restored.answers,oldAnswers,'Risposte perse nella migrazione delle pillole');
    assert.equal(restored.exercise.progressPillVersion,initial.exercise.progressPillVersion,'Pillole non aggiornate al rientro');
    assert.equal(await target.locator('[data-box="2"] .clone-pill-after .math-content').getAttribute('aria-label'),pillBefore,'Pillola ripristinata diversa da quella originale');
   }
  }
  if(mustScroll) assert(sawScrollable,`${name}: nessuna pillola abbastanza lunga da scorrere: il collaudo dello scorrimento da tastiera non è stato eseguito`);
  await page.waitForTimeout(300);
  const dimensions=await frame.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert(dimensions.scroll<=dimensions.width+1,`${name}: overflow della pagina: ${JSON.stringify(dimensions)}`);
  assert.deepEqual(errors,[],`${name}: errore JavaScript`);
  console.log(`PASS ${name}: ${numberOfBoxes} box, equazioni complete dopo le risposte, nessuna anticipazione, accessibilità, ${iframe?'cornice':'sessione diretta'}${name==='mobile-frazioni'?', risposta errata e migrazione sessione':''}${mustScroll?', scorrimento da tastiera di una formula più larga dello schermo':''}.`);
 }finally{await context.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  // 7 box: tre di preparazione, «Moltiplico per 4» (niente frazioni nel delta), delta, x₁, x₂
  await scenario(browser,{name:'mobile-frazioni',width:390,equation:'(x^2-1)/2=(5*x-5)/4',numberOfBoxes:7});
  // numeri grandi: il delta e le radici non vanno a capo e la pillola scorre da tastiera (frecce, Fine, Inizio)
  await scenario(browser,{name:'mobile-numeri-grandi',width:390,equation:'x^2-1234*x+1233=0',numberOfBoxes:3,mustScroll:true});
  await scenario(browser,{name:'desktop-sistema',width:1440,equation:'x/2+y/3=1;x-y=0',numberOfBoxes:3});
  await scenario(browser,{name:'mobile-radicale',width:390,equation:'sqrt((x+1)^2)=2',numberOfBoxes:3});
  await scenario(browser,{name:'cornice-320',width:320,iframe:true,scale:1.6,equation:'2*x+3=7',numberOfBoxes:2});
 }finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});

