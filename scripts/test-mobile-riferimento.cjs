/* Confronto visivo responsive: IA simulata, nessuna registrazione reale. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const {mockIA}=require('./mock-ia.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try {for(const width of [320,390,768]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true});
  await mockIA(context);
  await context.route('**/api/ai/prepara',async route=>{await delay(2500);const body=route.request().postDataJSON();await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({tags:body.steps.map(()=> 'calcolo')})});});
  const page=await context.newPage();
  try {
   await page.goto(base,{waitUntil:'networkidle',timeout:45000});
   const toolbar=page.getByRole('toolbar'); await toolbar.waitFor();
   const groups=await toolbar.locator('[role=group]').count(); assert.equal(groups,5,'Mancano gruppi di accessibilità');
   const metrics=await toolbar.evaluate(t=>({width:t.getBoundingClientRect().width,height:t.getBoundingClientRect().height,button:getComputedStyle(t.querySelector('button')).fontSize,transform:getComputedStyle(t.querySelector('button')).textTransform}));
   assert(metrics.height<180 && metrics.width<=width,`Barra non compatta: ${JSON.stringify(metrics)}`);
   assert.equal(metrics.button,'11px'); assert.equal(metrics.transform,'uppercase');
   const controlStyles=await toolbar.locator('button').evaluateAll(buttons=>buttons.map(button=>({label:button.getAttribute('aria-label'),size:getComputedStyle(button).fontSize,transform:getComputedStyle(button).textTransform})));
   assert(controlStyles.every(button=>button.size==='11px' && button.transform==='uppercase'),`Testo della barra non fedele al riferimento: ${JSON.stringify(controlStyles)}`);
   // La richiesta visiva più recente mantiene le capsule visibili compatte
   // dell'app di riferimento (24px), non quelle precedenti da 44px. Verifico
   // centro, bordi interni e la piccola estensione già presente, senza
   // affermare che raggiunga 44px né modificare la barra approvata.
   const hits=await toolbar.evaluate(t=>[...t.querySelectorAll('button')].flatMap(button=>{
     const r=button.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2;
     if(r.width<24||r.height<24)return [{button:button.getAttribute('aria-label'),ok:false,size:`${r.width}x${r.height}`}];
     return [[cx,cy],[r.left+1,cy],[r.right-1,cy],[cx,r.top+1],[cx,r.bottom-1],
       [r.left-1,cy],[r.right+1,cy],[cx,r.top-2],[cx,r.bottom+2]]
       .map(([x,y])=>({button:button.getAttribute('aria-label'),ok:document.elementFromPoint(x,y)?.closest('button')===button}));
   }));
   assert(hits.every(hit=>hit.ok),`Un punto di tocco non appartiene al comando corretto: ${JSON.stringify(hits.filter(hit=>!hit.ok))}`);
   console.warn(`NOTA ${width}px: la barra mantiene i pulsanti visibili compatti richiesti; la loro area non raggiunge 44px in altezza.`);
   const initial=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
   assert(initial.s<=initial.w+1,`Overflow iniziale: ${JSON.stringify(initial)}`);
   const plus=page.getByRole('button',{name:'Aumenta la dimensione del testo'}), minus=page.getByRole('button',{name:'Riduci la dimensione del testo'});
   await plus.click(); assert(await toolbar.getByText('110%',{exact:true}).count());
   await minus.click(); assert(await toolbar.getByText('100%',{exact:true}).count());
   const line=page.getByRole('button',{name:"Cambia l'interlinea del testo"});
   const previous=await line.textContent(); await line.click(); assert.notEqual(await line.textContent(),previous);
   const ruler=page.getByRole('button',{name:'Attiva o disattiva il righello di lettura'});
   await ruler.click(); assert.equal(await ruler.getAttribute('aria-pressed'),'true'); await ruler.click();
   await page.getByLabel('Cognome',{exact:true}).fill('Rossi');
   await page.getByLabel('Nome',{exact:true}).fill('Test');
   await page.getByRole('button',{name:'ENTRA',exact:true}).click();
   await page.getByRole('heading',{name:"SCRIVI QUI L'EQUAZIONE"}).waitFor();
   assert.equal(await page.getByText(/Le foto e il dettato scelti sono inviati/i).count(),0);
   await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
   await page.getByLabel('Notazione da tastiera').fill('2*x+3=7');
   await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
   const loading=page.locator('.clone-build-status');
   await loading.waitFor({state:'visible'});
   assert(await loading.getByText("L'IA STA COSTRUENDO L'ESERCIZIO",{exact:true}).isVisible());
   assert.equal(await loading.locator('.clone-build-progress>div').count(),1);
   await loading.scrollIntoViewIfNeeded();
   await page.screenshot({path:`/home/user/widget-equazioni-check/mobile-${width}-caricamento.png`});
   await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:30000});
   const answer=page.locator('[data-testid="risposta-box-1"]'); await answer.waitFor();
   const recognize=answer.getByRole('button',{name:'RICONOSCI',exact:true});
   const type=answer.getByRole('button',{name:'✎ DIGITA IL VALORE'});
   const calculator=answer.getByRole('button',{name:'🧮 CALCOLATRICE'});
   const solution=answer.getByRole('button',{name:'MOSTRA SOLUZIONE'});
   await recognize.waitFor({state:'visible'}); await solution.scrollIntoViewIfNeeded();
   const boxes=await Promise.all([recognize,type,calculator,solution].map(l=>l.boundingBox()));
   assert(boxes.every(Boolean));
   assert(boxes[0].y<boxes[1].y && boxes[0].y<boxes[2].y && boxes[0].y<boxes[3].y,'RICONOSCI deve precedere gli altri comandi');
   assert.equal(await recognize.isDisabled(),true,'Senza tratti il pulsante deve rimanere disattivato');
   await page.screenshot({path:`/home/user/widget-equazioni-check/mobile-${width}-pulsanti.png`});
   const fin=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
   assert(fin.s<=fin.w+1,`Overflow nella terza pagina: ${JSON.stringify(fin)}`);
   console.log(`PASS ${width}px: barra compatta e funzionante, caricamento IA visibile, RICONOSCI prima degli altri comandi, senza overflow.`);
  }finally{await context.close();}
 }}finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

