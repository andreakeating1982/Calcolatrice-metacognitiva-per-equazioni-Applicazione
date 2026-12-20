/* Due istanze Blogger simulate su origine diversa; dati di prova, nessun dato reale. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const {mockIA}=require('./mock-ia.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const framePage=process.env.TEST_CORNICE_URL||'http://localhost:8877/due-cornici-equazioni-clone.html';
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try {for(const width of [1440,390]){
  const ctx=await browser.newContext({viewport:{width,height:width===390?844:900},hasTouch:width===390,isMobile:width===390});
  await mockIA(ctx);
  const page=await ctx.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(framePage,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>[...document.querySelectorAll('.lf-stato-testo')].length===2 && [...document.querySelectorAll('.lf-stato-testo')].every(e=>e.textContent.includes('App online')),null,{timeout:45000});
  await sleep(1500);
  const frames=page.frames().filter(f=>f.url().startsWith('http://localhost:3000/'));
  assert.equal(frames.length,2,'Entrambe le app devono comparire');
  let [a,b]=frames;
  await a.getByRole('heading',{name:/CALCOLATRICE METACOGNITIVA/}).waitFor();
  await b.getByRole('heading',{name:/CALCOLATRICE METACOGNITIVA/}).waitFor();
  const heights=()=>page.locator('.lf-iframe').evaluateAll(es=>es.map(e=>parseFloat(e.style.height)||0));
  const h0=await heights(); assert(h0.every(h=>h>200&&h<1000),`Altezze iniziali: ${h0}`);
  assert.notEqual(await page.locator('.lf-iframe').first().getAttribute('id'),await page.locator('.lf-iframe').last().getAttribute('id'));
  assert((await page.evaluate(async()=>await document.fonts.load('16px OpenDyslexic'))).length>0,'Font cornice di test non caricato');
  await page.locator('.lf-cornice').first().screenshot({path:`/home/user/widget-equazioni-check/clone-${width}-cornice-benvenuto.png`});
  await a.getByLabel('Cognome').fill('Alfa');await a.getByLabel('Nome',{exact:true}).fill('Studente');await a.getByRole('button',{name:'ENTRA'}).click();
  await a.getByRole('heading',{name:"SCRIVI QUI L'EQUAZIONE"}).waitFor({timeout:40000});
  await sleep(1800); const h1=await heights();
  assert(h1[0]>=590&&h1[0]<720,`Pagina inserimento non compatta: ${h1}`);
  assert(Math.abs(h1[1]-h0[1])<6,'La prima cornice ha cambiato altezza alla seconda');
  // Ricarica dalla seconda pagina: ritorno alla prima, senza toccare la
  // sessione dell'altra cornice e conservando il token di questa istanza.
  const firstToken=new URL(a.url()).searchParams.get('cornice');
  await b.getByLabel('Cognome').fill('Beta');
  await page.locator('.lf-reload').first().click({noWaitAfter:true});
  await sleep(1800);
  a=page.frames().filter(f=>f.url().startsWith('http://localhost:3000/'))[0];
  await a.getByRole('heading',{name:/CALCOLATRICE METACOGNITIVA/}).waitFor({timeout:30000});
  assert.equal(await a.getByLabel('Cognome').inputValue(),'','La ricarica deve cancellare il precedente percorso di questa cornice');
  assert.equal(new URL(a.url()).searchParams.get('cornice'),firstToken,'Token perso al ricaricamento');
  assert.equal(await b.getByLabel('Cognome').inputValue(),'Beta','La ricarica ha alterato la seconda cornice');
  await a.getByLabel('Cognome').fill('Alfa');await a.getByLabel('Nome',{exact:true}).fill('Studente');await a.getByRole('button',{name:'ENTRA'}).click();
  await a.getByRole('heading',{name:"SCRIVI QUI L'EQUAZIONE"}).waitFor({timeout:30000});
  await Promise.all([
    b.waitForNavigation({waitUntil:'domcontentloaded',timeout:30000}),
    page.locator('.lf-reload').nth(1).click({noWaitAfter:true}),
  ]);
  await page.waitForFunction(()=>[...document.querySelectorAll('.lf-stato-testo')][1].textContent.includes('App online'),null,{timeout:30000});
  const refreshed=page.frames().filter(f=>f.url().startsWith('http://localhost:3000/'))[1];
  b=refreshed;
  await refreshed.getByRole('heading',{name:/CALCOLATRICE METACOGNITIVA/}).waitFor({timeout:12000});
  assert.equal(await refreshed.getByLabel('Cognome').inputValue(),'','La seconda istanza ha ereditato la sessione della prima');
  await sleep(1600);
  assert(await refreshed.getByLabel('Cognome').isVisible());
  assert.equal(await refreshed.getByLabel('Cognome').inputValue(),'','Sessione separata non mantenuta dopo il caricamento');
  const hSecondReload=await heights();
  const beforeCrop=(await heights())[0];
  await a.locator('input[type=file]').last().setInputFiles('/home/user/sorgente-widget-espressioni/client/src/lib/bench/fixtures/foto-parentesi-frazione.jpg');
  const dialog=a.getByRole('dialog'); await dialog.waitFor({state:'visible',timeout:20000});
  assert(await a.evaluate(()=>document.documentElement.hasAttribute('data-lf-crop-open')));
  await sleep(1600); const duringCrop=(await heights())[0]; assert(Math.abs(beforeCrop-duringCrop)<6,`Il crop modifica l'altezza: ${beforeCrop} -> ${duringCrop}`);
  await page.screenshot({path:`/home/user/widget-equazioni-check/clone-${width}-cornice-ritaglio.png`});
  await dialog.getByRole('button',{name:'Chiudi',exact:true}).click();await dialog.waitFor({state:'hidden'});await sleep(500);
  assert(!(await a.evaluate(()=>document.documentElement.hasAttribute('data-lf-crop-open'))));
  const token=new URL(a.url()).searchParams.get('cornice'); assert(token,'Token mancante');
  await a.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
  assert.equal(await a.getByRole('link',{name:'accedi'}).count(),0,'L’IA non deve chiedere l’accesso');
  await a.getByLabel('Notazione da tastiera').fill('2*x+3=7');
  await a.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
  await a.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor();
  await a.locator('[data-testid="risposta-box-1"] canvas').waitFor();
  await sleep(1600); const h2=await heights(); assert(h2[0]<720,`Svolgimento troppo alto: ${h2}`);
  assert(Math.abs(h2[1]-hSecondReload[1])<8,`Il percorso ha modificato la seconda cornice: ${hSecondReload} -> ${h2}`);
  await page.locator('.lf-cornice').first().screenshot({path:`/home/user/widget-equazioni-check/clone-${width}-cornice-svolgimento.png`});
  await a.evaluate(()=>window.parent.postMessage({type:'labvisivo:height',height:8000,cornice:'non-valido'},'*'));
  await sleep(800); assert(Math.abs((await heights())[0]-h2[0])<6,'Accettato messaggio con token errato');
  await sleep(3200); const stable=await heights(); assert(Math.abs(stable[0]-h2[0])<6,`Tremolio altezza: ${h2} -> ${stable}`);
  assert.equal(await a.getByRole('button',{name:'MODIFICA EQUAZIONE'}).count(),0);
  await page.locator('.lf-reload').first().click({noWaitAfter:true});
  await sleep(1800);
  const firstReloaded=page.frames().filter(f=>f.url().startsWith('http://localhost:3000/'))[0];
  await firstReloaded.getByRole('heading',{name:/CALCOLATRICE METACOGNITIVA/}).waitFor({timeout:30000});
  assert.equal(new URL(firstReloaded.url()).searchParams.get('cornice'),token,'Token perso al ricaricamento');
  assert.equal(await firstReloaded.getByLabel('Cognome').inputValue(),'','La ricarica deve riaprire la prima pagina senza il vecchio percorso');
  assert.equal(await firstReloaded.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).count(),0,'La terza pagina non deve riapparire');
  assert.equal(await b.getByLabel('Cognome').inputValue(),'','La seconda cornice deve restare indipendente');
  assert.deepEqual(errors,[]);
  console.log(`PASS ${width}px (IA simulata): due istanze isolate, ${h0[0]}→${h1[0]}→${h2[0]} px, anti-loop/token, crop stabile, ricarica alla prima pagina da pagina 2 e 3, font.`);
  await ctx.close();
 }} finally {await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

