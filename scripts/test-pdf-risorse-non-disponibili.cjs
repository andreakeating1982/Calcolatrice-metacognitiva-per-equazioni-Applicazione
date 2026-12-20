/* Non stampare un PDF privo di CSS o font: nessun dato reale. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext();
 try{
  // Simula l'indisponibilità delle risorse matematiche, non dei servizi IA.
  await context.route('**/katex/katex.min.css',route=>route.abort());
  const page=await context.newPage();await page.goto('http://127.0.0.1:3000/',{waitUntil:'networkidle'});
  const popupPromise=page.waitForEvent('popup',{timeout:10000});
  const opened=await page.evaluate(async()=>{
    const {buildEquation}=await import('/src/lib/equazioni.ts');
    const {openEquationPdf}=await import('/src/lib/equationPdf.ts');
    const originalOpen=window.open.bind(window);
    window.open=(...args)=>{const w=originalOpen(...args);if(w)w.print=()=>{w.__printed=true};return w;};
    const exercise=buildEquation('2*x+3=7');
    return openEquationPdf({exercise,student:{nome:'Test',cognome:'Rossi',data:'14/11/2026',classe:'3A'},answers:exercise.steps.map(s=>({value:s.expected,attempts:1,revealed:false}))});
  });
  assert.equal(opened,true);
  const popup=await popupPromise;
  await popup.getByRole('alert').waitFor({timeout:15000});
  assert((await popup.getByRole('alert').innerText()).includes('Non riesco a preparare correttamente il PDF'));
  assert.equal(await popup.title(),'PDF non disponibile');
  assert.equal(await popup.evaluate(()=>!!window.__printed),false,'Un PDF incompleto non deve essere stampato');
  console.log('PASS PDF con risorse mancanti: avviso chiaro e nessuna stampa incompleta.');
 }finally{await context.close();await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

