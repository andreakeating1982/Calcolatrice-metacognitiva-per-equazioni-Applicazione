/* Scelta reale/complesso a 320/390 px con impostazioni accessibilità elevate. */
const {chromium}=require('/usr/lib/node_modules/playwright');
const assert=require('node:assert/strict');
const {mockIA}=require('./mock-ia.cjs');
const base=process.env.TEST_URL||'http://127.0.0.1:3000/';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{for(const width of [320,390]){
  const ctx=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true});
  await ctx.addInitScript(()=>localStorage.setItem('widget_equazioni_access',JSON.stringify({fontScale:1.6,lineHeight:2.6,ruler:false,mode:'normale'})));
  await mockIA(ctx);const page=await ctx.newPage();
  try{
   await page.goto(base,{waitUntil:'networkidle'});await page.getByLabel('Cognome',{exact:true}).fill('Rossi');await page.getByLabel('Nome',{exact:true}).fill('Test');
   await page.getByRole('button',{name:'ENTRA',exact:true}).click();
   await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
   await page.getByLabel('Notazione da tastiera').fill('x^4-1=0');
   const group=page.locator('[data-testid="sezione-insieme-soluzioni"]');await group.scrollIntoViewIfNeeded();
   await page.getByTestId('select-insieme-soluzioni').selectOption('complex');
   await page.waitForFunction(()=>JSON.parse(sessionStorage.getItem('widget-equazioni-calcoli-v2')||'{}').domain==='complex');
   await page.reload({waitUntil:'networkidle'});
   await page.getByTestId('select-insieme-soluzioni').waitFor({timeout:30000});
   assert((await page.getByTestId('select-insieme-soluzioni').inputValue())==='complex','La scelta del dominio deve sopravvivere al ricaricamento diretto');
   await page.getByRole('button',{name:/TRASCRIZIONE AUDIO E CON TASTIERA/}).click();
   await page.getByLabel('Notazione da tastiera').fill('x^4-1=0');
   await group.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await page.waitForTimeout(150);
   const boxes=await group.locator('select,[role="combobox"]').evaluateAll(els=>els.map(el=>{let r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};}));
   const g=await group.boundingBox();assert(g&&boxes.length===1,'Deve esserci un solo menù a tendina per l\'insieme delle soluzioni');
   // 18/12/2026: lo specchietto «Nei complessi: …» sotto il menù è stato ELIMINATO su richiesta dell'utente: non deve esistere
   // e nessun aria-describedby della pagina deve puntare a un id inesistente.
   assert((await page.locator('#dominio-nota').count())===0,'Lo specchietto sotto il menù dell\'insieme delle soluzioni deve essere eliminato');
   const dangling=await page.evaluate(()=>[...document.querySelectorAll('[aria-describedby]')].flatMap(el=>el.getAttribute('aria-describedby').split(/\s+/).filter(id=>id&&!document.getElementById(id)).map(id=>`${el.tagName.toLowerCase()}#${el.id||''}→${id}`)));
   assert(dangling.length===0,`aria-describedby verso id inesistenti: ${dangling.join(' | ')}`);
   const panel=await page.locator('.expr-input-page').boundingBox();
   assert(panel&&g.y>=panel.y-1&&g.y+g.height<=panel.y+panel.height+1,`Selettore non interamente visibile quando centrato: ${JSON.stringify({g,panel})}`);
   assert(boxes.every(r=>r.x>=g.x-1&&r.right<=g.x+g.width+1),'Il menù esce dal selettore');
   await page.screenshot({path:`/home/user/widget-equazioni-check/ampliamento/dominio-${width}-accessibile.png`});
   // x^4-1=0 nei complessi ora è supportato (binomi di grado 3–12): per il rifiuto sicuro serve un input davvero non disponibile in ℂ.
   await page.getByLabel('Notazione da tastiera').fill('sin(x)=0');
   await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
   assert(await page.getByRole('alert').filter({hasText:/complessi/i}).isVisible());
   await page.getByTestId('select-insieme-soluzioni').selectOption('real');
   assert.equal(await page.getByRole('alert').count(),0,'Cambio dominio deve rimuovere l’errore');
   await page.getByRole('button',{name:/^CONFERMA ESERCIZIO/}).click();
   await page.getByRole('heading',{name:"L'EQUAZIONE DA RISOLVERE"}).waitFor({timeout:40000});
   const overflow=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
   assert(overflow.s<=overflow.w+1,JSON.stringify(overflow));
   console.log(`PASS ${width}px: scelta del dominio, font e interlinea massimi, rifiuto sicuro e correzione.`);
  }finally{await ctx.close();}
 }}finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

